// fixtures:capture (workspace specs/fixture-layer.md decisions 10, 11, 15, 16): writes the app's Storefront snapshot.
//
//   node src/test/fixture/capture/capture.mjs [--out fixtures/snapshot] [--testdata testdata.json] [--from <snapshot dir>]
//
// Store domain, API version and market from app.json (`expo.extra.shopify`); the token by name, the same key. One
// paginated query per referenced collection whose field list IS the allowlist (the SDK's product, variant, collection
// and filter selections); response bodies only, never headers or cursors. Scope: shop, every collection the committed
// Live Layer (prod) references, its first PAGES pages of PAGE_SIZE, and at least one referenced collection whole.
// Written to `<out>.new/`, swapped in only when every pick resolves with a live image, then stamped in testdata.json.
// A product with `apptiletest` in its title (the store's hidden contract test product) is never captured. The base's
// synthetic file (decision 19) is copied in verbatim and fills every required case the captured subset lacks.
// `--from <dir>` re-runs everything after the fetch over an existing snapshot instead of the store (no token, no
// Storefront calls; the image checks still run): the seam the pick and exclusion reds are shown on.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { entityFile } from "./format.mjs";
import { isTestProduct, resolvePicks } from "./picks.mjs";
import { contentHash } from "./stamp.mjs";

export const SENTINEL = "sdkMock:fixture-code:7c41e9";

/** The SDK's default (`collections.js` `first = 20`); the Live Layer sets no `app.storefront.productsPerPage`. */
const PAGE_SIZE = 20;
const PAGES = 3;
const CONCURRENCY = 3;

const arg = (name, fallback) => {
  const at = process.argv.indexOf(name);
  return at > 0 ? process.argv[at + 1] : fallback;
};
const OUT = arg("--out", "fixtures/snapshot");
const TESTDATA = arg("--testdata", "testdata.json");
const FROM = arg("--from", null);
/** The base-owned synthetic file (bound; custom + logged until the lift), copied into the snapshot under this name. */
const SYNTHETIC = "src/test/fixture/synthetic/synthetic.json";

const refuse = (why) => {
  console.error(`capture refused: ${why}`);
  rmSync(`${OUT}.new`, { recursive: true, force: true });
  process.exit(3);
};

const shopify = JSON.parse(readFileSync("app.json", "utf8")).expo?.extra?.shopify ?? {};
const { storeDomain, apiVersion, country, language } = shopify;
const token = shopify.storefrontAccessToken;
if (!storeDomain || !apiVersion || (!token && !FROM)) refuse("app.json expo.extra.shopify needs storeDomain, apiVersion and storefrontAccessToken");
const ENDPOINT = `https://${storeDomain}/api/${apiVersion}/graphql.json`;
const IN_CONTEXT = [country && `country: ${country}`, language && `language: ${language}`].filter(Boolean).join(", ");
const DIRECTIVE = IN_CONTEXT ? `@inContext(${IN_CONTEXT})` : "";

// ---- the allowlist: the SDK's selections (sdk-shopify queries.js ProductFields, VariantFields, CollectionFields,
// CollectionProducts' pageInfo + filters, ratings.js), originals only (no image transform). ----
const MONEY = "amount currencyCode";
const IMAGE = "url altText width height";
// A plan's checkout charge (decision 11 *PM*), so the fake computes a captured plan's amounts as it does the synthetic
// one's; `value` is a union, and its `__typename` is what the fake resolves it by.
const CHECKOUT_CHARGE = `checkoutCharge { type value { __typename ... on MoneyV2 { ${MONEY} } ... on SellingPlanCheckoutChargePercentageValue { percentage } } }`;
const PRODUCT = `
  ratingMetafields: metafields(identifiers: [{namespace: "reviews", key: "rating"}, {namespace: "reviews", key: "rating_count"}]) { key value }
  id handle title description descriptionHtml vendor productType tags totalInventory availableForSale
  priceRange { minVariantPrice { ${MONEY} } maxVariantPrice { ${MONEY} } }
  compareAtPriceRange { minVariantPrice { ${MONEY} } maxVariantPrice { ${MONEY} } }
  options { id name values }
  variants(first: 100) {
    nodes {
      id title sku availableForSale quantityAvailable
      price { ${MONEY} } compareAtPrice { ${MONEY} }
      selectedOptions { name value }
      image { ${IMAGE} }
      sellingPlanAllocations(first: 1) { nodes { sellingPlan { id name ${CHECKOUT_CHARGE} } } }
    }
    pageInfo { hasNextPage }
  }
  images(first: 20) { nodes { ${IMAGE} } }
  featuredImage { ${IMAGE} }
  onlineStoreUrl createdAt
  media(first: 250) {
    nodes {
      mediaContentType alt
      previewImage { url width height }
      ... on MediaImage { id image { ${IMAGE} } }
      ... on Video { id sources { url mimeType width height } }
      ... on ExternalVideo { id embeddedUrl host }
    }
  }`;
