// The base generator (workspace specs/fixture-layer.md decision 17, story 15): a seeded synthetic snapshot in the
// capture's format, for base CI and any app with no store token.
//
//   node src/test/fixture/capture/generate.mjs --out <dir> [--seed 1] [--products 80]
//
// Writes `<dir>/snapshot/` (shop, collections, products — the bulk — and the base's synthetic file copied in verbatim),
// `<dir>/testdata.json` (the stamp + picks, as capture writes them) and `<dir>/personas/` (the base persona rules, the
// pick-naming ones instantiated from the picks). Reads no app.json, no token and no network: the shop is the probe
// identity below, the media the synthetic file's own. Same seed, same bytes. Refuses (exit 3) to write over the app's
// committed snapshot, and when the bulk alone doesn't resolve the picks the fakes' tests lean on (BULK_PICKS): the
// synthetic file fills the required cases a real store lacks, never the ordinary ones.
// Check the output with `FIXTURE_DIR=<dir>/snapshot TESTDATA=<dir>/testdata.json PERSONA_DIR=<dir>/personas
// node src/test/fixture/checks/coverage.mjs`.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { entityFile } from "./format.mjs";
import { resolvePicks } from "./picks.mjs";
import { contentHash } from "./stamp.mjs";

export const SENTINEL = "sdkMock:fixture-code:7c41e9";

const arg = (name, fallback) => {
  const at = process.argv.indexOf(name);
  return at > 0 ? process.argv[at + 1] : fallback;
};
const OUT = arg("--out", null);
const SEED = Number(arg("--seed", "1"));
const COUNT = Number(arg("--products", "80"));
/** The base-owned synthetic file (decision 19), copied verbatim. */
const SYNTHETIC = "src/test/fixture/synthetic/synthetic.json";
/** The Storefront schema pin the fakes execute against; the generated stamp names it as a capture's would. */
const API_VERSION = "2026-07";
const SCHEMA = `src/test/fixture/schema/storefront-${API_VERSION}.json`;

/** The probe identity: a merchant that is no fleet app (testing-stack "probe identity"; no probe app.json exists yet). */
const PROBE = {
  store: "probe-fixture.myshopify.com",
  web: "https://probe-fixture.example.test",
  shop: { name: "Probe Fixture Store", moneyFormat: "${{amount}}", paymentSettings: { currencyCode: "USD" } },
  localization: { country: { isoCode: "US", name: "United States" } },
};
/** A fixed stamp time, so a regeneration is byte-identical. */
const GENERATED_AT = "2026-10-31T00:00:00.000Z";
/** Picks the bulk must resolve itself: the ones the fakes' tests and `shopper.winner` read (coverage (b), personas). */
const BULK_PICKS = ["lowStock", "onSale", "inStock", "singleVariant", "multiOption", "fullPrice", "soldOut", "oneVariantSoldOut"];
const PAGE_SIZE = 20;
const PAGES = 3;

const refuse = (why) => {
  console.error(`generate refused: ${why}`);
  process.exit(3);
};

if (!OUT) refuse("--out <dir> is required (the generator never writes the app's own snapshot)");
const out = resolve(OUT);
if ([resolve("."), resolve("fixtures"), resolve("fixtures/snapshot"), resolve("fixtures/personas")].includes(out))
  refuse(`${OUT} is the app's committed snapshot or its parent`);
if (!Number.isInteger(SEED) || !Number.isInteger(COUNT) || COUNT < PAGE_SIZE * PAGES + 1)
  refuse(`--seed must be an integer and --products at least ${PAGE_SIZE * PAGES + 1} (one collection runs past its pages)`);

const syntheticText = readFileSync(SYNTHETIC, "utf8");
const synthetic = JSON.parse(syntheticText);

// ---- seeded bulk ---------------------------------------------------------------------------------------------------

/** mulberry32: small, seedable, the same sequence on every Node. */
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = prng(SEED);
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const one = (xs) => xs[int(0, xs.length - 1)];

/** Ids: 13-digit numbers per entity kind, far below the synthetic range (≥ 9×10¹⁵) that coverage refuses for bulk. */
const counters = {};
const gid = (kind, base) => {
  counters[kind] = (counters[kind] ?? 0) + 1;
  return `gid://shopify/${kind}/${base + counters[kind]}`;
};

const ADJECTIVES = ["Everyday", "Classic", "Relaxed", "Woven", "Soft", "Striped", "Vintage", "Light", "Cropped", "Easy"];
const NOUNS = ["Tee", "Cardigan", "Tote", "Mug", "Scarf", "Dress", "Jacket", "Candle", "Cap", "Sweater"];
const TYPES = ["TOPS", "BOTTOMS", "ACCESSORIES", "HOME DECOR"];
const SIZES = ["S", "M", "L", "XL"];
const COLOURS = ["Black", "Ivory", "Sage", "Rust"];
/** The synthetic file's media (Apptile CDN, versioned, 200-checked at DEL-3535): no new host for the secrets guard. */
const IMAGES = [...new Set(synthetic.products.flatMap((p) => p.images.nodes.map((i) => i.url)))];

