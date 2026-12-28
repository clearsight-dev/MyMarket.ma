// fixture-coverage, tier 0 (workspace specs/fixture-layer.md decisions 12, 19): the snapshot is the one capture stamped.
// (c) recomputes the content hash of fixtures/snapshot and compares it with testdata.json's stamp; checks the synthetic
// file is the base's, verbatim, every entity in it marked and in the synthetic id range, and no captured id in that range;
// re-resolves every required-case pick and requires the stamp's; re-checks `pick.lowStock` against the SDK's own
// `isLowStock`, independent of the pick rules; and resolves every persona's product references (decision 16: an
// `auction.winner` lot names a snapshot product and one of its variants, by bare id). Every failure is reported. (a) handler and (b) field
// coverage join this check with the Storefront fake.
//
//   node src/test/fixture/checks/coverage.mjs           (FIXTURE_DIR / TESTDATA / PERSONA_DIR override the paths — the
//                                                   red-proof seam, and how the base generator's output is checked)
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_LOW_STOCK_THRESHOLD, isLowStock } from "@tiledev/sdk-shopify";
import { isTestProduct, resolvePicks, RULES } from "../capture/picks.mjs";
import { contentHash } from "../capture/stamp.mjs";

export const SENTINEL = "sdkMock:fixture-code:7c41e9";

/** Synthetic ids start at 9×10¹⁵ + 1 (decision 19, TD-Q14); a captured id at or above 9×10¹⁵ is refused. */
const SYNTHETIC_FLOOR = 9_000_000_000_000_000;
const SYNTHETIC_SOURCE = "src/test/fixture/synthetic/synthetic.json";

const dir = process.env.FIXTURE_DIR ?? "fixtures/snapshot";
const testdata = process.env.TESTDATA ?? "testdata.json";
const personasDir = process.env.PERSONA_DIR ?? "fixtures/personas";
const fails = [];
const fail = (why) => fails.push(why);
const stop = (why) => {
  console.log(`FAIL ${why}`);
  process.exit(1);
};

if (!existsSync(testdata)) stop(`no ${testdata}`);
const stamp = JSON.parse(readFileSync(testdata, "utf8")).snapshot;
if (!stamp?.contentHash) stop(`${testdata} has no snapshot stamp`);
if (!existsSync(dir)) stop(`no ${dir}`);

const { hash, bytes } = contentHash(dir);
if (hash !== stamp.contentHash) fail(`content hash expected ${stamp.contentHash} got ${hash} (edited without a recapture?)`);
if (bytes !== stamp.counts.bytes) fail(`bytes expected ${stamp.counts.bytes} got ${bytes}`);

const rows = (file) =>
  readFileSync(join(dir, file), "utf8")
    .split("\n")
    .filter((l) => l.startsWith("{\"") && !l.startsWith("{\"sdkMock\""))
    .map((l) => JSON.parse(l.replace(/,$/, "")));
const products = rows("products.json");
const collections = rows("collections.json");
if (products.length !== stamp.counts.products) fail(`products expected ${stamp.counts.products} got ${products.length}`);

const idNumber = (gid) => Number(gid.slice(gid.lastIndexOf("/") + 1));

// The captured side: no id in the synthetic range, no apptiletest product.
for (const p of products) {
  for (const e of [p, ...p.variants.nodes]) if (idNumber(e.id) >= SYNTHETIC_FLOOR) fail(`captured ${e.id} is in the synthetic id range (≥ 9×10¹⁵)`);
  if (isTestProduct(p)) fail(`captured ${p.handle} is an apptiletest product (never captured)`);
}
for (const c of collections) if (c.id && idNumber(c.id) >= SYNTHETIC_FLOOR) fail(`captured ${c.id} is in the synthetic id range (≥ 9×10¹⁵)`);

