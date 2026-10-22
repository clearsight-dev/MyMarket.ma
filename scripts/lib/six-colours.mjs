/**
 * The six theme colours (docs/ARCHITECTURE.md §6.2 rule 19, §7.3.1; decided 2026-10-22, Head of
 * Engineering): a colour value names one of `primary`, `accent`, `background`, `onPrimary`, `onAccent`,
 * `onBackground` (`"colors.primary"`), or is written out (`"#E2E2E2"`). Any other `colors.<name>` is no
 * colour: the old names (`colors.muted`, `colors.border`, …) were dropped with no fallback.
 *
 * Checked by scripts/check-tiles.mjs everywhere a colour is written: every file of every tile (its code,
 * fixtures, tests, `meta.json` and `wiring.json`), the rest of `src/` (screens, navigation, core, tests)
 * and `App.tsx`, and the store's own published values (`live-layer/store-content.json`). Not checked: the
 * theme itself (src/core/providers/ThemeProvider, which names the old ones to drop them) and the bundled
 * snapshot (src/config/liveLayerSnapshot.json, a copy of what is published: the launch check warns there).
 *
 * While the tiles are converted (docs/six-colours-recipe.md), a tile listed in
 * scripts/lib/old-colour-names-allowed.json may still name old colours, exactly as many times as its count
 * says: more fails (convert them, don't add), and fewer fails too, until its count is lowered or it is taken
 * off the list, so the list only shrinks. Once the list is empty, src/core/providers/ThemeProvider/
 * oldColourNames.ts, which keeps those tiles drawing as before, must go too.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./ast.mjs";

export const COLOUR_NAMES = ["primary", "accent", "background", "onPrimary", "onAccent", "onBackground"];
/**
 * What each dropped name becomes: `text` its new name, every other the colour it had in the base (the
 * table in docs/six-colours-recipe.md). A tile's default and a store's published value use these, the
 * store's own theme's colour first where it published one (`toSixColours`).
 */
export const OLD_COLOUR_NAMES = {
  text: "colors.onBackground",
  secondary: "#111111",
  surface: "#F1F1F1",
  elevated: "#FFFFFF",
  border: "#E2E2E2",
  muted: "#707070",
  success: "#111111",
  warning: "#111111",
  destructive: "#B3261E",
  info: "#111111",
  brandSoft: "#E2E2E2",
  icon: "colors.onBackground",
  control: "#D4D4D4",
  hairline: "#ECECEC",
  emptyIcon: "colors.onBackground",
  dotInactive: "#B8B8B8",
  logout: "#585858",
  scrim: "rgba(17,17,17,0.45)",
  backdrop: "rgba(0,0,0,0.2)",
  backdropStrong: "rgba(17,17,17,0.4)",
  overlay: "#111111",
  videoIcon: "colors.onBackground",
};
export const ALLOWANCE_FILE = "scripts/lib/old-colour-names-allowed.json";
export const OLD_COLOUR_NAMES_FILE = "src/core/providers/ThemeProvider/oldColourNames.ts";
const MODULES = "src/components/modules";
/** Where the old names may stay: the theme, which drops them, and the bundled copy of what is published. */
const NOT_CHECKED = ["src/core/providers/ThemeProvider/", "src/config/liveLayerSnapshot.json"];
const STORE_CONTENT = "live-layer/store-content.json";