const money = (n) => ({ amount: n.toFixed(2), currencyCode: "USD" });
const range = (xs) => ({ minVariantPrice: money(Math.min(...xs)), maxVariantPrice: money(Math.max(...xs)) });

function product(i) {
  const title = `${one(ADJECTIVES)} ${one(NOUNS)} ${i}`;
  const handle = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const shape = one(["single", "size", "size", "sizeColour"]);
  const options =
    shape === "single"
      ? [{ name: "Title", values: ["Default Title"] }]
      : shape === "size"
        ? [{ name: "Size", values: SIZES.slice(0, int(2, 4)) }]
        : [
            { name: "Size", values: SIZES.slice(0, int(2, 3)) },
            { name: "Color", values: COLOURS.slice(0, int(2, 3)) },
          ];
  const combos = options.reduce((acc, o) => acc.flatMap((c) => o.values.map((v) => [...c, { name: o.name, value: v }])), [[]]);
  const stock = one(["plenty", "plenty", "plenty", "low", "soldOut", "oneOut"]);
  const price = int(12, 80) - 0.01;
  const onSale = rand() < 0.3;
  const images = Array.from({ length: int(1, 4) }, () => {
    const url = one(IMAGES);
    return { url, altText: title, width: 800, height: 800 };
  });
  const variants = combos.map((selectedOptions, j) => {
    const qty =
      stock === "soldOut" ? 0 : stock === "low" ? (j === 0 ? int(1, Math.max(1, Math.floor(10 / combos.length))) : 0) : stock === "oneOut" && j === 0 ? 0 : int(12, 30);
    return {
      id: gid("ProductVariant", 2_000_000_000_000),
      title: selectedOptions.map((o) => o.value).join(" / "),
      sku: `PROBE-${i}-${j + 1}`,
      availableForSale: qty > 0,
      quantityAvailable: qty,
      price: money(price),
      compareAtPrice: onSale ? money(Math.round(price * 1.5) - 0.01) : null,
      selectedOptions,
      image: images[0],
      sellingPlanAllocations: { nodes: [] },
    };
  });
  const prices = variants.map(() => price);
  return {
    ratingMetafields: [null, null],
    id: gid("Product", 1_000_000_000_000),
    handle,
    title,
    description: `${title}, a probe fixture product.`,
    descriptionHtml: `<p>${title}, a probe fixture product.</p>`,
    vendor: "Probe Fixture Supply",
    productType: one(TYPES),
    tags: ["probe-fixture"],
    totalInventory: variants.reduce((n, v) => n + v.quantityAvailable, 0),
    availableForSale: variants.some((v) => v.availableForSale),
    priceRange: range(prices),
    compareAtPriceRange: onSale ? range(variants.map((v) => Number(v.compareAtPrice.amount))) : range([0]),
    options: options.map((o) => ({ id: gid("ProductOption", 4_000_000_000_000), ...o })),
    variants: { nodes: variants },
    images: { nodes: images },
    featuredImage: images[0],
    onlineStoreUrl: `${PROBE.web}/products/${handle}`,
    createdAt: new Date(Date.parse("2026-01-01T00:00:00Z") + i * 86_400_000).toISOString().replace(".000Z", "Z"),
    media: {
      nodes: images.map((img) => ({
        mediaContentType: "IMAGE",
        alt: img.altText,
        previewImage: { url: img.url, width: img.width, height: img.height },
        id: gid("MediaImage", 3_000_000_000_000),
        image: img,
      })),
    },
  };
}

const products = Array.from({ length: COUNT }, (_, i) => product(i + 1));

/** As capture scopes a collection: its first PAGES pages of PAGE_SIZE, `hasNextPage` when it runs past them. */
function collection(handle, title, members) {
  const kept = members.slice(0, PAGE_SIZE * PAGES);
  return {
    id: gid("Collection", 5_000_000_000_000),
    handle,
    title,
    description: `${title}, a probe fixture collection.`,
    descriptionHtml: `<p>${title}, a probe fixture collection.</p>`,
    image: members[0].featuredImage,
    filters: [],
    productIds: kept.map((p) => p.id),
    pageSize: PAGE_SIZE,
    pages: Math.max(1, Math.ceil(kept.length / PAGE_SIZE)),
    hasNextPage: members.length > kept.length,
  };
}
const collections = [
  collection("all", "All", products),
  ...TYPES.map((t) => collection(t.toLowerCase().replace(/ /g, "-"), t[0] + t.slice(1).toLowerCase(), products.filter((p) => p.productType === t))).filter(
    (c) => c.productIds.length,
  ),
];

// ---- picks, personas, write ----------------------------------------------------------------------------------------

const { pick, unresolved } = resolvePicks(products, synthetic.products);
if (unresolved.length) refuse(`unresolved ${unresolved.join(", ")}`);
const notBulk = BULK_PICKS.filter((n) => pick[n].source !== "captured");
if (notBulk.length) refuse(`the bulk resolves no ${notBulk.map((n) => `pick.${n} (${pick[n].rule})`).join(", ")} — seed ${SEED}`);