// The synthetic side: the base's file verbatim, every entity marked and in range.
const syntheticPath = join(dir, "synthetic.json");
let synthetic = { products: [], collections: [] };
if (!existsSync(syntheticPath)) fail(`no ${syntheticPath} (the base's synthetic file)`);
else {
  const text = readFileSync(syntheticPath, "utf8");
  if (existsSync(SYNTHETIC_SOURCE) && text !== readFileSync(SYNTHETIC_SOURCE, "utf8")) fail(`${syntheticPath} differs from ${SYNTHETIC_SOURCE} (copied verbatim)`);
  synthetic = JSON.parse(text);
  const entities = [
    ...synthetic.products.flatMap((p) => [p, ...p.variants.nodes, ...p.media.nodes]),
    ...synthetic.collections,
  ];
  for (const e of entities) {
    if (e.syntheticFixture !== true) fail(`synthetic ${e.id} carries no syntheticFixture marker`);
    if (!(idNumber(e.id) > SYNTHETIC_FLOOR && idNumber(e.id) <= Number.MAX_SAFE_INTEGER)) fail(`synthetic ${e.id} is outside the synthetic id range`);
  }
}

// Every required case resolves, captured first, and the stamp records exactly that resolution.
const { pick, unresolved } = resolvePicks(products, synthetic.products);
for (const u of unresolved) fail(`unresolved ${u}`);
for (const name of Object.keys(RULES)) {
  const recorded = stamp.pick?.[name];
  if (!recorded) fail(`pick.${name} missing from the stamp`);
  else if (pick[name] && JSON.stringify(recorded) !== JSON.stringify(pick[name]))
    fail(`pick.${name} stamped ${recorded.handle} (${recorded.variantId}), the rules resolve ${pick[name].handle} (${pick[name].variantId}) — recapture`);
}

// The low-stock pick shows the PDP's badge: the SDK's rule, not the pick's copy of it.
const lowPick = stamp.pick?.lowStock;
const lowProduct = lowPick && [...products, ...synthetic.products].find((p) => p.id === lowPick.productId);
if (lowPick && !(lowProduct && isLowStock(lowProduct.totalInventory, lowProduct.availableForSale, DEFAULT_LOW_STOCK_THRESHOLD)))
  fail(`pick.lowStock ${lowPick.handle} is not low by isLowStock(${lowProduct?.totalInventory}, ${lowProduct?.availableForSale}, ${DEFAULT_LOW_STOCK_THRESHOLD})`);

// Every persona resolves: each won lot's product is in the snapshot and its variant is that product's (ledger DEL-3533 #4).
const everyProduct = new Map([...products, ...synthetic.products].map((p) => [String(idNumber(p.id)), p]));
const personaFiles = existsSync(personasDir) ? readdirSync(personasDir).filter((n) => n.endsWith(".json")).sort() : [];
if (!personaFiles.length) fail(`no personas in ${personasDir}`);
for (const name of personaFiles) {
  const persona = JSON.parse(readFileSync(join(personasDir, name), "utf8"));
  const wins = persona.customer?.metafields?.["auction.winner"];
  for (const [show, lots] of Object.entries(wins ? JSON.parse(wins) : {})) {
    for (const lot of lots) {
      const p = everyProduct.get(String(lot.productId));
      if (!p) fail(`persona ${persona.persona} won product ${lot.productId} (${show}), not in the snapshot`);
      else if (!p.variants.nodes.some((v) => String(idNumber(v.id)) === String(lot.variantId)))
        fail(`persona ${persona.persona} won variant ${lot.variantId} (${show}), not a variant of ${p.handle}`);
    }
  }
}

if (fails.length) {
  for (const f of fails) console.log(`FAIL ${f}`);
  process.exit(1);
}
const fromSynthetic = Object.values(pick).filter((p) => p.source === "synthetic").length;
console.log(`ok hash=${hash.slice(0, 19)}… products=${products.length} synthetic=${synthetic.products.length} picks=${Object.keys(RULES).length} (${fromSynthetic} synthetic) personas=${personaFiles.length}`);