const SIX = new Set(COLOUR_NAMES);
/** `colors.<name>` quoted in code: `"colors.muted"`, `'colors.muted'`, `` `colors.muted` ``. */
const QUOTED_NAME = /(["'`])colors\.([A-Za-z0-9_]+)\1/g;
/** `colors.<name>` anywhere in a JSON string (a value, or words in a `help`). */
const NAME_IN_WORDS = /\bcolors\.([A-Za-z0-9_]+)\b/g;

const lineAt = (text, index) => text.slice(0, index).split("\n").length;

/**
 * Every colour named outside the six in a file's text, as `{ line, name }`: in code (`.ts`, `.tsx`,
 * `.js`, `.mjs`), a quoted `colors.<name>`; in JSON, `colors.<name>` anywhere in a string.
 */
export function oldColourNamesIn(text, fileName) {
  const found = [];
  if (fileName.endsWith(".json")) {
    // Each JSON string, with its place in the file for the line number.
    for (const match of text.matchAll(/"(?:[^"\\]|\\.)*"/g)) {
      for (const inner of match[0].matchAll(NAME_IN_WORDS)) {
        if (!SIX.has(inner[1])) found.push({ line: lineAt(text, match.index + inner.index), name: inner[1] });
      }
    }
    return found;
  }
  for (const match of text.matchAll(QUOTED_NAME)) {
    if (!SIX.has(match[2])) found.push({ line: lineAt(text, match.index), name: match[2] });
  }
  return found;
}

const CHECKED_FILE = /\.(tsx?|jsx?|mjs|json)$/;

function filesUnder(dir) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full, { withFileTypes: true }).flatMap((entry) => {
    const relative = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return filesUnder(relative);
    return CHECKED_FILE.test(entry.name) ? [relative] : [];
  });
}

/**
 * The old colour names in the app, by where they are: `tiles` (tile → [{ file, line, name }]) for the
 * tiles, `elsewhere` ([{ file, line, name }]) for everything else that is checked.
 */
export function findOldColourNames() {
  const tiles = new Map();
  const elsewhere = [];
  const files = [...filesUnder("src"), "App.tsx", STORE_CONTENT].filter(
    (file) => fs.existsSync(path.join(ROOT, file)) && !NOT_CHECKED.some((skipped) => file.startsWith(skipped)),
  );
  for (const file of files) {
    const uses = oldColourNamesIn(fs.readFileSync(path.join(ROOT, file), "utf8"), file).map((use) => ({ file, ...use }));
    const tile = file.startsWith(`${MODULES}/`) ? file.split("/")[3] : null;
    if (tile && file.split("/").length > 4) {
      if (!tiles.has(tile)) tiles.set(tile, []);
      tiles.get(tile).push(...uses);
    } else elsewhere.push(...uses);
  }
  return { tiles, elsewhere };
}

/** The tiles allowed to still name old colours, each with how many times (tile → count); empty without the file. */
export function readAllowance() {
  const file = path.join(ROOT, ALLOWANCE_FILE);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
}

const RULE = `not one of the six theme colours (${COLOUR_NAMES.join(", ")}): write the colour out, the old name's colour from docs/six-colours-recipe.md (§6.2 rule 19)`;

/**
 * What the check reports: `problems` (each fails it) and `stillToConvert` (the listed tiles, tile →
 * count, which pass). `found` is findOldColourNames()'s answer; `allowance` the list; `oldNamesFileExists`
 * whether oldColourNames.ts is still there.
 */
export function sixColourProblems({ found, allowance, oldNamesFileExists }) {
  const problems = [];
  const stillToConvert = new Map();
  for (const { file, line, name } of found.elsewhere) problems.push(`${file}:${line}  "colors.${name}": ${RULE}`);
  for (const [tile, uses] of found.tiles) {
    if (uses.length === 0) continue;
    if (!(tile in allowance)) {
      for (const { file, line, name } of uses) problems.push(`${file}:${line}  "colors.${name}": ${RULE}`);
      continue;
    }
    const allowed = allowance[tile];
    if (uses.length > allowed) {
      problems.push(`${MODULES}/${tile}  names old colours ${uses.length} times, but ${ALLOWANCE_FILE} allows ${allowed}: convert them, never add one (docs/six-colours-recipe.md)`);
    } else if (uses.length < allowed) {
      problems.push(`${MODULES}/${tile}  names old colours ${uses.length} times now: lower its count in ${ALLOWANCE_FILE} to ${uses.length}, so the list only shrinks`);
    } else stillToConvert.set(tile, allowed);
  }
  for (const [tile, allowed] of Object.entries(allowance)) {
    const left = found.tiles.get(tile)?.length ?? 0;
    if (!Number.isInteger(allowed) || allowed < 1) problems.push(`${ALLOWANCE_FILE}  "${tile}": ${JSON.stringify(allowed)}: a count of 1 or more`);
    else if (left === 0) {
      problems.push(`${ALLOWANCE_FILE}  "${tile}" names no old colour now${found.tiles.has(tile) ? "" : " (or isn't a tile)"}: take it off the list`);
    }
  }
  if (Object.keys(allowance).length === 0 && oldNamesFileExists) {
    problems.push(`${OLD_COLOUR_NAMES_FILE}  every tile is converted: delete it and its use in themeTokens.ts, and ${ALLOWANCE_FILE} (docs/six-colours-recipe.md, "The last batch")`);
  }
  return { problems, stillToConvert };
}

