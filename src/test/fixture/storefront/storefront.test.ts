import { beforeEach, describe, expect, test } from "@jest/globals";
import { shopify } from "@tiledev/sdk-shopify";
import appJson from "../../../../app.json";
import collectionsJson from "../../../../fixtures/snapshot/collections.json";
import testdata from "../../../../testdata.json";
import { install, recorder, reset, transition, uninstall } from "../index";

// The Storefront fake (workspace specs/fixture-layer.md decision 6, slice DEL-3529): the SDK's own calls, through the
// `fetch` router, answered from the snapshot by executing the SDK's documents against the pinned schema. No miss.

const extra = appJson.expo.extra as Record<string, any>;
const pick = testdata.snapshot.pick;

beforeEach(async () => {
  // Each family resets in its own beforeEach.
  uninstall();
  install({ on: true });
  await reset();
  shopify.init({
    storeDomain: extra.shopify.storeDomain,
    storefrontAccessToken: extra.shopify.storefrontAccessToken,
    apiVersion: testdata.snapshot.apiVersion,
    cache: false,
  } as never);
});

describe("storefront fake", () => {
  test("shop: the snapshot's name and money format", async () => {
    const shop = await shopify.shop.load();
    expect(shop).toEqual(expect.objectContaining({ moneyFormat: expect.any(String) }));
    expect(recorder().misses).toEqual([]);
  });

  test("a product by handle: the pick, with its variants", async () => {
    const product = await shopify.products.byHandle(pick.lowStock.handle);
    expect(product?.id).toBe(pick.lowStock.productId);
    expect(product?.variants.map((v: { id: string }) => v.id)).toContain(pick.lowStock.variantId);
    expect(recorder().misses).toEqual([]);
  });

  // The base ships a placeholder snapshot with no captured collection (its synthetic one is reached only by deep link); an app's capture runs this.
  (collectionsJson.collections.length ? test : test.skip)("a collection page: products in the snapshot's order, paged", async () => {
    const collections = await shopify.collections.list({ first: 5 } as never);
    const handle = (collections as any).nodes?.[0]?.handle;
    expect(handle).toEqual(expect.any(String));
    const page = await shopify.collections.products(handle, { first: 4 } as never);
    expect((page as any).nodes.length).toBeGreaterThan(0);
    expect(recorder().misses).toEqual([]);
  });

  test("a product the snapshot lacks is null, not an error", async () => {
    expect(await shopify.products.byHandle("no-such-product-in-the-snapshot")).toBeNull();
  });

  test("cart: create with a line, read it back; reset forgets it", async () => {
    const cart = await shopify.cart.create({ lines: [{ merchandiseId: pick.lowStock.variantId, quantity: 1 }] } as never);
    const id = (cart as any).id;
    const again = await shopify.cart.get(id);
    expect((again as any).lines.map((l: any) => l.merchandise?.id ?? l.variantId)).toContain(pick.lowStock.variantId);
    await reset();
    expect(await shopify.cart.get(id)).toBeNull();
    expect(recorder().misses).toEqual([]);
  });
});

// The cart's shape: a buyer country for carts without one, and cart-level discount allocations, set by
// transitions and cleared by reset, so one case's discounts never reach the next.
describe("storefront fake: cart transitions", () => {
  const line = () => [{ merchandiseId: pick.lowStock.variantId, quantity: 1 }];
  test("a country and both discounts at once; the subtotal stays whole, the total loses the order discount only", async () => {
    transition("storefront", "buyerCA");
    transition("storefront", "orderDiscount");
    transition("storefront", "shippingDiscount");
    const cart = (await shopify.cart.create({ lines: line() } as never)) as any;
    expect(cart.buyerIdentity.countryCode).toBe("CA");
    expect(cart.discounts).toEqual([
      { amount: { amount: "5.00", currencyCode: "USD" }, code: "WELCOME", title: null, onShipping: false },
      { amount: { amount: "8.50", currencyCode: "USD" }, code: null, title: "Free shipping", onShipping: true },
    ]);
    expect(Number(cart.cost.subtotalAmount.amount) - Number(cart.cost.totalAmount.amount)).toBeCloseTo(5);
    expect(recorder().misses).toEqual([]);
  });

  test("reset clears them; an unknown name throws", async () => {
    transition("storefront", "buyerUS");
    transition("storefront", "orderDiscount");
    await reset();
    const cart = (await shopify.cart.create({ lines: line() } as never)) as any;
    expect(cart.buyerIdentity.countryCode).toBeNull();
    expect(cart.discounts).toEqual([]);
    expect(() => transition("storefront", "freeEverything")).toThrow("sdkMock: no transition storefront/freeEverything");
  });
});

