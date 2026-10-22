#!/usr/bin/env node
/**
 * One-time rewrite of an app's published Live Layer to the six theme colours (2026-10-22, docs/ARCHITECTURE.md
 * §7.3.1). A build of six colours draws a published `"colors.muted"` as no colour (the tile's own default)
 * and ignores a theme colour of another name, so before such a build ships, every published value naming a
 * dropped colour is rewritten to the colour that name had in the store's own theme (else the base's), and
 * `colors.text` to `colors.onBackground`; the theme keeps only the six, its `text` moved to `onBackground`
 * (scripts/lib/six-colours.mjs, `toSixColours`).
 *
 * It rewrites what is published, not live-layer/store-content.json: scripts/live-layer-publish.mjs keeps
 * every published value, so it can't replace these, and a store's published values can hold ones the file
 * doesn't (Amore's `home.tile5.borderColor`, 2026-10-22).
 *
 * A dry run by default: it prints each change and writes the new config to `--out`. `--yes` publishes it
 * (outward-facing: shoppers on that environment see it within a poll, so it is asked for first), through the
 * same API as scripts/live-layer-publish.mjs, against the version it read. `--from-snapshot` reads the
 * bundled copy (src/config/liveLayerSnapshot.json) instead of the CDN, for a dry run without the network.
 *
 *   TILE_API_URL=https://demo.tile.dev TILE_USER_TOKEN=<your login token> \
 *     node scripts/live-layer-six-colours.mjs --env dev [--out file.json] [--yes]
 *
 * Then `npm run live-layer:snapshot` and commit src/config/liveLayerSnapshot.json.
 */
import fs from "node:fs";
import { toSixColours } from "./lib/six-colours.mjs";

const argument = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
const env = argument("--env");
const out = argument("--out");
const publish = process.argv.includes("--yes");
const fromSnapshot = process.argv.includes("--from-snapshot");
if (!["dev", "prod"].includes(env ?? "") || (publish && fromSnapshot)) {
  console.error("usage: node scripts/live-layer-six-colours.mjs --env dev|prod [--out file.json] [--from-snapshot | --yes]");
  process.exit(1);
}

const app = JSON.parse(fs.readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo;
const { appId, liveLayerEndpoint } = app.extra.tile;

/** What is published now for the base layer, read from the CDN as the app reads it, or from the bundled copy. */
async function publishedNow() {
  if (fromSnapshot) {
    const snapshot = JSON.parse(fs.readFileSync(new URL("../src/config/liveLayerSnapshot.json", import.meta.url), "utf8"))[env];
    const layer = snapshot?.manifest?.layers?.[""];
    return { config: layer ? snapshot.files?.[layer.blobKey] ?? {} : {}, version: layer?.version };
  }
  const manifest = await fetch(`${liveLayerEndpoint}/live-layer/${appId}/${env}/manifest.json?t=${Date.now()}`);
  if (!manifest.ok) return { config: {}, version: undefined };
  const layer = (await manifest.json()).layers?.[""];
  if (!layer) return { config: {}, version: undefined };
  const blob = await fetch(`${liveLayerEndpoint}/${layer.blobKey}`);
  return { config: (await blob.json()).config ?? {}, version: layer.version };
}

const now = await publishedNow();
const { config, changes } = toSixColours(now.config);
console.log(`${appId} ${env}${fromSnapshot ? " (the bundled copy)" : ""}: ${now.version != null ? `version ${now.version}` : "nothing published"}; ${changes.length} change(s):`);
for (const { id, from, to } of changes) console.log(`  ${id}: ${JSON.stringify(from)} → ${to === null ? "(dropped)" : JSON.stringify(to)}`);
if (out) fs.writeFileSync(out, `${JSON.stringify(config, null, 2)}\n`);
if (!changes.length) process.exit(0);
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
    category: "",
    ...(now.version != null ? { baseVersion: now.version } : {}),
    note: "The six theme colours: dropped colour names written out",
  }),
});
const answer = await response.text();
if (!response.ok) {
  console.error(`Publish refused: ${response.status} ${answer}`);
  process.exit(1);
}
console.log(`Published: ${answer.slice(0, 300)}`);
console.log("Next: npm run live-layer:snapshot, and commit src/config/liveLayerSnapshot.json.");