/** The check as check-tiles runs it: problems, and one line on what is left to convert. */
export function checkSixColours() {
  const result = sixColourProblems({
    found: findOldColourNames(),
    allowance: readAllowance(),
    oldNamesFileExists: fs.existsSync(path.join(ROOT, OLD_COLOUR_NAMES_FILE)),
  });
  const uses = [...result.stillToConvert.values()].reduce((sum, count) => sum + count, 0);
  const summary = result.stillToConvert.size
    ? `six colours: ${result.stillToConvert.size} tiles still name old colours (${uses} uses), as ${ALLOWANCE_FILE} allows while they are converted (docs/six-colours-recipe.md)`
    : null;
  return { ...result, summary };
}

const WRITTEN_COLOUR = /^(#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\([\d\s.,%]+\))$/i;
const isObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);

/**
 * A store's published Live Layer with the six colours (scripts/live-layer-six-colours.mjs): every value
 * naming a dropped colour becomes the colour that name had in the store's own published theme
 * (`app.theme.colors`, where it is a colour written out), else the base's (`OLD_COLOUR_NAMES`); `text`
 * becomes `colors.onBackground`. The theme keeps only the six: a published `text` moves to `onBackground`
 * when that is unset. Returns `{ config, changes }`, each change `{ id, from, to }`; `config` is a new copy.
 */
export function toSixColours(published) {
  const config = structuredClone(published ?? {});
  const changes = [];
  const storeTheme = isObject(config.app?.theme?.colors) ? config.app.theme.colors : {};
  const colourFor = (name) => {
    if (name === "text") return "colors.onBackground";
    const own = storeTheme[name];
    return typeof own === "string" && WRITTEN_COLOUR.test(own.trim()) ? own.trim() : OLD_COLOUR_NAMES[name];
  };
  const visit = (node, at) => {
    for (const [key, value] of Object.entries(node)) {
      const here = [...at, key];
      if (here.join(".") === "app.theme.colors" || here.join(".") === "brand.colors") continue;
      if (isObject(value) || Array.isArray(value)) visit(value, here);
      const named = typeof value === "string" ? /^\s*colors\.(\w+)\s*$/.exec(value) : null;
      if (named && named[1] in OLD_COLOUR_NAMES) {
        node[key] = colourFor(named[1]);
        changes.push({ id: here.join("."), from: value, to: node[key] });
      }
    }
  };
  visit(config, []);
  for (const at of [["app", "theme", "colors"], ["brand", "colors"]]) {
    const parent = at.slice(0, -1).reduce((node, key) => (isObject(node) ? node[key] : undefined), config);
    const colours = parent?.[at.at(-1)];
    if (!isObject(colours)) continue;
    const kept = {};
    for (const [name, value] of Object.entries(colours)) {
      if (COLOUR_NAMES.includes(name)) kept[name] = value;
      else changes.push({ id: `${at.join(".")}.${name}`, from: value, to: null });
    }
    if (at[0] === "app" && colours.text != null && kept.onBackground == null) {
      kept.onBackground = colours.text;
      changes.push({ id: "app.theme.colors.onBackground", from: null, to: colours.text });
    }
    parent[at.at(-1)] = kept;
  }
  return { config, changes };
}
