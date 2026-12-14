import { beforeEach, describe, expect, test } from "@jest/globals";
import { TileCreditClient, TileCreditError } from "@tiledev/sdk-shopify";
import appJson from "../../../../app.json";
import { install, recorder, reset, uninstall } from "../index";
import { personaToken } from "../personas";

// The tile-credit contract suite (workspace specs/fixture-layer.md decisions 6, 18; slice DEL-3532): the same cases on two
// targets, through the SDK's own `TileCreditClient`. Default: the fake, as `shopper.withCredit` (tier 0, jest).
// `FIXTURE_TARGET=real`: the fixture layer is uninstalled and the client carries the test customer's token from
// `FIXTURE_CA_TOKEN` (tier 3, `tile-credit-contract`, run under `harness/shopify-session.mjs exec`): the token a shopper
// sends, signing in with Customer Account; the service verifies Storefront tokens (store-credit spec S6),
// so once the shop is registered this run is what shows whether tile credit works for a Customer Account app. Read-only: a redeem
// mints a real gift card and can't be undone, so it is pinned on the fake alone (`fake.test.ts`, the migrated harness).
// Cases assert identity and shape, never values.

declare const process: { env: Record<string, string | undefined> };
const REAL = process.env.FIXTURE_TARGET === "real";
const extra = appJson.expo.extra as Record<string, any>;
// An app with store credit off (no `extra.storeCredit`) has no host of its own; the base's tile-credit host stands in.
const BASE_URL = String(extra.storeCredit?.tileCreditBaseUrl ?? "https://tile-credit.apptile.io");
const SHOP = String(extra.shopify.storeDomain);

function token(): string {
  if (!REAL) return personaToken("shopper.withCredit");
  const t = process.env.FIXTURE_CA_TOKEN;
  if (!t) throw new Error("REFUSED — no FIXTURE_CA_TOKEN (run under `node harness/shopify-session.mjs exec -- …`)");
  return t;
}
const client = (customerAccessToken = token()) => new TileCreditClient({ baseUrl: BASE_URL, shopDomain: SHOP, customerAccessToken });

const LEDGER_TYPES = ["earn", "redeem", "adjust", "expire"];
const LEDGER_SOURCES = ["signup", "live-join", "order-fulfilled", "manual-grant", "manual-deduct", "redemption", "expiry-sweep"];
const CARD_STATUSES = ["active", "depleted", "expired", "disabled"];
const cents = (n: unknown) => Number.isSafeInteger(n);
const isoOrNull = (s: unknown) => s === null || (typeof s === "string" && !Number.isNaN(Date.parse(s)));

beforeEach(async () => {
  uninstall();
  if (!REAL) {
    install({ on: true });
    await reset();
  }
});

const noMiss = () => {
  if (!REAL) expect(recorder().misses).toEqual([]);
};

describe(`tile-credit contract (${REAL ? "real" : "fake"})`, () => {
  test("wallet: the app, the signed-in customer's gid, and four whole-cent amounts", async () => {
    const w = await client().getWallet();
    expect(typeof w.appId).toBe("string");
    expect(w.appId.length).toBeGreaterThan(0);
    expect(w.customer.shopifyCustomerGid).toMatch(/^gid:\/\/shopify\/Customer\/\d+$/);
    for (const k of ["balanceCents", "lifetimeEarnedCents", "lifetimeRedeemedCents", "expiringCents"] as const) expect(cents(w[k])).toBe(true);
    noMiss();
  });

  test("ledger: a page of typed entries and a string-or-null cursor", async () => {
    const page = await client().getLedger({ limit: 25 });
    expect(page.nextCursor === null || typeof page.nextCursor === "string").toBe(true);
    expect(page.entries.length).toBeLessThanOrEqual(25);
    for (const e of page.entries) {
      expect(typeof e.id).toBe("string");
      expect(LEDGER_TYPES).toContain(e.type);
      expect(LEDGER_SOURCES).toContain(e.source);
      expect(cents(e.amountCents)).toBe(true);
      expect(e.currencyCode).toMatch(/^[A-Z]{3}$/);
      expect(isoOrNull(e.createdAt) && e.createdAt !== null).toBe(true);
      expect(isoOrNull(e.expiresAt)).toBe(true);
    }
    noMiss();
  });

  test("gift cards: each with a gid, a last four, an amount and a known status", async () => {
    const { giftCards } = await client().listGiftCards();
    expect(Array.isArray(giftCards)).toBe(true);
    for (const g of giftCards) {
      expect(g.shopifyGiftCardGid).toMatch(/^gid:\/\/shopify\/GiftCard\/\d+$/);
      expect(g.last4).toMatch(/^.{4}$/);
      expect(cents(g.initialAmountCents)).toBe(true);
      expect(CARD_STATUSES).toContain(g.status);
    }
    noMiss();
  });

  test("config: a currency, a whole-cent minimum, and a maximum or null", async () => {
    const c = await client().getConfig();
    expect(c.currency).toMatch(/^[A-Z]{3}$/);
    expect(cents(c.redemptionMinCents)).toBe(true);
    expect(c.redemptionMaxCents === null || cents(c.redemptionMaxCents)).toBe(true);
    noMiss();
  });

  // The message too: an unregistered shop is also a 401 `unauthorized` ("Unknown shop", checked before the token), so status and
  // code alone pass on it (ledger DEL-3532 audit #2).
  test("a token the service doesn't know: 401, `unauthorized`, the token's refusal", async () => {
    const refused = await client("sdkMock-contract-not-a-token")
      .getWallet()
      .catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(TileCreditError);
    expect((refused as TileCreditError).code).toBe("unauthorized");
    expect((refused as TileCreditError).status).toBe(401);
    expect((refused as TileCreditError).message).toBe("Invalid or expired customer access token");
    noMiss();
  });
});
