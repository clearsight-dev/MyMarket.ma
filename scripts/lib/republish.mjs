/**
 * Bringing a store's published Live Layer to its own values (scripts/live-layer-republish.mjs, 2026-10-22).
 *
 * scripts/live-layer-publish.mjs only fills keys nothing is published under, so a PM's edits are never
 * overwritten; it can't change or remove a published value. A decided change to what is published (the
 * six colours, ENG-940's looks) needs both, for the keys the change names and no others. The plan for one
 * environment, in this order:
 *  1. the six colours (`toSixColours`, scripts/lib/six-colours.mjs): every published value naming a dropped
 *     colour becomes the colour it had in the store's own published theme (else the base's), `colors.text`
 *     becomes `colors.onBackground`, and the theme keeps only the six (its `text` moved to `onBackground`);
 *  2. every key the changes file lists under `remove` is taken out, with what was under it;
 *  3. every key it lists under `set` takes the store's file's value (`live-layer/store-content.json`), over
 *     whatever is published;
 *  4. every key of the file that nothing is published under is filled in (as live-layer-publish.mjs does).
 * Every other published value stays as it is. The plan is the difference, key by key: added, changed or
 * removed, each with why.
 *
 * The changes file (`live-layer/republish-2026-10-22.json`):
 *   { "about": "…", "set": { "<key>": "<why>" }, "remove": { "<key>": "<why>" } }
 * A key is the dotted path a tile reads (`account.tile8.dividerColor`); a key over an object
 * (`variantSelector.tile4.labelTypography`) takes in everything under it.
 */
import fs from "node:fs";
import { toSixColours } from "./six-colours.mjs";

export const isObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);

/** The value at a dotted key, or undefined. */
export function valueAt(config, key) {
  let node = config;
  for (const part of key.split(".")) {
    if (!isObject(node) || !(part in node)) return undefined;
    node = node[part];
  }
  return node;
}

/** Sets the value at a dotted key, making the objects on the way. */
export function setAt(config, key, value) {
  const parts = key.split(".");
  let node = config;
  for (const part of parts.slice(0, -1)) {
    if (!isObject(node[part])) node[part] = {};
    node = node[part];
  }
  node[parts.at(-1)] = structuredClone(value);
}

/**
 * Takes out the value at a dotted key, and everything under it; an object left empty by it goes too
 * (`itemsYouWon.tile1` once its last key is out). Whether there was one.
 */
export function removeAt(config, key) {
  const parts = key.split(".");
  const path = [config];
  for (const part of parts.slice(0, -1)) {
    const next = path.at(-1)[part];
    if (!isObject(next)) return false;
    path.push(next);
  }
  if (!(parts.at(-1) in path.at(-1))) return false;
  delete path.at(-1)[parts.at(-1)];
  for (let depth = path.length - 1; depth > 0 && Object.keys(path[depth]).length === 0; depth -= 1) delete path[depth - 1][parts[depth - 1]];
  return true;
}

/** `published` with `incoming`'s keys added where `published` has none; published values win (live-layer-publish.mjs). */
export function fill(published, incoming) {
  const result = { ...published };
  for (const [key, value] of Object.entries(incoming ?? {})) {
    if (!(key in result) || result[key] == null) result[key] = structuredClone(value);
    else if (isObject(result[key]) && isObject(value)) result[key] = fill(result[key], value);
  }
  return result;
}

/**
 * Every value in a config by its dotted key: an object is a branch, anything else (words, a number, a
 * list) a value. `{ a: { b: 1, c: [2] } }` → `a.b` 1, `a.c` [2]. An empty object holds no value, so it
 * isn't one (a tile's `titleTypography: {}` sets nothing).
 */
export function valuesOf(config, at = []) {
  const values = new Map();
  for (const [key, value] of Object.entries(config ?? {})) {
    const here = [...at, key];
    if (isObject(value)) for (const [inner, innerValue] of valuesOf(value, here)) values.set(inner, innerValue);
    else values.set(here.join("."), value);
  }
  return values;
}

const same = (one, other) => JSON.stringify(one) === JSON.stringify(other);
/** Whether `key` is `listed` or under it. */
const isUnder = (key, listed) => key === listed || key.startsWith(`${listed}.`);

