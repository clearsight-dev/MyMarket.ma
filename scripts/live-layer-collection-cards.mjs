#!/usr/bin/env node
/**
 * One-time move of an app's published collection cards to the dashboard's collection list (2026-10-18):
 * `CollectionsGrid01`, `CollectionsCarousel01` and `SuggestionPills01` take `items` as a
 * `TShopifyCollectionList`, each item `{ type: "collection", id, handle, title, image }`, where they took
 * `{ title, collectionHandle, imageUrl }`. Every list of the old shape in the app's Live Layer (its category, else the base layer "") is
 * rewritten: the handle stays, the card's own words stay as `title`, its own photo as `image` (none: the
 * collection's own image), and the id is read from the store (Storefront API, the app's own token).
 *
 * A dry run by default: it prints what it would change and writes the new config to `--out`. `--yes`
 * publishes it (outward-facing: shoppers on that environment see it within a poll, so it is asked for
 * first), through the same API as scripts/live-layer-publish.mjs, against the version it read.
 *
 *   TILE_API_URL=https://demo.tile.dev TILE_USER_TOKEN=<your login token> \
 *     node scripts/live-layer-collection-cards.mjs --env dev [--out file.json] [--yes]
 *
 * Then `npm run live-layer:snapshot` and commit src/config/liveLayerSnapshot.json.
 */
import fs from "node:fs";

const argument = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
const env = argument("--env");
const out = argument("--out");
const publish = process.argv.includes("--yes");
if (!["dev", "prod"].includes(env ?? "")) {
  console.error("usage: node scripts/live-layer-collection-cards.mjs --env dev|prod [--out file.json] [--yes]");
  process.exit(1);
}

const app = JSON.parse(fs.readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo;
const { appId, liveLayerEndpoint } = app.extra.tile;
const shop = app.extra.shopify;

/** What is published now for this app's category (extra.tile.liveLayerCategory, else the base layer), read as the app reads it. */
async function publishedNow() {
  const manifest = await fetch(`${liveLayerEndpoint}/live-layer/${appId}/${env}/manifest.json?t=${Date.now()}`);
  if (!manifest.ok) return { config: {}, version: undefined };
  const layer = (await manifest.json()).layers?.[String(app.extra.tile.liveLayerCategory ?? "").trim()];
  if (!layer) return { config: {}, version: undefined };
  const blob = await fetch(`${liveLayerEndpoint}/${layer.blobKey}`);
  return { config: (await blob.json()).config ?? {}, version: layer.version };
}

/** The store's collections by handle: id and image. */
async function storeCollections() {
  const byHandle = new Map();
  let after = null;
  do {
    const response = await fetch(`https://${shop.storeDomain}/api/${shop.apiVersion}/graphql.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": shop.storefrontAccessToken },
      body: JSON.stringify({
        query: "query($after: String) { collections(first: 250, after: $after) { nodes { id handle image { url } } pageInfo { hasNextPage endCursor } } }",
        variables: { after },
      }),
    });
    const page = (await response.json()).data.collections;
    for (const node of page.nodes) byHandle.set(node.handle, { id: node.id, image: node.image?.url ?? null });
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return byHandle;
}

/** A list of old collection cards: objects with `collectionHandle`, and nothing of the new shape. */
const isOldCardList = (value) =>
  Array.isArray(value) && value.length > 0 && value.every((item) => item && typeof item === "object" && "collectionHandle" in item && !("handle" in item));

const now = await publishedNow();
const collections = await storeCollections();
const changed = [];
const missing = new Set();

/** The config with every old card list rewritten; `path` names where, for the report. */
function convert(value, path) {
  if (isOldCardList(value)) {
    changed.push(`${path} (${value.length})`);
    return value.map((card) => {
      const handle = String(card.collectionHandle ?? "").trim();
      const found = collections.get(handle);
      if (!found) missing.add(handle);
      return {
        type: "collection",
        id: found?.id ?? "",
        handle,
        title: card.title ?? "",
        image: card.imageUrl || found?.image || null,
      };
    });
  }
  if (Array.isArray(value)) return value.map((item, index) => convert(item, `${path}[${index}]`));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, convert(inner, path ? `${path}.${key}` : key)]));
  }
  return value;
}

const config = convert(now.config, "");
console.log(`${appId} ${env}: ${now.version != null ? `version ${now.version}` : "nothing published"}; ${changed.length} list(s) to move:`);
for (const line of changed) console.log(`  ${line}`);
if (missing.size) console.log(`Not in the store (kept, with no id): ${[...missing].join(", ")}`);
if (out) fs.writeFileSync(out, `${JSON.stringify(config, null, 2)}\n`);
if (!changed.length) process.exit(0);
if (!publish) {
  console.log("Dry run: nothing was published. Add --yes to publish.");
  process.exit(0);
}

const apiUrl = process.env.TILE_API_URL;
const token = process.env.TILE_USER_TOKEN;
if (!apiUrl || !token) {
  console.error("TILE_API_URL and TILE_USER_TOKEN are needed to publish (your own login token, passed in by you).");
  process.exit(1);
}
const response = await fetch(`${apiUrl}/api/apps/${encodeURIComponent(appId)}/live-layer/${env}/publish`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-user-token": token },
  body: JSON.stringify({
    config,
    category: String(app.extra.tile.liveLayerCategory ?? "").trim(),
    ...(now.version != null ? { baseVersion: now.version } : {}),
    note: "Collection cards moved to the dashboard's collection list",
  }),
});
const answer = await response.text();
if (!response.ok) {
  console.error(`Publish refused: ${response.status} ${answer}`);
  process.exit(1);
}
console.log(`Published: ${answer.slice(0, 300)}`);
console.log("Next: npm run live-layer:snapshot, and commit src/config/liveLayerSnapshot.json.");
