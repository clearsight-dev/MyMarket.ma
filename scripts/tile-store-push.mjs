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
 * Only the tiles in `store/shown-in-store.json` are listed in the Store, each with its picture
 * (`store/thumbnails/<Tile>.jpg`); every other tile is pushed hidden (scripts/lib/tile-store-payload.mjs).
 * A shown tile without a picture, or a name in the list that isn't a tile, pushes nothing.
 *
 *   TILE_API_URL=https://demo.tile.dev TILE_ADMIN_KEY=<key> node scripts/tile-store-push.mjs [Tile …] [--yes]
 *
 * No tile names = every tile. The admin key is passed in by you; this script never reads a credentials file.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./lib/ast.mjs";
import { tileNames } from "./lib/tile-meta.mjs";
import { SHOWN_IN_STORE, storePayloadOf, thumbnailOf } from "./lib/tile-store-payload.mjs";

const push = process.argv.includes("--yes");
const named = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const all = tileNames();
const unknown = named.filter((tile) => !all.includes(tile));
if (unknown.length) {
  console.error(`tile-store-push: no such tile(s): ${unknown.join(", ")}`);
  process.exit(1);
}
const tiles = named.length ? named : all;

const notTiles = SHOWN_IN_STORE.filter((tile) => !all.includes(tile));
const withoutPicture = SHOWN_IN_STORE.filter((tile) => all.includes(tile) && !thumbnailOf(tile));
if (notTiles.length || withoutPicture.length) {
  if (notTiles.length) console.error(`tile-store-push: store/shown-in-store.json names no such tile(s): ${notTiles.join(", ")}`);
  if (withoutPicture.length)
    console.error(`tile-store-push: shown in the Store without a picture in store/thumbnails/: ${withoutPicture.join(", ")}`);
  process.exit(1);
}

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
  const picture = thumbnailOf(payload.metaJson.name);
  const shown = payload.isPublished
    ? `shown, picture ${Math.round(fs.statSync(picture).size / 1024)} KB`
    : "hidden";
  console.log(
    `${payload.metaJson.name} → ${payload.id}: ${shown}, ${payload.files.length} code file(s), ${payload.testFiles.length} test file(s), ${bytes} bytes`,
  );
}
const shownCount = payloads.filter((payload) => payload.isPublished).length;
if (!push) {
  console.log(
    `Dry run: ${payloads.length} tile(s), ${shownCount} shown and ${payloads.length - shownCount} hidden; nothing was pushed. Add --yes to push.`,
  );
  process.exit(0);
}

const { TILE_API_URL: apiUrl, TILE_ADMIN_KEY: adminKey } = process.env;
if (!apiUrl || !adminKey) {
  console.error("tile-store-push: set TILE_API_URL and TILE_ADMIN_KEY to push.");
  process.exit(1);
}
let failed = 0;
for (const payload of payloads) {
  // multipart/form-data: the tile in `data`, its picture in `thumbnail`. A tile sent without a picture gets
  // the backend's default one.
  const form = new FormData();
  form.append("data", JSON.stringify(payload));
  const picture = thumbnailOf(payload.metaJson.name);
  if (picture)
    form.append("thumbnail", new Blob([fs.readFileSync(picture)], { type: "image/jpeg" }), `${payload.id}${path.extname(picture)}`);
  const response = await fetch(`${apiUrl}/api/admin/tiles`, {
    method: "POST",
    headers: { "x-tile-admin-key": adminKey },
    body: form,
  });
  const body = await response.json().catch(() => ({}));
  // A backend without the record columns answers 400: it reads no name or category from metaJson.
  if (!response.ok) {
    failed += 1;
    console.error(`${payload.id}: ${response.status} ${body.error ?? response.statusText}`);
  } else {
    console.log(`${payload.id}: pushed, ${payload.isPublished ? `shown, picture ${body.tile?.thumbnail}` : "hidden"}`);
  }
}
if (failed) {
  console.error(`tile-store-push: ${failed} of ${payloads.length} tile(s) failed.`);
  process.exit(1);
}
console.log(`tile-store-push: ${payloads.length} tile(s) pushed, ${shownCount} shown and ${payloads.length - shownCount} hidden.`);