/** What is wrong with a changes file, against the store's file: each problem in words. */
export function changesProblems(changes, file) {
  const problems = [];
  if (!isObject(changes)) return ["the changes file is an object: { about, set: { key: why }, remove: { key: why } }"];
  for (const part of Object.keys(changes)) if (!["about", "set", "remove"].includes(part)) problems.push(`"${part}": a changes file has only about, set and remove`);
  for (const part of ["set", "remove"]) {
    if (changes[part] != null && !isObject(changes[part])) problems.push(`"${part}" is an object, key → why`);
  }
  const set = isObject(changes.set) ? changes.set : {};
  const remove = isObject(changes.remove) ? changes.remove : {};
  for (const [key, why] of [...Object.entries(set), ...Object.entries(remove)]) {
    if (!/^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$/.test(key)) problems.push(`"${key}": a key is a dotted path, screen.tile.prop`);
    if (typeof why !== "string" || !why.trim()) problems.push(`"${key}": say why, in words`);
  }
  for (const key of Object.keys(set)) {
    if (valueAt(file, key) === undefined) problems.push(`set "${key}": the store's file has no value for it`);
    const removed = Object.keys(remove).find((listed) => isUnder(key, listed) || isUnder(listed, key));
    if (removed) problems.push(`set "${key}" and remove "${removed}": one or the other`);
  }
  for (const key of Object.keys(remove)) {
    // The fill (step 4) would put it straight back.
    if (valueAt(file, key) !== undefined) problems.push(`remove "${key}": the store's file still has it, so it would be filled in again`);
  }
  return problems;
}

/**
 * One environment's plan: `published` (what it has now, `{}` for nothing), the store's `file` and the
 * `changes` (`{ set, remove }`). Returns `{ config, entries }`: the config to publish, and each value that
 * differs from what is published, `{ key, change: "added" | "changed" | "removed", from, to, why }`, in
 * the config's order. Throws on a changes file with problems (changesProblems).
 */
export function republishPlan(published, file = {}, changes = {}) {
  const problems = changesProblems(changes, file);
  if (problems.length) throw new Error(`the changes file has problems:\n  ${problems.join("\n  ")}`);
  const set = changes.set ?? {};
  const remove = changes.remove ?? {};
  const before = published ?? {};

  // 1. The six colours.
  const sixColours = toSixColours(before);
  let config = sixColours.config;
  // 2. Taken out.
  for (const key of Object.keys(remove)) removeAt(config, key);
  // 3. The file's value, over what is published.
  for (const key of Object.keys(set)) setAt(config, key, valueAt(file, key));
  // 4. The file's keys nothing is published under.
  config = fill(config, file);

  const whyFor = ({ key, change, from }) => {
    const removed = Object.keys(remove).find((listed) => isUnder(key, listed));
    if (removed) return remove[removed];
    const setHere = Object.keys(set).find((listed) => isUnder(key, listed));
    if (setHere) return set[setHere];
    // A six-colours change at this key, or inside the list it is (`items.0.color` in `items`).
    const colour = sixColours.changes.find((one) => isUnder(one.id, key));
    if (colour) {
      if (key === "app.theme.colors.text" || key === "app.theme.colors.onBackground") return "six colours: the theme's text is its onBackground now";
      if (key.startsWith("app.theme.colors.") || key.startsWith("brand.colors.")) return "six colours: the theme keeps only the six";
      // `colors.text` (and the icon inks) became one of the six; every other old name its colour, written out.
      const oldName = colour.from.trim();
      return colour.to.startsWith("colors.") ? `six colours: ${oldName} is ${colour.to} now` : `six colours: ${oldName} written out, the store's own colour for it`;
    }
    if (change === "added" || from == null) return "the store's file: nothing is published here yet";
    return "";
  };

  const was = valuesOf(before);
  const now = valuesOf(config);
  const entries = [];
  for (const [key, to] of now) {
    if (!was.has(key)) entries.push({ key, change: "added", from: undefined, to });
    else if (!same(was.get(key), to)) entries.push({ key, change: "changed", from: was.get(key), to });
  }
  for (const [key, from] of was) if (!now.has(key)) entries.push({ key, change: "removed", from, to: undefined });
  for (const entry of entries) entry.why = whyFor(entry);
  return { config, entries };
}

/** How many of each change a plan holds. */
export function countsOf(entries) {
  const counts = { added: 0, changed: 0, removed: 0 };
  for (const { change } of entries) counts[change] += 1;
  return counts;
}

const shown = (value) => (value === undefined ? "(none)" : JSON.stringify(value));
const KINDS = [
  ["changed", "Changed"],
  ["removed", "Removed"],
  ["added", "Added"],
];

/** The plan as lines to read in a terminal: changed, then removed, then added, each key with why. */
export function planLines(entries) {
  const lines = [];
  for (const [change, heading] of KINDS) {
    const these = entries.filter((entry) => entry.change === change);
    if (!these.length) continue;
    lines.push(`${heading} (${these.length}):`);
    for (const { key, from, to, why } of these) {
      const what = change === "added" ? shown(to) : change === "removed" ? `${shown(from)} → (removed)` : `${shown(from)} → ${shown(to)}`;
      lines.push(`  ${key}: ${what}${why ? `   [${why}]` : ""}`);
    }
  }
  return lines;
}

/** A Markdown cell: the value as JSON, its pipes escaped, long lists cut short. */
const cell = (value) => {
  if (value === undefined) return "";
  const json = JSON.stringify(value);
  const short = json.length > 90 ? `${json.slice(0, 87)}…` : json;
  return `\`${short.replace(/\|/g, "\\|")}\``;
};