const COLLECTION_PAGE = `query CaptureCollection($handle: String!, $first: Int!, $after: String) ${DIRECTIVE} {
  collection(handle: $handle) {
    id handle title description descriptionHtml image { ${IMAGE} }
    products(first: $first, after: $after) {
      nodes { ${PRODUCT} }
      pageInfo { hasNextPage endCursor }
      filters { id label type values { id label count input } }
    }
  }
}`;
const SHOP = `query CaptureShop ${DIRECTIVE} {
  shop { name moneyFormat paymentSettings { currencyCode } }
  localization { country { isoCode name } }
}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function gql(query, variables = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Shopify-Storefront-Access-Token": token },
      body: JSON.stringify({ query, variables }),
    });
    const body = res.ok ? await res.json() : null;
    const throttled = res.status === 429 || res.status >= 500 || body?.errors?.some((e) => e.extensions?.code === "THROTTLED");
    if (throttled && attempt < 5) {
      await sleep(1000 * 2 ** attempt);
      continue;
    }
    if (!res.ok) refuse(`${res.status} from the Storefront API`);
    if (body.errors?.length) refuse(`Storefront errors: ${body.errors.map((e) => e.message).join("; ")}`);
    return body.data;
  }
}

/** Every collection the committed prod Live Layer names: `{type: "collection", handle}` items and `collectionHandle` values. */
function referencedHandles() {
  const files = JSON.parse(readFileSync("src/config/liveLayerSnapshot.json", "utf8")).prod.files;
  const handles = new Set();
  const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === "object") {
      if (o.type === "collection" && typeof o.handle === "string") handles.add(o.handle);
      if (typeof o.collectionHandle === "string" && o.collectionHandle) handles.add(o.collectionHandle);
      Object.values(o).forEach(walk);
    }
  };
  walk(files);
  return [...handles].sort();
}

/** The first `pages` pages of one collection (all of it when `pages` is Infinity); null when the store has no such handle. */
async function captureCollection(handle, pages) {
  const productIds = [];
  const products = [];
  let collection = null;
  let filters = [];
  let after = null;
  let hasNextPage = true;
  let fetched = 0;
  while (hasNextPage && fetched < pages) {
    const data = await gql(COLLECTION_PAGE, { handle, first: PAGE_SIZE, after });
    if (!data.collection) return null;
    const { products: page, ...fields } = data.collection;
    if (fetched === 0) {
      collection = fields;
      filters = page.filters;
    }
    for (const p of page.nodes) {
      productIds.push(p.id);
      products.push(p);
    }
    hasNextPage = page.pageInfo.hasNextPage;
    after = page.pageInfo.endCursor;
    fetched++;
  }
  return { collection: { ...collection, filters, productIds, pageSize: PAGE_SIZE, pages: fetched, hasNextPage }, products };
}

async function pool(items, worker) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await worker(items[i]);
      }
    }),
  );
  return out;
}

const idNumber = (gid) => Number(gid.slice(gid.lastIndexOf("/") + 1));


/** The pinned Storefront schema for this API version, fetched only when the version has none (an API-version bump).
 *  Always written in the app's `src/test/fixture/schema/`, whatever `--out` says: it is base data, not the merchant's. */
async function pinSchema() {
  const path = `src/test/fixture/schema/storefront-${apiVersion}.json`;
  if (existsSync(path)) return path;
  if (FROM) refuse(`no pinned schema ${path}, and --from makes no Storefront calls`);
  const typeRef = "kind name ofType { kind name ofType { kind name ofType { kind name ofType { kind name } } } }";
  const data = await gql(`query CaptureSchema { __schema {
    queryType { name } mutationType { name }
    types { kind name
      fields(includeDeprecated: true) { name isDeprecated args { name type { ${typeRef} } defaultValue } type { ${typeRef} } }
      inputFields { name type { ${typeRef} } defaultValue }
      interfaces { name } enumValues(includeDeprecated: true) { name isDeprecated } possibleTypes { name } }
    directives { name locations args { name type { ${typeRef} } defaultValue } } } }`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify({ sdkMock: SENTINEL, apiVersion, data })}\n`);
  return path;
}

async function imageIsLive(url) {
  if (!url) return false;
  const res = await fetch(url, { method: "HEAD" });
  return res.status === 200;
}

