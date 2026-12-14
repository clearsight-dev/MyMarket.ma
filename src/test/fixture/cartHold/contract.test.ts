import { afterEach, beforeEach, describe, expect, test } from "@jest/globals";
import { shopify } from "@tiledev/sdk-shopify";
import appJson from "../../../../app.json";
import testdata from "../../../../testdata.json";
import { install, recorder, reset, seedFake, uninstall } from "../index";

// The cart-hold contract suite (workspace specs/fixture-layer.md decisions 6, 18; slice DEL-3531): the same cases on two
// targets, on the wire the SDK speaks (`dist/client.js` v0.6.0: the shapes in `./index.ts`). Default: the fake (tier 0,
// jest). `FIXTURE_TARGET=real`: the fixture layer is uninstalled and the cases talk to the real manager and reservation
// service (tier 3, `cart-hold-contract`). Writes self-clean (a claim is released in the same case) and touch only the
// designated test product behind the REFUSED preflight. `cart/update` (the dashboard's cart ledger, with a shopper's
// mail) is never posted to the real manager: it is pinned on the fake by the migrated harness.

declare const process: { env: Record<string, string | undefined> };
const REAL = process.env.FIXTURE_TARGET === "real";
const extra = appJson.expo.extra as Record<string, any>;
const MANAGER = String(extra.cartHold.managerUrl).replace(/\/+$/, "");
const RESERVATION = String(extra.cartHold.reservationUrl).replace(/\/+$/, "");
const APP_ID = String(extra.apptile.appId);
const pick = testdata.snapshot.pick;
const testProduct = (testdata as { contract?: { testProduct?: { handle: string; variantId: string } } }).contract?.testProduct;
/** The platform keys a variant by its gid's tail (client.js `platformId`). */
const tail = (gid: string) => gid.split("/").pop()!;

/** The fake's stock for the write variant: enough for one unit, refused at the second. */
const FAKE_STOCK = 1;

/** Real target only: refuse a write unless the test product is named and the store still has it as a test product
 *  (`apptiletest` in its title). The refusal is a red that says REFUSED, never a pass. */
async function writePreflight(): Promise<string> {
  if (!REAL) return tail(pick.lowStock.variantId);
  if (!testProduct) throw new Error("REFUSED — no designated test product (testdata.json contract.testProduct {handle, variantId})");
  const product = (await shopify.products.byHandle(testProduct.handle)) as any;
  if (!product || !/apptiletest/i.test(product.title)) throw new Error(`REFUSED — ${testProduct.handle} is not an apptiletest product on the store`);
  if (!product.variants.some((v: { id: string }) => v.id === testProduct.variantId)) throw new Error(`REFUSED — ${testProduct.variantId} is not a variant of ${testProduct.handle}`);
  return tail(testProduct.variantId);
}

const headers = { "content-type": "application/json", "x-shopify-app-id": APP_ID };
const post = async (path: string, body: unknown) => {
  const response = await fetch(`${RESERVATION}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
  return { status: response.status, body: (await response.json().catch(() => null)) as any };
};

/** Units this case claimed and has not yet handed back: released after every case, whatever it asserted. */
let held: { variantId: string; quantity: number }[] = [];

beforeEach(async () => {
  uninstall();
  if (!REAL) {
    install({ on: true });
    await reset();
    seedFake("cartHold", { stock: { [tail(pick.lowStock.variantId)]: FAKE_STOCK } });
  }
  shopify.init({
    storeDomain: extra.shopify.storeDomain,
    storefrontAccessToken: extra.shopify.storefrontAccessToken,
    apiVersion: testdata.snapshot.apiVersion,
    cache: false,
  } as never);
});

afterEach(async () => {
  for (const h of held) await post("/release", h);
  held = [];
});

const noMiss = () => {
  if (!REAL) expect(recorder().misses).toEqual([]);
};

describe(`cart-hold contract (${REAL ? "real" : "fake"})`, () => {
  test("users: the hold length is a positive number of seconds, answered flat", async () => {
    const response = await fetch(`${MANAGER}/users/${encodeURIComponent(APP_ID)}`, { headers });
    expect(response.status).toBe(200);
    const body = (await response.json()) as any;
    expect(typeof body.expiresAt).toBe("number");
    expect(body.expiresAt).toBeGreaterThan(0);
    noMiss();
  });

  test("claim then release: a free unit is held (`ok: true`), and the release is answered 2xx", async () => {
    const variantId = await writePreflight();
    const claim = await post("/claim", { variantId, quantity: 1 });
    if (claim.body?.ok === true) held.push({ variantId, quantity: 1 });
    expect(claim.status).toBe(200);
    expect(claim.body).toMatchObject({ ok: true });
    held = [];
    const release = await post("/release", { variantId, quantity: 1 });
    expect(release.status).toBeGreaterThanOrEqual(200);
    expect(release.status).toBeLessThan(300);
    noMiss();
  });

  test("claim past stock: refused 409 `ok: false`, `SOLD_OUT`, with a numeric `effectiveInventory`; nothing held", async () => {
    const variantId = await writePreflight();
    const quantity = REAL ? 100_000 : FAKE_STOCK + 1;
    const claim = await post("/claim", { variantId, quantity });
    if (claim.body?.ok === true) held.push({ variantId, quantity });
    expect(claim.status).toBe(409);
    expect(claim.body).toMatchObject({ ok: false, reason: "SOLD_OUT" });
    expect(typeof claim.body.effectiveInventory).toBe("number");
    noMiss();
  });
});
