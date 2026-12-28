import { afterEach, beforeEach, describe, expect, test } from "@jest/globals";
import { shopify } from "@tiledev/sdk-shopify";
import appJson from "../../../../app.json";
import shopJson from "../../../../fixtures/snapshot/shop.json";
import synthetic from "../../../../fixtures/snapshot/synthetic.json";
import collectionsJson from "../../../../fixtures/snapshot/collections.json";
import testdata from "../../../../testdata.json";
import { install, recorder, reset, seedFake, uninstall } from "../index";

// The Storefront contract suite (workspace specs/fixture-layer.md decisions 11, 18; slice DEL-3529): the same cases on
// two targets. Default: the fake (tier 0, jest). `FIXTURE_TARGET=real`: the fixture layer is uninstalled and the SDK
// talks to the real Storefront (tier 3, `storefront-contract`). Cases assert identity and shape — the picks' ids and
// handles, which fields are present and non-null — never quantities or prices, which move on the real store.

declare const process: { env: Record<string, string | undefined> };
const REAL = process.env.FIXTURE_TARGET === "real";
const extra = appJson.expo.extra as Record<string, any>;
const pick = testdata.snapshot.pick;
/** The base ships a placeholder snapshot with no captured collection (its one synthetic collection is reached only by deep link): the listing case needs a capture. */
const listCollections = REAL || (collectionsJson as { collections: unknown[] }).collections.length > 0;
/** The store's designated test product (decision 18: real-target writes touch only it), `testdata.json` `contract`. */
const testProduct = (testdata as { contract?: { testProduct?: { handle: string; variantId: string } } }).contract?.testProduct;

/** Refuse unless `tp` is still a test product on the Storefront the SDK talks to: `apptiletest` in its title (the
 *  hidden-show convention), the variant its own, and in no collection the channel lists (a smart collection can pull it
 *  in; decision 18, TD-Q10). The refusal is a red that says REFUSED, never a pass. */
async function preflight(tp: { handle: string; variantId: string }): Promise<string> {
  const product = (await shopify.products.byHandle(tp.handle)) as any;
  if (!product || !/apptiletest/i.test(product.title)) throw new Error(`REFUSED — ${tp.handle} is not an apptiletest product on the store`);
  if (!product.variants.some((v: { id: string }) => v.id === tp.variantId)) throw new Error(`REFUSED — ${tp.variantId} is not a variant of ${tp.handle}`);
  // `byHandle` selects no collections and the SDK exports no raw request, so this one read goes to the Storefront directly.
  const res = await fetch(`https://${extra.shopify.storeDomain}/api/${testdata.snapshot.apiVersion}/graphql.json`, {
    method: "POST",
    headers: { "content-type": "application/json", "X-Shopify-Storefront-Access-Token": extra.shopify.storefrontAccessToken },
    body: JSON.stringify({ query: "query($h: String!) { product(handle: $h) { collections(first: 5) { nodes { handle } } } }", variables: { h: tp.handle } }),
  });
  const nodes = ((await res.json()) as any)?.data?.product?.collections?.nodes;
  if (!Array.isArray(nodes)) throw new Error(`REFUSED — the Storefront did not answer ${tp.handle}'s collections`);
  if (nodes.length) throw new Error(`REFUSED — ${tp.handle} is in a collection (${nodes.map((n: { handle: string }) => n.handle).join(", ")})`);
  return tp.variantId;
}

/** A write's variant: on the real target only the designated test product, behind the preflight; the fake's own pick otherwise. */
async function writePreflight(): Promise<string> {
  if (!REAL) return pick.lowStock.variantId;
  if (!testProduct) throw new Error("REFUSED — no designated test product (testdata.json contract.testProduct {handle, variantId})");
  return preflight(testProduct);
}

/** The plan case's variant and plan (decision 18 *PM*): on the real target the test product, behind the preflight, refused
 *  until it is enrolled in a selling plan; the fake's own `pick.preorder` otherwise (the snapshot never holds the test product). */
async function planOf(tp: { handle: string; variantId: string }): Promise<{ variantId: string; planId: string }> {
  const product = (await shopify.products.byHandle(tp.handle)) as any;
  const planId = product?.variants.find((v: { id: string }) => v.id === tp.variantId)?.sellingPlan?.id;
  if (!planId) throw new Error(`REFUSED — test product has no selling plan (${tp.handle})`);
  return { variantId: tp.variantId, planId };
}
async function planPreflight(): Promise<{ variantId: string; planId: string }> {
  if (!REAL) return planOf({ handle: pick.preorder.handle, variantId: pick.preorder.variantId });
  return planOf({ handle: testProduct?.handle ?? "", variantId: await writePreflight() });
}