/** The store's shop, collections and products: fetched, or read back from an existing snapshot with `--from`. */
async function fetchStore() {
  if (FROM) {
    const rows = (file) => readFileSync(join(FROM, file), "utf8").split("\n").filter((l) => l.startsWith('{"') && !l.startsWith('{"sdkMock"')).map((l) => JSON.parse(l.replace(/,$/, "")));
    const { sdkMock, ...shopData } = JSON.parse(readFileSync(join(FROM, "shop.json"), "utf8"));
    return { shopData, collections: rows("collections.json"), products: rows("products.json"), truncatedVariants: 0 };
  }
  const handles = referencedHandles();
  const shopData = await gql(SHOP);
  const captured = await pool(handles, (h) => captureCollection(h, PAGES));

  // At least one referenced collection whole (a real end-of-list), or no snapshot.
  if (!captured.some((c) => c && !c.collection.hasNextPage)) {
    refuse("no referenced collection was captured to its end within the page limit");
  }

  const collections = [];
  const byId = new Map();
  let truncatedVariants = 0;
  handles.forEach((handle, i) => {
    const c = captured[i];
    if (!c) {
      collections.push({ handle, absent: true });
      return;
    }
    collections.push(c.collection);
    for (const p of c.products) {
      if (byId.has(p.id)) continue;
      const { pageInfo, ...variants } = p.variants;
      if (pageInfo.hasNextPage) truncatedVariants++;
      byId.set(p.id, { ...p, variants });
    }
  });
  return { shopData, collections, products: [...byId.values()], truncatedVariants };
}

async function main() {
  const fetched = await fetchStore();
  const { shopData, truncatedVariants } = fetched;
  const testProducts = new Set(fetched.products.filter(isTestProduct).map((p) => p.id));
  const products = fetched.products.filter((p) => !testProducts.has(p.id)).sort((a, b) => idNumber(a.id) - idNumber(b.id));
  const collections = fetched.collections.map((c) => (c.absent ? c : { ...c, productIds: c.productIds.filter((id) => !testProducts.has(id)) }));

  const syntheticText = readFileSync(SYNTHETIC, "utf8");
  const synthetic = JSON.parse(syntheticText);
  const { pick, unresolved } = resolvePicks(products, synthetic.products);
  if (unresolved.length) refuse(`unresolved ${unresolved.join(", ")}`);
  for (const [name, p] of Object.entries(pick)) {
    if (name === "noImage") continue; // its case is the absence the check would refuse
    if (!(await imageIsLive(p.image))) refuse(`pick.${name} ${p.handle}: featured image is not 200 (${p.image ?? "none"})`);
  }

  const schema = await pinSchema();

  const staging = `${OUT}.new`;
  rmSync(staging, { recursive: true, force: true });
  mkdirSync(staging, { recursive: true });
  writeFileSync(join(staging, "shop.json"), `${JSON.stringify({ sdkMock: SENTINEL, ...shopData })}\n`);
  writeFileSync(join(staging, "collections.json"), entityFile("collections", collections));
  writeFileSync(join(staging, "products.json"), entityFile("products", products));
  writeFileSync(join(staging, "synthetic.json"), syntheticText);

  const old = `${OUT}.old`;
  rmSync(old, { recursive: true, force: true });
  if (existsSync(OUT)) renameSync(OUT, old);
  renameSync(staging, OUT);
  rmSync(old, { recursive: true, force: true });

  const { hash, bytes } = contentHash(OUT);
  const variants = products.reduce((n, p) => n + p.variants.nodes.length, 0);
  const testdata = existsSync(TESTDATA) ? JSON.parse(readFileSync(TESTDATA, "utf8")) : {};
  testdata.snapshot = {
    capturedAt: new Date().toISOString(),
    store: storeDomain,
    apiVersion,
    schema,
    counts: {
      collections: collections.filter((c) => !c.absent).length,
      absentCollections: collections.filter((c) => c.absent).map((c) => c.handle),
      wholeCollections: collections.filter((c) => !c.absent && !c.hasNextPage).length,
      products: products.length,
      variants,
      productsWithTruncatedVariants: truncatedVariants,
      excludedTestProducts: testProducts.size,
      synthetic: { products: synthetic.products.length, collections: synthetic.collections.length },
      bytes,
    },
    contentHash: hash,
    pick,
  };
  writeFileSync(TESTDATA, `${JSON.stringify(testdata, null, 2)}\n`);
  console.log(`captured ${OUT}: ${JSON.stringify(testdata.snapshot.counts)} ${hash}`);
}

await main();
