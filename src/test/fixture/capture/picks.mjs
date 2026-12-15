// Named picks (workspace specs/fixture-layer.md decisions 11, 16, 19): a product a flow or persona needs, chosen by rule at
// capture so nothing copies a value. One pick per required case (decision 19), resolved to a captured product where the
// scanned subset has the case, else to the base's synthetic one. Capture refuses to write a snapshot in which any rule
// matches neither; the coverage check re-applies the rules to the committed snapshot. Each rule returns the variant a
// flow should use, or null. Rules come from the base's code where one exists (the SDK's `isLowStock`, `preorderPlanFor`),
// else a fixed number.
import { DEFAULT_LOW_STOCK_THRESHOLD, isAuctioned, isLowStock, preorderPlanFor } from "@tiledev/sdk-shopify";

export const SENTINEL = "sdkMock:fixture-code:7c41e9";

const amount = (money) => (money ? Number(money.amount) : NaN);
const discounted = (v) => amount(v.compareAtPrice) > amount(v.price);
const low = (p) => isLowStock(p.totalInventory, p.availableForSale, DEFAULT_LOW_STOCK_THRESHOLD);
const forSale = (p) => p.variants.nodes.find((v) => v.availableForSale) ?? null;
const anyVariant = (p) => forSale(p) ?? p.variants.nodes[0] ?? null;
const text = (html) => (html ?? "").replace(/<[^>]*>/g, "").trim();
// `preorderPlanFor` reads the SDK's normalised variant (`sellingPlan` = the first allocation's plan, products.js) and the
// product page's `blocked` (an auctioned product, `isAuctioned`); the snapshot holds Shopify's shape.
const preorder = (p, v) =>
  preorderPlanFor({ ...v, sellingPlan: v.sellingPlanAllocations?.nodes?.[0]?.sellingPlan ?? null }, { blocked: isAuctioned(p) }) !== null;

/** Never captured, never picked (decision 18, TD-Q10): the store's hidden contract test product. */
export const isTestProduct = (p) => /apptiletest/i.test(p.title ?? "");

// The low-stock and on-sale picks isolate one branch: the low-stock product has no discounted variant and the discounted
// one is not low, so a flow asserting one badge never passes on the other's data (ledger DEL-3528).
const CASES = {
  singleVariant: {
    says: "a product for sale with exactly one variant",
    match: (p) => (p.variants.nodes.length === 1 ? forSale(p) : null),
  },
  multiOption: {
    says: "a product for sale with at least two options of two or more values each",
    match: (p) => (p.options.filter((o) => o.values.length >= 2).length >= 2 ? forSale(p) : null),
  },
  onSale: {
    says: "a variant for sale whose compare-at price is above its price, the product not low on stock (isLowStock)",
    match: (p) => (low(p) ? null : (p.variants.nodes.find((v) => v.availableForSale && discounted(v)) ?? null)),
  },
  fullPrice: {
    says: "a product for sale with no variant whose compare-at price is above its price",
    match: (p) => (p.variants.nodes.some(discounted) ? null : forSale(p)),
  },
  soldOut: {
    says: "a product with no variant for sale",
    match: (p) => (!p.availableForSale && p.variants.nodes.length > 0 ? p.variants.nodes[0] : null),
  },
  lowStock: {
    says: `a product low on stock by the PDP's rule, isLowStock(totalInventory, availableForSale, ${DEFAULT_LOW_STOCK_THRESHOLD}), with no discounted variant`,
    match: (p) => (low(p) && !p.variants.nodes.some(discounted) ? forSale(p) : null),
  },
  inStock: {
    says: `a product for sale with more than ${DEFAULT_LOW_STOCK_THRESHOLD} in total inventory`,
    match: (p) => (p.availableForSale && p.totalInventory > DEFAULT_LOW_STOCK_THRESHOLD ? forSale(p) : null),
  },
  oneVariantSoldOut: {
    says: "a product with two or more variants, at least one not for sale (the variant picked) and at least one for sale",
    match: (p) => (p.variants.nodes.length >= 2 && forSale(p) ? (p.variants.nodes.find((v) => !v.availableForSale) ?? null) : null),
  },
  longTitle: {
    says: "a product whose title is at least 80 characters",
    match: (p) => (p.title.length >= 80 ? anyVariant(p) : null),
  },
  noImage: {
    says: "a product with no featured image and no images",
    match: (p) => (!p.featuredImage && p.images.nodes.length === 0 ? anyVariant(p) : null),
  },
  manyImages: {
    says: "a product with at least 5 images, or any video",
    match: (p) =>
      p.images.nodes.length >= 5 || p.media.nodes.some((m) => m.mediaContentType === "VIDEO" || m.mediaContentType === "EXTERNAL_VIDEO")
        ? anyVariant(p)
        : null,
  },
  preorder: {
    says: "a product with exactly one variant, a pre-order by preorderPlanFor (not auctioned, a first selling-plan allocation, for sale, quantity known and at most 0)",
    match: (p) => (p.variants.nodes.length === 1 && preorder(p, p.variants.nodes[0]) ? p.variants.nodes[0] : null),
  },
  preorderSibling: {
    says: "a product with two or more variants, at least one a pre-order by preorderPlanFor (the variant picked) and at least one sibling for sale with quantity above 0",
    match: (p) =>
      p.variants.nodes.length >= 2 && p.variants.nodes.some((v) => v.availableForSale && v.quantityAvailable > 0)
        ? (p.variants.nodes.find((v) => preorder(p, v)) ?? null)
        : null,
  },
  emptyDescription: {
    says: "a product whose description is empty",
    match: (p) => (text(p.description) === "" && text(p.descriptionHtml) === "" ? anyVariant(p) : null),
  },
};

// Every pick but noImage must carry a live featured image (capture refuses one that doesn't), so an imageless product
// is never a candidate for them: on a store whose first empty-description product had no image the
// rule matched it and capture refused instead of taking the next one.
export const RULES = Object.fromEntries(
  Object.entries(CASES).map(([name, rule]) => [
    name,
    { says: rule.says, match: (p) => (isTestProduct(p) || (name !== "noImage" && !p.featuredImage) ? null : rule.match(p)) },
  ]),
);

const idNumber = (gid) => Number(gid.slice(gid.lastIndexOf("/") + 1));
const byId = (products) => [...products].sort((a, b) => idNumber(a.id) - idNumber(b.id));

/** For each rule, the first captured product (by id) it matches, else the first synthetic one; `unresolved` names every
 *  rule that matched neither. A pick's `source` says which, so a check against the real store skips synthetic picks. */
export function resolvePicks(captured, synthetic = []) {
  const sources = [
    ["captured", byId(captured)],
    ["synthetic", byId(synthetic)],
  ];
  const pick = {};
  const unresolved = [];
  for (const [name, rule] of Object.entries(RULES)) {
    let found = null;
    for (const [source, products] of sources) {
      for (const p of products) {
        const v = rule.match(p);
        if (v) {
          found = { productId: p.id, handle: p.handle, title: p.title, variantId: v.id, variantTitle: v.title, image: p.featuredImage?.url ?? null, source, rule: rule.says };
          break;
        }
      }
      if (found) break;
    }
    if (found) pick[name] = found;
    else unresolved.push(`pick.${name} (${rule.says})`);
  }
  return { pick, unresolved };
}
