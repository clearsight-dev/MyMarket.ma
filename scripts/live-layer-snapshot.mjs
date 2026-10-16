#!/usr/bin/env node
/**
 * Bundles a copy of the app's published Live Layer into the build (decided 2026-10-16, Head of
 * Engineering, "B"): src/config/liveLayerSnapshot.json, one copy per environment (`prod`, `dev`), each the
 * manifest and every layer's file. LiveLayerProvider shows it on a launch's first render, so a first
 * launch, or one offline, has the app's own values (its copy, lists and look) rather than the tiles'
 * neutral defaults; the phone's cache and the network replace it as before (docs/ARCHITECTURE.md §7.1).
 *
 * Run it before every store build and every over-the-air update, and commit the file:
 *
 *   npm run live-layer:snapshot           fetches and writes the copy
 *   npm run live-layer:snapshot -- --check exits 1 when the copy differs from what is published
 *
 * Nothing published for an environment (the storage answers 403/404 for a missing manifest) is `null`.
 */
import fs from "node:fs";

const app = JSON.parse(fs.readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo;
const { appId } = app.extra.tile;
// LIVE_LAYER_ENDPOINT points it at another copy of the storage (a test server, another region).
const endpoint = process.env.LIVE_LAYER_ENDPOINT ?? app.extra.tile.liveLayerEndpoint;
const ENVS = ["prod", "dev"];
const OUT = new URL("../src/config/liveLayerSnapshot.json", import.meta.url);
const TIMEOUT_MS = 20_000;

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (response.status === 403 || response.status === 404) return null;
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.json();
}

/** One environment's published Live Layer: its manifest and each layer's values; null when unpublished. */
async function snapshotOf(env) {
  const manifest = await getJson(`${endpoint}/live-layer/${appId}/${env}/manifest.json?t=${Date.now()}`);
  if (!manifest?.layers) return null;
  const files = {};
  for (const layer of Object.values(manifest.layers)) {
    const file = await getJson(`${endpoint}/${layer.blobKey}`);
    if (!file) throw new Error(`the manifest lists ${layer.blobKey}, which isn't there`);
    files[layer.blobKey] = file.config ?? {};
  }
  return { fetchedAt: new Date().toISOString(), manifest, files };
}

const snapshots = {};
for (const env of ENVS) snapshots[env] = await snapshotOf(env);

/** The copy without the moments it was fetched, so two fetches of the same publish compare equal. */
const comparable = (all) => JSON.stringify(Object.fromEntries(Object.entries(all).map(([env, copy]) => [env, copy && { ...copy, fetchedAt: undefined }])));

const describe = (all) =>
  ENVS.map((env) => (all[env] ? `${env}: ${Object.keys(all[env].files).length} file(s), published ${all[env].manifest.generatedAt}` : `${env}: nothing published`)).join("; ");

if (process.argv.includes("--check")) {
  const bundled = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
  if (comparable(bundled) !== comparable(snapshots)) {
    console.error(`src/config/liveLayerSnapshot.json is not what is published (${describe(snapshots)}): run npm run live-layer:snapshot`);
    process.exit(1);
  }
  console.log(`src/config/liveLayerSnapshot.json is what is published (${describe(snapshots)})`);
} else {
  fs.writeFileSync(OUT, JSON.stringify(snapshots, null, 2) + "\n");
  console.log(`wrote src/config/liveLayerSnapshot.json (${describe(snapshots)})`);
}
