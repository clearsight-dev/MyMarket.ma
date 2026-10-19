#!/usr/bin/env node
/**
 * Publishes Live Layer data for this app's base layer (category ""), through tile-backend's publish API
 * (`POST /api/apps/:appId/live-layer/:env/publish`, what the dashboard's Publish calls). It publishes the
 * store's own values, `live-layer/store-content.json` (2026-10-19, ENG-928: every value a PM can set, the
 * theme and the store's words, which the screens and tiles no longer carry), or the screens' defaults of an
 * app that still has them, written by `scripts/live-layer-from-screens.mjs`. `tile live-layer publish`
 * would do it, but the CLI has Live Layer writes turned off.
 *
 * What is already published wins: the file only fills keys that aren't published yet, so a PM's edits are
 * never overwritten. A dry run by default; `--yes` publishes. Publishing is outward-facing (shoppers on
 * that environment see it within a poll), so it is asked for first: dev, checked in the preview, then prod.
 *
 *   TILE_API_URL=https://demo.tile.dev TILE_USER_TOKEN=<your login token> \
 *     node scripts/live-layer-publish.mjs --env dev --file live-layer/store-content.json [--note "…"] [--yes]
 *
 * The token is your own (the dashboard's `tile_session`), passed in by you; this script never reads a
 * credentials file. Prod also needs the `live_layer:publish:prod` scope.
 */
import fs from "node:fs";

const argument = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
const env = argument("--env");
const file = argument("--file");
const note = argument("--note") ?? "The store's own values, moved out of the code into the Live Layer";
const publish = process.argv.includes("--yes");
if (!["dev", "prod"].includes(env ?? "") || !file) {
  console.error("usage: node scripts/live-layer-publish.mjs --env dev|prod --file <config.json> [--note …] [--yes]");
  process.exit(1);
}

const app = JSON.parse(fs.readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo;
const { appId, liveLayerEndpoint } = app.extra.tile;
const incoming = JSON.parse(fs.readFileSync(file, "utf8"));

/** What is published now for the base layer, read from the CDN as the app reads it; {} when nothing is. */
async function publishedNow() {
  const manifest = await fetch(`${liveLayerEndpoint}/live-layer/${appId}/${env}/manifest.json?t=${Date.now()}`);
  if (!manifest.ok) return { config: {}, version: undefined };
  const layer = (await manifest.json()).layers?.[""];
  if (!layer) return { config: {}, version: undefined };
  const blob = await fetch(`${liveLayerEndpoint}/${layer.blobKey}`);
  return { config: (await blob.json()).config ?? {}, version: layer.version };
}

const isObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);

/** `published` with `incoming`'s keys added where `published` has none; published values win. */
function fill(published, incoming) {
  const result = { ...published };
  for (const [key, value] of Object.entries(incoming)) {
    if (!(key in result) || result[key] == null) result[key] = value;
    else if (isObject(result[key]) && isObject(value)) result[key] = fill(result[key], value);
  }
  return result;
}

const now = await publishedNow();
const config = fill(now.config, incoming);
// What it adds, counted per tile instance and prop (screen → tile → prop), as a PM would.
let values = 0;
const instances = new Set();
for (const [screen, tiles] of Object.entries(incoming)) {
  for (const [tile, props] of Object.entries(tiles ?? {})) {
    for (const prop of Object.keys(props ?? {})) {
      if (now.config?.[screen]?.[tile]?.[prop] == null) {
        values += 1;
        instances.add(`${screen}.${tile}`);
      }
    }
  }
}
console.log(
  `${appId} ${env}: ${Object.keys(now.config).length ? `version ${now.version} is published` : "nothing is published"}; ` +
    `this adds ${values} value(s) across ${instances.size} tile instance(s); ${JSON.stringify(config).length} bytes in all.`,
);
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
  body: JSON.stringify({ config, category: "", ...(now.version != null ? { baseVersion: now.version } : {}), note }),
});
const answer = await response.text();
if (!response.ok) {
  console.error(`Publish refused: ${response.status} ${answer}`);
  process.exit(1);
}
console.log(`Published: ${answer.slice(0, 300)}`);
console.log("Next: npm run live-layer:snapshot, and commit src/config/liveLayerSnapshot.json.");