// Selling plans (spec decision 6 *PM*, slice DEL-3552): Shopify answers a line's plan amounts per unit (the SDK
// multiplies them by the quantity), so every case runs at quantity 2: a fake returning line totals reads double.
describe("storefront fake: selling plans", () => {
  const amount = (m: any): number => Number(m?.amount);
  const planned = async (variantId: string) => {
    const [variant] = (await shopify.variants.byIds([variantId])) as any[];
    expect(variant.sellingPlan?.id).toEqual(expect.any(String));
    return variant;
  };

  test.each(["preorder", "preorderSibling"])("pick.%s: the line keeps its plan, per-unit amounts; outright is a second line", async (name) => {
    const p = (pick as Record<string, { variantId: string }>)[name];
    const variant = await planned(p.variantId);
    const per = amount(variant.price);
    // The synthetic plan is PRICE 0 (decision 19): nothing at checkout, the whole price later — per unit, on the variant.
    expect(amount({ amount: variant.sellingPlan.remainingBalance })).toBe(per);
    const cart = (await shopify.cart.create({
      lines: [
        { merchandiseId: p.variantId, quantity: 2, sellingPlanId: variant.sellingPlan.id },
        { merchandiseId: p.variantId, quantity: 1 },
      ],
    } as never)) as any;
    expect(cart.lines).toHaveLength(2);
    const [plan, outright] = [cart.lines.find((l: any) => l.sellingPlanId), cart.lines.find((l: any) => !l.sellingPlanId)];
    expect(plan.sellingPlanId).toBe(variant.sellingPlan.id);
    expect(plan.quantity).toBe(2);
    expect(amount(plan.sellingPlan.checkoutCharge)).toBe(0);
    expect(amount(plan.sellingPlan.remainingBalance)).toBe(per * 2);
    expect(amount(plan.cost.totalAmount)).toBe(per * 2);
    expect(outright.sellingPlan).toBeNull();
    expect(outright.quantity).toBe(1);
    // The cart charges now what no line defers: subtotal less every line's remaining balance.
    expect(amount(cart.cost.subtotalAmount)).toBe(per * 3);
    expect(amount(cart.cost.checkoutChargeAmount)).toBe(per * 3 - per * 2);
    expect(recorder().misses).toEqual([]);
  });

  test("an add with the plan joins the planned line; an update can drop the plan", async () => {
    const variant = await planned(pick.preorder.variantId);
    const cart = (await shopify.cart.create({ lines: [{ merchandiseId: variant.id, quantity: 1 }] } as never)) as any;
    const added = (await shopify.cart.addLines(cart.id, [
      { merchandiseId: variant.id, quantity: 1, sellingPlanId: variant.sellingPlan.id },
      { merchandiseId: variant.id, quantity: 1, sellingPlanId: variant.sellingPlan.id },
    ] as never)) as any;
    expect(added.lines.map((l: any) => [l.sellingPlanId, l.quantity])).toEqual([
      [null, 1],
      [variant.sellingPlan.id, 2],
    ]);
    const line = added.lines.find((l: any) => l.sellingPlanId);
    const updated = (await shopify.cart.updateLines(cart.id, [{ id: line.id, quantity: 2, sellingPlanId: null }] as never)) as any;
    expect(updated.lines.find((l: any) => l.id === line.id).sellingPlan).toBeNull();
    expect(amount(updated.cost.checkoutChargeAmount)).toBe(amount(updated.cost.subtotalAmount));
    expect(recorder().misses).toEqual([]);
  });

  test("a plan the variant isn't allocated is a userError, and the cart stays as it was", async () => {
    const variant = await planned(pick.preorder.variantId);
    await expect(
      shopify.cart.create({ lines: [{ merchandiseId: pick.lowStock.variantId, quantity: 1, sellingPlanId: variant.sellingPlan.id }] } as never),
    ).rejects.toThrow(/selling plan/i);
    const cart = (await shopify.cart.create({ lines: [{ merchandiseId: variant.id, quantity: 1 }] } as never)) as any;
    await expect(
      shopify.cart.addLines(cart.id, [{ merchandiseId: variant.id, quantity: 1, sellingPlanId: "gid://shopify/SellingPlan/1" }] as never),
    ).rejects.toThrow(/selling plan/i);
    expect(((await shopify.cart.get(cart.id)) as any).lines.map((l: any) => l.quantity)).toEqual([1]);
    expect(recorder().misses).toEqual([]);
  });
});