/** One Storefront read the SDK has no call for: the variant's price, its first allocation's plan charge and both per-unit
 *  amounts. Goes through `fetch`, so on the fake target it is the fake that answers. */
async function storefront(query: string, variables: Record<string, unknown>): Promise<any> {
  const res = await fetch(`https://${extra.shopify.storeDomain}/api/${testdata.snapshot.apiVersion}/graphql.json`, {
    method: "POST",
    headers: { "content-type": "application/json", "X-Shopify-Storefront-Access-Token": extra.shopify.storefrontAccessToken },
    body: JSON.stringify({ query, variables }),
  });
  return ((await res.json()) as any)?.data;
}
const PLAN_READ = `query($id: ID!) { node(id: $id) { ... on ProductVariant { price { amount }
  sellingPlanAllocations(first: 1) { nodes { checkoutChargeAmount { amount } remainingBalanceChargeAmount { amount }
    sellingPlan { id checkoutCharge { type value { __typename ... on MoneyV2 { amount } ... on SellingPlanCheckoutChargePercentageValue { percentage } } } } } } } } }`;

beforeEach(async () => {
  uninstall();
  if (!REAL) {
    install({ on: true });
    await reset();
  }
  shopify.init({
    storeDomain: extra.shopify.storeDomain,
    storefrontAccessToken: extra.shopify.storefrontAccessToken,
    apiVersion: testdata.snapshot.apiVersion,
    cache: false,
  } as never);
});

const noMiss = () => {
  if (!REAL) expect(recorder().misses).toEqual([]);
};