/** The plan as Markdown tables: changed, then removed, then added (docs/amore-republish-plan.md). */
export function planMarkdown(entries) {
  const lines = [];
  for (const [change, heading] of KINDS) {
    const these = entries.filter((entry) => entry.change === change);
    if (!these.length) continue;
    lines.push(`#### ${heading} (${these.length})`, "", "| Key | Now | After | Why |", "|---|---|---|---|");
    for (const { key, from, to, why } of these) lines.push(`| \`${key}\` | ${cell(from)} | ${cell(to)} | ${why.replace(/\|/g, "\\|")} |`);
    lines.push("");
  }
  return lines;
}

const USAGE =
  "usage: node scripts/live-layer-republish.mjs --env dev|prod [--file live-layer/store-content.json] [--changes <changes.json>] [--out <config.json>] [--markdown] [--from-snapshot | --yes]";

/**
 * The command's arguments, or `{ problem }`. `--env` is always given: there is no default environment, so
 * prod is published only by a command that says `--env prod` and `--yes` itself. `--yes` never goes with
 * `--from-snapshot` (the bundled copy can be older than what is published). Anything else is refused, so a
 * mistyped flag never runs as something else.
 */
export function argumentsOf(argv) {
  const takesValue = new Set(["--env", "--file", "--changes", "--out"]);
  const flags = new Set(["--yes", "--from-snapshot", "--markdown"]);
  const given = {};
  for (let index = 0; index < argv.length; index += 1) {
    const name = argv[index];
    if (takesValue.has(name)) {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith("--")) return { problem: `${name} needs a value\n${USAGE}` };
      if (name in given) return { problem: `${name} given twice\n${USAGE}` };
      given[name] = value;
      index += 1;
    } else if (flags.has(name)) given[name] = true;
    else return { problem: `"${name}" isn't an argument of this command\n${USAGE}` };
  }
  const env = given["--env"];
  if (env !== "dev" && env !== "prod") return { problem: `--env dev or --env prod: say which environment\n${USAGE}` };
  if (given["--yes"] && given["--from-snapshot"]) return { problem: `--yes reads what is published now, never the bundled copy: leave out --from-snapshot\n${USAGE}` };
  if (given["--changes"] && !given["--file"]) return { problem: `--changes sets values from the store's file: give --file too\n${USAGE}` };
  return {
    env,
    file: given["--file"],
    changes: given["--changes"],
    out: given["--out"],
    markdown: given["--markdown"] === true,
    fromSnapshot: given["--from-snapshot"] === true,
    publish: given["--yes"] === true,
  };
}

/**
 * The Live Layer category a store's app reads first and publishes to (`extra.tile.liveLayerCategory`,
 * 2026-10-26): empty for the base layer every app on the Tile app shares.
 */
export function liveLayerCategoryOf(app) {
  return String(app?.extra?.tile?.liveLayerCategory ?? "").trim();
}

/** What is published now for `category` (the base layer "" by default), read from the CDN as the app reads it. */
export async function readPublished({ endpoint, appId, env, category = "" }) {
  const manifest = await fetch(`${endpoint}/live-layer/${appId}/${env}/manifest.json?t=${Date.now()}`);
  if (manifest.status === 403 || manifest.status === 404) return { config: {}, version: undefined };
  if (!manifest.ok) throw new Error(`${manifest.status} reading ${env}'s manifest`);
  const layer = (await manifest.json()).layers?.[category];
  if (!layer) return { config: {}, version: undefined };
  const blob = await fetch(`${endpoint}/${layer.blobKey}`);
  if (!blob.ok) throw new Error(`${blob.status} reading ${layer.blobKey}`);
  return { config: (await blob.json()).config ?? {}, version: layer.version, file: layer.blobKey };
}

/** The same, from the bundled copy (src/config/liveLayerSnapshot.json), for a dry run without the network. */
export function readBundled(snapshotFile, env, category = "") {
  const snapshot = JSON.parse(fs.readFileSync(snapshotFile, "utf8"))[env];
  const layer = snapshot?.manifest?.layers?.[category];
  return { config: layer ? snapshot.files?.[layer.blobKey] ?? {} : {}, version: layer?.version, file: layer?.blobKey };
}

/**
 * Publishes a whole config for `category` (the base layer "" by default) through tile-backend (`POST /api/apps/:appId/live-layer/:env/publish`,
 * what the dashboard's Publish calls), against the version it was planned from (`baseVersion`), so a publish
 * made meanwhile is refused rather than overwritten. Returns the answer's text; throws when refused.
 */
export async function publishConfig({ apiUrl, token, appId, env, config, version, note, category = "" }) {
  const response = await fetch(`${apiUrl}/api/apps/${encodeURIComponent(appId)}/live-layer/${env}/publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-user-token": token },
    body: JSON.stringify({ config, category, ...(version != null ? { baseVersion: version } : {}), note }),
  });
  const answer = await response.text();
  if (!response.ok) throw new Error(`publish refused: ${response.status} ${answer}`);
  return answer;
}
