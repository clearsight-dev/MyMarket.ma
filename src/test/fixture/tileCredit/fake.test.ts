import { beforeEach, describe, expect, test } from "@jest/globals";
import { setClock } from "../clock";
import type { Persona } from "../personas";
import { personaToken } from "../personas";
import { tileCreditFake } from "./index";

// The tile-credit fake's own state (workspace specs/fixture-layer.md decision 6, slice DEL-3532): the service's refusals in
// its order of checks, a persona's wallet by its token, the ledger's cursor, and a redeem that reserves one active card per idempotency key, never debiting (store-credit spec V7, V4).

const T0 = Date.parse("2026-10-31T10:00:00Z");
const miss = (): never => {
  throw new TypeError("miss");
};
const fake = tileCreditFake(miss);
const SHOP = "fixture.myshopify.com";

const entry = (id: string, amountCents: number) => ({
  id,
  type: "earn" as const,
  amountCents,
  currencyCode: "USD",
  reason: null,
  source: "manual-grant" as const,
  sourceRef: null,
  createdAt: "2026-10-01T12:00:00.000Z",
  expiresAt: null,
  giftCardGid: null,
  idempotencyKey: null,
});
const RICH: Persona = {
  persona: "test.rich",
  rule: "a test's shopper with $30 and three ledger lines",
  customer: { id: "gid://shopify/Customer/9000000000000199", firstName: "Rich", lastName: "Test", emailAddress: { emailAddress: "rich@example.test" } },
  tokens: ["rich-token"],
  tileCredit: { balanceCents: 3000, ledger: [entry("e3", 1000), entry("e2", 1000), entry("e1", 1000)] },
};

const get = (path: string, token: string | null = "rich-token", shop: string | null = SHOP) =>
  fake.handle(
    new Request(`https://tile-credit.apptile.io${path}`, {
      headers: { ...(token ? { authorization: `Customer ${token}` } : {}), ...(shop ? { "x-shopify-shop-domain": shop } : {}) },
    }),
  );
const redeem = (amountCents: number, idempotencyKey = "k1") =>
  fake.handle(
    new Request("https://tile-credit.apptile.io/public/me/redeem", {
      method: "POST",
      headers: { authorization: "Customer rich-token", "x-shopify-shop-domain": SHOP },
      body: JSON.stringify({ amountCents, idempotencyKey, reason: "test" }),
    }),
  );

beforeEach(() => {
  fake.reset();
  setClock(() => T0);
  fake.seed(undefined, RICH);
});

describe("tile-credit fake", () => {
  test("refuses in the service's order: no shop header 400, no Customer scheme 401, an unknown token 401", async () => {
    expect((await get("/public/me", "rich-token", null)).status).toBe(400);
    expect((await get("/public/me", null)).status).toBe(401);
    const unknown = await get("/public/me", "nobody");
    expect(unknown.status).toBe(401);
    expect(((await unknown.json()) as { message: string }).message).toBe("Invalid or expired customer access token");
  });

  test("a wallet by the persona's token; a persona with no tile-credit part has an empty one", async () => {
    const rich = (await (await get("/public/me")).json()) as any;
    expect(rich).toMatchObject({ balanceCents: 3000, lifetimeEarnedCents: 3000, customer: { shopifyCustomerGid: RICH.customer.id, email: "rich@example.test" } });
    const fresh = (await (await get("/public/me", personaToken("shopper.new"))).json()) as any;
    expect(fresh).toMatchObject({ balanceCents: 0, lifetimeEarnedCents: 0, lifetimeRedeemedCents: 0, expiringCents: 0 });
    expect(await (await get("/public/me/gift-cards", personaToken("shopper.new"))).json()).toEqual({ giftCards: [] });
  });

  test("the ledger pages newest first; nextCursor is the last id, null at the end", async () => {
    const first = (await (await get("/public/me/ledger?limit=2")).json()) as any;
    expect(first.entries.map((e: { id: string }) => e.id)).toEqual(["e3", "e2"]);
    expect(first.nextCursor).toBe("e2");
    const last = (await (await get("/public/me/ledger?limit=2&before=e2")).json()) as any;
    expect(last.entries.map((e: { id: string }) => e.id)).toEqual(["e1"]);
    expect(last.nextCursor).toBeNull();
  });

  test("a redeem reserves a card (201) and leaves the wallet; the same key again is the same card (200, duplicate)", async () => {
    const res = await redeem(1200);
    expect(res.status).toBe(201);
    const made = (await res.json()) as any;
    expect(made).toMatchObject({ amountCents: 1200, balanceCents: 3000, duplicate: false });
    expect(made.last4).toBe(made.code.slice(-4));
    const retry = await redeem(1200);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({ code: made.code, duplicate: true, balanceCents: 3000 });
    expect(await (await get("/public/me")).json()).toMatchObject({ balanceCents: 3000, lifetimeRedeemedCents: 0 });
    const ledger = (await (await get("/public/me/ledger")).json()) as any;
    expect(ledger.entries.map((e: { id: string }) => e.id)).toEqual(["e3", "e2", "e1"]);
    const cards = (await (await get("/public/me/gift-cards")).json()) as any;
    expect(cards.giftCards).toEqual([expect.objectContaining({ shopifyGiftCardGid: made.giftCardGid, status: "active", createdAt: new Date(T0).toISOString() })]);
  });

  test("a second redeem disables the active card and re-mints against the full balance", async () => {
    const first = (await (await redeem(1200)).json()) as any;
    const second = await redeem(3000, "k2");
    expect(second.status).toBe(201);
    const made = (await second.json()) as any;
    const cards = (await (await get("/public/me/gift-cards")).json()) as any;
    expect(cards.giftCards.map((c: any) => [c.shopifyGiftCardGid, c.status])).toEqual([
      [made.giftCardGid, "active"],
      [first.giftCardGid, "disabled"],
    ]);
  });

  test("the ledger's default page is the service's 50", async () => {
    const many = Array.from({ length: 60 }, (_, i) => entry(`m${60 - i}`, 100));
    fake.seed(undefined, { ...RICH, tileCredit: { balanceCents: 3000, ledger: many } });
    const page = (await (await get("/public/me/ledger")).json()) as any;
    expect(page.entries).toHaveLength(50);
    expect(page.nextCursor).toBe("m11");
  });

  test("a redeem past the balance is 402; outside the app's min/max is 400 with the bounds", async () => {
    expect((await redeem(3001)).status).toBe(402);
    fake.seed({ config: { redemptionMinCents: 500, redemptionMaxCents: 2000 } });
    const low = await redeem(100, "k2");
    expect(low.status).toBe(400);
    expect(((await low.json()) as any).details).toEqual({ min: 500, max: 2000 });
    expect((await redeem(2500, "k3")).status).toBe(400);
    expect((await get("/public/config", null)).status).toBe(200);
  });

  test("reset puts the wallet back; a path the service doesn't have is a miss", async () => {
    await redeem(1000);
    fake.reset();
    fake.seed(undefined, RICH);
    expect(await (await get("/public/me/gift-cards")).json()).toEqual({ giftCards: [] });
    expect((await redeem(1000)).status).toBe(201);
    await expect(get("/public/nothing")).rejects.toThrow("miss");
  });
});
