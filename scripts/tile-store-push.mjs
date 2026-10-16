#!/usr/bin/env node
/**
 * Pushes this app's tiles to the Tile Store, through tile-backend's `POST /api/admin/tiles`, each with its
 * record in its own column: its code, its meta.json, its wiring.json, and its tests and fixtures (step 7 of
 * the drag-and-drop work, 2026-10-16). The dashboard's drag-and-drop places a dropped tile from them, and
 * writes the tests beside it so the receiving app's checks still pass. Payload: scripts/lib/tile-store-payload.mjs.
 *
 * Every tile is checked first (`check:tiles`, `check:wiring`); a failing check pushes nothing. A dry run by
 * default; `--yes` pushes. Pushing is outward-facing (every app's Store shows the tile), so it is asked for
 * first. Only a base app pushes: apps built on it carry the same tiles byte for byte, and a Store id is the
 * tile's plain name (`product-grid01`), so a second app pushing would overwrite the same Store tiles.
 *
 *   TILE_API_URL=https://demo.tile.dev TILE_ADMIN_KEY=<key> node scripts/tile-store-push.mjs [Tile …] [--yes]
 *
 * No tile names = every tile. The admin key is passed in by you; this script never reads a credentials file.
 */
import { execFileSync } from "node:child_process";
import { ROOT } from "./lib/ast.mjs";
import { tileNames } from "./lib/tile-meta.mjs";
import { storePayloadOf } from "./lib/tile-store-payload.mjs";

const push = process.argv.includes("--yes");
const named = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const all = tileNames();
const unknown = named.filter((tile) => !all.includes(tile));
if (unknown.length) {
  console.error(`tile-store-push: no such tile(s): ${unknown.join(", ")}`);
  process.exit(1);
}
const tiles = named.length ? named : all;

for (const check of ["check:tiles", "check:wiring"]) {
  try {
    execFileSync("npm", ["run", "--silent", check], { cwd: ROOT, stdio: "inherit" });
  } catch {
    console.error(`tile-store-push: ${check} failed; nothing was pushed.`);
    process.exit(1);
  }
}

const payloads = tiles.map(storePayloadOf);
for (const payload of payloads) {
  const bytes = JSON.stringify(payload).length;
  console.log(
    `${payload.metaJson.name} → ${payload.id}: ${payload.files.length} code file(s), ${payload.testFiles.length} test file(s), ${bytes} bytes`,
  );
}
if (!push) {
  console.log(`Dry run: ${payloads.length} tile(s), nothing was pushed. Add --yes to push.`);
  process.exit(0);
}

const { TILE_API_URL: apiUrl, TILE_ADMIN_KEY: adminKey } = process.env;
if (!apiUrl || !adminKey) {
  console.error("tile-store-push: set TILE_API_URL and TILE_ADMIN_KEY to push.");
  process.exit(1);
}
let failed = 0;
for (const payload of payloads) {
  const response = await fetch(`${apiUrl}/api/admin/tiles`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-tile-admin-key": adminKey },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  // A backend without the record columns answers 400: it reads no name or category from metaJson.
  if (!response.ok) {
    failed += 1;
    console.error(`${payload.id}: ${response.status} ${body.error ?? response.statusText}`);
  } else {
    console.log(`${payload.id}: pushed`);
  }
}
if (failed) {
  console.error(`tile-store-push: ${failed} of ${payloads.length} tile(s) failed.`);
  process.exit(1);
}
console.log(`tile-store-push: ${payloads.length} tile(s) pushed.`);
