#!/usr/bin/env node
/**
 * Before a store build or an update ships: does the store's Live Layer carry its own values? (ENG-928,
 * 2026-10-19.) The base's code carries no store's values (docs/ARCHITECTURE.md §7.4), so a build or update
 * whose published Live Layer lacks them shows the neutral base: no logo, the base's ink, no collections.
 *
 * It reads the bundled copy, src/config/liveLayerSnapshot.json (what the build or update carries: run
 * `npm run live-layer:snapshot` first; `npm run ota:deploy` does), for the production environment unless
 * `--env dev`, and warns about:
 * - nothing published at all;
 * - no logo (`brand.logo`) or no primary colour (`brand.colors.primary`), the Theme panel's;
 * - each catalogue field a screen's tile has with nothing picked (a grid's collection, a list of
 *   collections), from live-layer.schema.json;
 * and lists the tile instances with nothing published, which show their tiles' own neutral defaults.
 *
 * It only warns: it never fails a build or an update (decided by the Head of Engineering, 2026-10-19).
 *
 *   npm run live-layer:launch-check [-- --env dev]
 *   npm run live-layer:launch-check -- --file live-layer/store-content.json   a config file instead, before
 *     it is published (the store's file, or what scripts/live-layer-republish.mjs --out would publish)
 */
import fs from "node:fs";
import { launchWarnings } from "./lib/launch-check.mjs";

const argument = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
const env = argument("--env") ?? "prod";
const configFile = argument("--file");
if (!["prod", "dev"].includes(env) || (process.argv.includes("--file") && !configFile)) {
  console.error("usage: node scripts/live-layer-launch-check.mjs [--env prod|dev | --file <config.json>]");
  process.exit(0);
}

const read = (file) => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), "utf8"));
const schema = read("../live-layer.schema.json");
const snapshot = configFile ? null : read("../src/config/liveLayerSnapshot.json")[env];
// The app's own category (extra.tile.liveLayerCategory) when published there, else the base layer: the file
// this app reads.
const app = read("../app.json").expo;
const category = String(app.extra?.tile?.liveLayerCategory ?? "").trim();
const layers = snapshot?.manifest?.layers ?? {};
const blobKey = (layers[category] ?? layers[""])?.blobKey;
const config = configFile ? JSON.parse(fs.readFileSync(configFile, "utf8")) : blobKey ? snapshot.files?.[blobKey] ?? null : null;

const { warnings, unpublishedInstances } = launchWarnings(schema, config);
const where = configFile
  ? `Live Layer in ${configFile} (not the published one)`
  : `${env} Live Layer (src/config/liveLayerSnapshot.json${snapshot ? `, published ${snapshot.manifest.generatedAt}` : ""})`;
if (warnings.length === 0) {
  console.log(`live-layer:launch-check: the ${where} has the store's logo, primary colour and catalogue.`);
} else {
  console.warn(`live-layer:launch-check: WARNING, the ${where} lacks the store's own values; a build or update now shows the neutral base there:`);
  for (const warning of warnings) console.warn(`  - ${warning}`);
  console.warn("  Publish them (docs/00-platform-context.md, \"Before every build and update\"), then npm run live-layer:snapshot.");
}
if (config && unpublishedInstances.length) {
  console.log(`  ${unpublishedInstances.length} tile instance(s) with nothing published show their tiles' own defaults: ${unpublishedInstances.join(", ")}`);
}
