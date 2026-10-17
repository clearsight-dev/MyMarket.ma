/**
 * What `scripts/tile-store-push.mjs` sends for one tile: tile-backend's `POST /api/admin/tiles` body, the
 * tile's record each in its own column (2026-10-16): its code in `files`, its meta.json in `metaJson`, its
 * wiring.json in `wiring`, and its tests and fixtures in `testFiles`. Name, description, category, tags
 * and dependencies are left out: the backend reads them from `metaJson`, so they can't disagree with it.
 *
 * Which tiles a PM sees in the Store (2026-10-18): only the ones in `store/shown-in-store.json`, the tiles
 * that dress up a page (carousels, product and collection grids, banners, video tiles, menu rows). The
 * rest (a page's own tiles, like the cart's or the product page's) are pushed hidden (`isPublished:
 * false`): the Store doesn't list them. A shown tile has a picture, `store/thumbnails/<Tile>.jpg`, sent as
 * the request's `thumbnail` file; the backend stores it on its CDN and keeps the URL in `thumbnail`.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./ast.mjs";
import { MODULES } from "./tile-meta.mjs";

/** The tiles a PM sees in the Store; every other tile is pushed hidden. */
export const SHOWN_IN_STORE = JSON.parse(fs.readFileSync(path.join(ROOT, "store/shown-in-store.json"), "utf8"));

/** A tile's picture in the Store, or null: `store/thumbnails/<Tile>.jpg`. */
export function thumbnailOf(tile) {
  const file = path.join(ROOT, "store/thumbnails", `${tile}.jpg`);
  return fs.existsSync(file) ? file : null;
}

/** The Store id of a tile: its name in kebab case, `ProductGrid01` → `product-grid01`. */
export const storeIdOf = (tile) =>
  tile
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();

/** A tile's tests and what only they read: `<Tile>.test.tsx` and `fixtures.ts` (docs/ARCHITECTURE.md §12). */
const isTestFile = (relativePath) => /\.test\.tsx?$/.test(relativePath) || path.basename(relativePath) === "fixtures.ts";

/** Every file in a folder, tile-relative, in a stable order. */
function filesIn(dir, prefix = "") {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) =>
      entry.isDirectory() ? filesIn(path.join(dir, entry.name), `${prefix}${entry.name}/`) : [`${prefix}${entry.name}`],
    );
}

export function storePayloadOf(tile) {
  const dir = path.join(ROOT, MODULES, tile);
  const read = (relativePath) => fs.readFileSync(path.join(dir, relativePath), "utf8");
  const files = [];
  const testFiles = [];
  for (const relativePath of filesIn(dir)) {
    if (relativePath === "meta.json" || relativePath === "wiring.json") continue;
    (isTestFile(relativePath) ? testFiles : files).push({ path: relativePath, contents: read(relativePath) });
  }
  return {
    id: storeIdOf(tile),
    source: "store",
    entryPath: "index.tsx",
    files,
    metaJson: JSON.parse(read("meta.json")),
    wiring: JSON.parse(read("wiring.json")),
    testFiles,
    isPublished: SHOWN_IN_STORE.includes(tile),
  };
}
