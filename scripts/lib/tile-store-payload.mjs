/**
 * What `scripts/tile-store-push.mjs` sends for one tile: tile-backend's `POST /api/admin/tiles` body, the
 * tile's record each in its own column (2026-10-16): its code in `files`, its meta.json in `metaJson`, its
 * wiring.json in `wiring`, and its tests and fixtures in `testFiles`. Name, description, category, tags
 * and dependencies are left out: the backend reads them from `metaJson`, so they can't disagree with it.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./ast.mjs";
import { MODULES } from "./tile-meta.mjs";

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
  };
}
