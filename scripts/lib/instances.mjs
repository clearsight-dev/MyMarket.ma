// The Live Layer instance list: the base's rows (INSTANCES in gen-live-layer-schema.mjs, bound) merged with the
// app's own (live-layer/instances.json, free; ENG-1022), and the merged list checked against the screens.
//
// A row is [llPath, tile, screens, { omit, omitFields }?], the same in both places. In the app's file:
//   - a new llPath is added, after the base rows;
//   - a base llPath replaces that row in place (a fork, or a base tile placed differently);
//   - [llPath, null] drops the base row (a placement the app took off its screen).
import fs from "node:fs";

/** The app's rows from `file`, and what's wrong with them. A missing file is no rows, unless `mustExist`. */
export function readAppInstances(file, { mustExist = false } = {}) {
  if (!fs.existsSync(file)) return { rows: [], problems: mustExist ? [`${file}: no such file`] : [] };
  let rows;
  try {
    rows = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return { rows: [], problems: [`${file}: not JSON (${error.message})`] };
  }
  if (!Array.isArray(rows)) return { rows: [], problems: [`${file}: must be an array of rows`] };
  const problems = [];
  const seen = new Set();
  rows.forEach((row, index) => {
    const at = `${file} row ${index}`;
    if (!Array.isArray(row) || typeof row[0] !== "string") return problems.push(`${at}: must be [llPath, tile, screens, opts?]`);
    const [llPath, tile, screens, opts] = row;
    if (seen.has(llPath)) problems.push(`${at}: ${llPath} is listed twice`);
    seen.add(llPath);
    if (tile === null) {
      if (row.length > 2) problems.push(`${at}: ${llPath} is dropped (null), so it takes nothing after the tile`);
      return;
    }
    if (typeof tile !== "string") problems.push(`${at}: ${llPath}'s tile must be a tile name, or null to drop the base row`);
    if (!Array.isArray(screens) || !screens.length || !screens.every((screen) => typeof screen === "string")) {
      problems.push(`${at}: ${llPath}'s screens must be a list of screen names`);
    }
    if (opts !== undefined && (typeof opts !== "object" || opts === null || Array.isArray(opts))) problems.push(`${at}: ${llPath}'s options must be an object`);
    else if (opts !== undefined) {
      for (const [key, value] of Object.entries(opts)) {
        if (!["omit", "omitFields"].includes(key)) problems.push(`${at}: ${llPath} has an unknown option "${key}" (omit, omitFields)`);
        else if (!Array.isArray(value) || !value.every((name) => typeof name === "string")) problems.push(`${at}: ${llPath}'s ${key} must be a list of names`);
      }
    }
    if (row.length > 4) problems.push(`${at}: ${llPath} has more than [llPath, tile, screens, opts]`);
  });
  return { rows: problems.length ? [] : rows, problems };
}

/** The base rows with the app's applied: replaced in place, dropped, or added after. */
export function mergeInstances(baseRows, appRows) {
  const problems = [];
  const byPath = new Map(appRows.map((row) => [row[0], row]));
  const merged = [];
  for (const row of baseRows) {
    if (!byPath.has(row[0])) merged.push(row);
    else if (byPath.get(row[0])[1] !== null) merged.push(byPath.get(row[0]));
  }
  const basePaths = new Set(baseRows.map(([llPath]) => llPath));
  for (const row of appRows) {
    if (basePaths.has(row[0])) continue;
    if (row[1] === null) problems.push(`${row[0]}: live-layer/instances.json drops it, but the base lists no such instance`);
    else merged.push(row);
  }
  return { rows: merged, problems };
}

/**
 * The list against the screens' placements (`placed`: llPath → { tile, screen }, from tilePlacements):
 * every tile a screen places is listed with that tile, and every listed one placed.
 */
export function placementProblems(placed, rows) {
  const problems = [];
  const listed = new Map(rows.map(([llPath, tile]) => [llPath, tile]));
  for (const [llPath, { tile, screen }] of placed) {
    if (!listed.has(llPath)) problems.push(`${llPath}: ${screen} places ${tile} here, but INSTANCES doesn't list it`);
    else if (listed.get(llPath) !== tile) problems.push(`${llPath}: ${screen} places ${tile}, but INSTANCES lists ${listed.get(llPath)}`);
  }
  for (const [llPath, tile] of listed) if (!placed.has(llPath)) problems.push(`${llPath}: INSTANCES lists ${tile}, but no screen places it`);
  return problems;
}