describe(`storefront contract (${REAL ? "real" : "fake"})`, () => {
  test("shop: a money format and a currency code", async () => {
    const shop = await shopify.shop.load();
    expect(shop).toEqual(expect.objectContaining({ moneyFormat: expect.any(String), currencyCode: expect.stringMatching(/^[A-Z]{3}$/) }));
    noMiss();
  });

  // Captured picks only: the real store has no synthetic product, and the fake serves the synthetic file from DEL-3536.
  const captured = Object.entries(pick as Record<string, { handle: string; productId: string; variantId: string; source?: string }>).filter(([, p]) => p.source !== "synthetic");
  (captured.length ? test.each(captured) : test.skip.each([["(none: the snapshot holds no captured pick)", { handle: "", productId: "", variantId: "" }]]))("product by handle: pick %s keeps its id and variant", async (_name, p) => {
    const product = (await shopify.products.byHandle(p.handle)) as any;
    expect(product?.id).toBe(p.productId);
    expect(product?.handle).toBe(p.handle);
    expect(product.variants.map((v: { id: string }) => v.id)).toContain(p.variantId);
    noMiss();
  });

  test("a handle the store lacks is null", async () => {
    expect(await shopify.products.byHandle("no-such-product-fixture-contract")).toBeNull();
    noMiss();
  });

  (listCollections ? test : test.skip)("collections: a page of handles, and a collection's products page", async () => {
    const list = (await shopify.collections.list({ first: 5 } as never)) as any;
    expect(list.nodes.length).toBeGreaterThan(0);
    expect(list.pageInfo).toEqual(expect.objectContaining({ hasNextPage: expect.any(Boolean) }));
    const page = (await shopify.collections.products(list.nodes[0].handle, { first: 4 } as never)) as any;
    expect(page.nodes.length).toBeGreaterThan(0);
    expect(page.nodes.length).toBeLessThanOrEqual(4);
    for (const n of page.nodes) expect(n).toEqual(expect.objectContaining({ id: expect.stringMatching(/^gid:\/\/shopify\/Product\//), handle: expect.any(String) }));
    noMiss();
  });

  test("cart: create with one line, read it back with the same line", async () => {
    // Real target: the test product only, behind the preflight; a cart is unreserved and expires on
    // its own, so nothing to clean up (Standing ruling).
    const variantId = await writePreflight();
    const cart = (await shopify.cart.create({ lines: [{ merchandiseId: variantId, quantity: 1 }] } as never)) as any;
    expect(cart.id).toMatch(/^gid:\/\/shopify\/Cart\//);
    const again = (await shopify.cart.get(cart.id)) as any;
    expect(again.id).toBe(cart.id);
    expect(again.lines.map((l: any) => l.merchandise?.id ?? l.variantId)).toEqual([variantId]);
    expect(again.lines[0].quantity).toBe(1);
    noMiss();
  });

  test("selling plan: per-unit amounts from the plan's charge, lines split by plan, the cart charges what no line defers", async () => {
    // Quantity 2, so line totals in place of per-unit amounts fail; amounts in cents, so a cent of drift fails.
    const { variantId, planId } = await planPreflight();
    const c = (m: any): number => Math.round(Number(m?.amount ?? m) * 100);
    const node = (await storefront(PLAN_READ, { id: variantId }))?.node;
    const alloc = node?.sellingPlanAllocations?.nodes?.[0];
    expect(alloc?.sellingPlan?.id).toBe(planId);
    const price = c(node.price);
    const charge = alloc.sellingPlan.checkoutCharge;
    const checkout = charge.type === "PERCENTAGE" ? Math.round((price * charge.value.percentage) / 100) : Math.min(price, c(charge.value));
    expect([c(alloc.checkoutChargeAmount), c(alloc.remainingBalanceChargeAmount)]).toEqual([checkout, price - checkout]);
    const cart = (await shopify.cart.create({
      lines: [
        { merchandiseId: variantId, quantity: 2, sellingPlanId: planId },
        { merchandiseId: variantId, quantity: 1 },
      ],
    } as never)) as any;
    const again = (await shopify.cart.get(cart.id)) as any;
    expect(again.lines.map((l: any) => [l.sellingPlanId, l.quantity]).sort()).toEqual([
      [planId, 2],
      [null, 1],
    ].sort());
    const plan = again.lines.find((l: any) => l.sellingPlanId);
    // The SDK multiplies Shopify's per-unit amounts by the quantity (`lineSellingPlan`).
    expect([c(plan.sellingPlan.checkoutCharge), c(plan.sellingPlan.remainingBalance), c(plan.cost.totalAmount)]).toEqual([2 * checkout, 2 * (price - checkout), 2 * price]);
    expect(again.lines.find((l: any) => !l.sellingPlanId).sellingPlan).toBeNull();
    expect(c(again.cost.subtotalAmount)).toBe(3 * price);
    expect(c(again.cost.checkoutChargeAmount)).toBe(3 * price - 2 * (price - checkout));
    noMiss();
  });
});

// The preflight itself, red-proved on the fake (DEL-3537): a seeded `apptiletest` product passes in no collection and is
// REFUSED once a collection lists it. Fake only — the real store's test product is checked by the cart case above.
describe("storefront contract preflight (fake)", () => {
  const TP = { handle: "apptiletest-contract-tee", variantId: "gid://shopify/ProductVariant/9100000000000002" };
  // A synthetic product's shape (every field `byHandle` selects), renamed; the fake's `variant.product` back-link dropped.
  const base = JSON.parse(JSON.stringify(synthetic.products[0], (k, v) => (k === "product" ? undefined : v)));
  const product = { ...base, id: "gid://shopify/Product/9100000000000001", handle: TP.handle, title: "apptiletest Contract Tee", variants: { nodes: [{ ...base.variants.nodes[0], id: TP.variantId }] } };
  const seed = (collections: unknown[]) => seedFake("storefront", { shop: shopJson.shop, localization: shopJson.localization, products: [product], collections });
  // `reset()` keeps the catalogue, so the committed snapshot goes back for whatever runs next.
  afterEach(() => seedFake("storefront", undefined));

  (REAL ? test.skip : test)("an apptiletest product in no collection passes", async () => {
    seed([]);
    await expect(preflight(TP)).resolves.toBe(TP.variantId);
    noMiss();
  });

  (REAL ? test.skip : test)("the test product in a collection is REFUSED", async () => {
    seed([{ id: "gid://shopify/Collection/9100000000000003", handle: "all-products", title: "All Products", productIds: [product.id] }]);
    await expect(preflight(TP)).rejects.toThrow(/^REFUSED — apptiletest-contract-tee is in a collection \(all-products\)$/);
    noMiss();
  });

  (REAL ? test.skip : test)("a test product in no selling plan is REFUSED by the plan case", async () => {
    seed([]);
    await expect(planOf(TP)).rejects.toThrow(/^REFUSED — test product has no selling plan \(apptiletest-contract-tee\)$/);
    noMiss();
  });
});
