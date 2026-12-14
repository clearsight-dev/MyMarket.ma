import { beforeEach, describe, expect, test } from "@jest/globals";
import { cartHoldFake, DEFAULT_HOLD_SECONDS } from "./index";
import { setClock } from "../clock";
import { loadSnapshot } from "../storefront";
import testdata from "../../../../testdata.json";

// The cart-hold fake's own state (workspace specs/fixture-layer.md decision 7, slice DEL-3531): a reservation lapses on
// the one clock, the `expire` transition lapses them all, and `reset()` puts the clock, the stock and the ids back.

const T0 = Date.parse("2026-10-31T10:00:00Z");
let now = T0;
const miss = (): never => {
  throw new TypeError("miss");
};
const fake = cartHoldFake(miss);
const claim = (variantId: string, quantity: number) =>
  fake.handle(new Request("https://reservation.test/claim", { method: "POST", body: JSON.stringify({ variantId, quantity }) }));

beforeEach(() => {
  fake.reset();
  setClock(() => now);
  now = T0;
  fake.seed({ stock: { "42": 1 } });
});

describe("cart-hold fake", () => {
  test("a held unit is free again once the hold length has run on the clock", async () => {
    expect((await claim("42", 1)).status).toBe(200);
    expect((await claim("42", 1)).status).toBe(409);
    now = T0 + DEFAULT_HOLD_SECONDS * 1000 - 1;
    expect((await claim("42", 1)).status).toBe(409);
    now = T0 + DEFAULT_HOLD_SECONDS * 1000;
    expect((await claim("42", 1)).status).toBe(200);
  });

  test("the `expire` transition lapses every reservation at once; an unknown transition throws", async () => {
    await claim("42", 1);
    expect(await (await claim("42", 1)).json()).toEqual({ ok: false, reason: "SOLD_OUT", effectiveInventory: 0 });
    fake.transition!("expire");
    expect(fake.state().reservations).toEqual([]);
    expect((await claim("42", 1)).status).toBe(200);
    expect(() => fake.transition!("end")).toThrow(/no transition/);
  });

  test("unseeded, stock comes from the snapshot: the sold-out pick refuses with 0, the low-stock pick holds exactly its quantity", async () => {
    const tail = (gid: string) => gid.split("/").pop()!;
    const soldOut = tail(testdata.snapshot.pick.soldOut.variantId);
    expect(await (await claim(soldOut, 1)).json()).toEqual({ ok: false, reason: "SOLD_OUT", effectiveInventory: 0 });
    const low = testdata.snapshot.pick.lowStock.variantId;
    const quantity = (loadSnapshot().products as any[]).flatMap((p) => p.variants.nodes).find((v) => v.id === low).quantityAvailable;
    expect((await claim(tail(low), quantity)).status).toBe(200);
    expect(await (await claim(tail(low), 1)).json()).toEqual({ ok: false, reason: "SOLD_OUT", effectiveInventory: 0 });
  });

  test("an unknown path is a miss, not an answer", async () => {
    await expect(fake.handle(new Request("https://reservation.test/other", { method: "POST", body: "{}" }))).rejects.toThrow("miss");
  });

  test("reset() empties reservations, the ledger and the id counter", async () => {
    await claim("42", 1);
    fake.reset();
    expect(fake.state()).toEqual({ reservations: [], ledger: [] });
    fake.seed({ stock: { "42": 1 } });
    await claim("42", 1);
    expect(fake.state().reservations[0].id).toBe(1);
  });
});