/** The base persona rules (decision 16); fabricated `@example.test` people, ids in the synthetic range. */
const person = (n, first, last, email, metafields) => ({
  id: `gid://shopify/Customer/${9_000_000_000_000_100 + n}`,
  firstName: first,
  lastName: last,
  emailAddress: { emailAddress: email, marketingState: "NOT_SUBSCRIBED" },
  phoneNumber: null,
  defaultAddress: null,
  tags: [],
  ...(metafields ? { metafields } : {}),
});
const bare = (g) => g.slice(g.lastIndexOf("/") + 1);
const card = "gid://shopify/GiftCard/9000000000000201";
const entry = (n, type, amountCents, reason, source, createdAt, extra = {}) => ({
  id: `fixture-ledger-${n}`, type, amountCents, currencyCode: "USD", reason, source, sourceRef: null, createdAt, expiresAt: null,
  giftCardGid: null, idempotencyKey: null, ...extra,
});
const personas = {
  "shopper.new": {
    rule: "a signed-in shopper with nothing yet: no orders, no wins, no store credit, no hold",
    customer: person(1, "Fixture", "Shopper", "shopper.new@example.test"),
  },
  "shopper.winner": {
    rule: "a signed-in shopper who won one live-auction lot (the inStock pick) in one show: auction.winner holds one live key, no silent_ keys",
    customer: person(2, "Fixture", "Winner", "shopper.winner@example.test", {
      "auction.winner": JSON.stringify({ "fixture-show-1": [{ winningBid: "30", variantId: bare(pick.inStock.variantId), productId: bare(pick.inStock.productId) }] }),
    }),
  },
  "shopper.withCredit": {
    rule: "a signed-in shopper with tile store credit: $20.00 to spend, earned $25.00 (signup, a live join), spent $5.00 on one active app gift card",
    customer: person(3, "Fixture", "Credit", "shopper.withcredit@example.test", {}),
    tileCredit: {
      balanceCents: 2000, lifetimeEarnedCents: 2500, lifetimeRedeemedCents: 500, expiringCents: 0,
      ledger: [
        entry(3, "redeem", 500, "Applied to the cart in the app", "redemption", "2026-10-20T15:00:00.000Z", { sourceRef: card, giftCardGid: card, idempotencyKey: "app-cart-fixture-1" }),
        entry(2, "earn", 1500, "Joined a live show", "live-join", "2026-10-10T18:00:00.000Z"),
        entry(1, "earn", 1000, "Welcome credit", "signup", "2026-10-01T12:00:00.000Z"),
      ],
      giftCards: [
        { id: "fixture-card-0", shopifyGiftCardGid: card, last4: "0001", initialAmountCents: 500, currencyCode: "USD", createdAt: "2026-10-20T15:00:00.000Z",
          expiresAt: null, status: "active", ledgerEntryId: "fixture-ledger-3", redemptionAmountCents: 500 },
      ],
    },
  },
};

const snapshotDir = join(out, "snapshot");
const personasDir = join(out, "personas");
rmSync(snapshotDir, { recursive: true, force: true });
rmSync(personasDir, { recursive: true, force: true });
mkdirSync(snapshotDir, { recursive: true });
mkdirSync(personasDir, { recursive: true });
writeFileSync(join(snapshotDir, "shop.json"), `${JSON.stringify({ sdkMock: SENTINEL, shop: PROBE.shop, localization: PROBE.localization })}\n`);
writeFileSync(join(snapshotDir, "collections.json"), entityFile("collections", collections));
writeFileSync(join(snapshotDir, "products.json"), entityFile("products", products));
writeFileSync(join(snapshotDir, "synthetic.json"), syntheticText);
for (const [name, p] of Object.entries(personas))
  writeFileSync(join(personasDir, `${name}.json`), `${JSON.stringify({ sdkMock: SENTINEL, persona: name, ...p }, null, 2)}\n`);

const { hash, bytes } = contentHash(snapshotDir);
const testdata = {
  snapshot: {
    capturedAt: GENERATED_AT,
    store: PROBE.store,
    apiVersion: API_VERSION,
    schema: existsSync(SCHEMA) ? SCHEMA : refuse(`no pinned schema ${SCHEMA}`),
    generated: { seed: SEED, products: COUNT },
    counts: {
      collections: collections.length,
      absentCollections: [],
      wholeCollections: collections.filter((c) => !c.hasNextPage).length,
      products: products.length,
      variants: products.reduce((n, p) => n + p.variants.nodes.length, 0),
      productsWithTruncatedVariants: 0,
      excludedTestProducts: 0,
      synthetic: { products: synthetic.products.length, collections: synthetic.collections.length },
      bytes,
    },
    contentHash: hash,
    pick,
  },
};
writeFileSync(join(out, "testdata.json"), `${JSON.stringify(testdata, null, 2)}\n`);
console.log(`generated ${OUT}: seed=${SEED} ${JSON.stringify(testdata.snapshot.counts)} ${hash}`);
