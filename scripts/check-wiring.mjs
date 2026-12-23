#!/usr/bin/env node
/**
 * Every tile's `wiring.json` (step 5 of the drag-and-drop work, 2026-10-16; docs/ARCHITECTURE.md §6.2 rule
 * 14): what a dropped tile needs in a screen, so a non-coder's drop works with no developer.
 *
 * - Its shape: `imports` ([{ from, names?, types? }]), `rootLevel` and `classLevel` (statements), and
 *   `node` (the tile's JSX: `llPath="$screen.$tile"` first, then `{...$group}`).
 * - Only packages and the app contract (2026-10-20): every `imports[].from` is a package, `@/core/providers`
 *   or `@/components/modules`. A tile is dropped into any app from the Tile Store, and an app's own files
 *   (`@/navigation/productPage`, `@/core/hooks/…`) are missing from the app it lands in, so the drop would
 *   fail ("navigation/productPage.js not found"). Compiling against this app alone can't see that: here
 *   those files exist.
 * - Nothing a tile shows is out of reach: each `T*` prop of `<Tile>Props` is a Live Layer field (its
 *   meta.json), set by its wiring's node, or set by a screen. A node that spreads a page model's props
 *   (`{...page.chat.comments}`) sets what that model gives.
 * - It compiles: a screen is built from each wiring, its placeholders filled in (`$screen` "wired",
 *   `$tile` "tile1", every other `$name` its name), and TypeScript checks them all against this app.
 *
 *   node scripts/check-wiring.mjs     exits 1 with every problem listed
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ROOT } from "./lib/ast.mjs";
import { MODULES, readTileMeta, tileNames } from "./lib/tile-meta.mjs";
import { screenFrom } from "./lib/wired-screen.mjs";

/** Tiles whose data has no source in this app yet, with the reason; checked for shape and compiling only. */
const NO_DATA_SOURCE = {
  ClipReel01: "its clips came from the Clips page's feed, removed with Clips on 2026-10-05",
};

/**
 * Props a tile still reads that the panel no longer offers: what stores published before one field replaced
 * them. The `link` field (2026-10-27) replaced each tile's collection, product and page fields; a tile reads
 * them only while its `link` is unset. The stores' published values set them until those are converted to
 * `link` (TASKS.md); then they leave the tiles and this table. MenuLink01's `url` stays after that: Account
 * gives its rows their pages from app.json through it (the group's own values, `useLLGroup`'s third argument).
 */
const OLD_FIELDS_STILL_READ = {
  ImageBanner01: ["collectionHandle", "productHandle", "linkUrl"],
  ImageBanner02: ["collectionHandle", "productHandle", "linkUrl"],
  VideoBanner01: ["collectionHandle"],
  MenuLink01: ["url"],
};

/** The app paths a wiring may import: the app contract and the tiles themselves. Everything else is a package. */
const WIRING_APP_PATHS = new Set(["@/core/providers", "@/components/modules"]);

const problems = [];
const problem = (tile, message) => problems.push(`${tile}: ${message}`);

/** `<Tile>Props`' `T*` props: what a PM or a screen sets. */
function typedPropsOf(tile) {
  const source = fs.readFileSync(path.join(ROOT, MODULES, tile, "index.tsx"), "utf8");
  const body = source.match(new RegExp(`export interface ${tile}Props \\{([\\s\\S]*?)\\n\\}`))?.[1] ?? "";
  return [...body.matchAll(/^ {2}(\w+)\??:\s*(T[A-Z]\w*)/gm)].map((match) => match[1]);
}

function fieldsOf(tile) {
  const props = new Set();
  for (const section of Object.values(readTileMeta(tile).liveLayer ?? {})) {
    for (const group of ["basic", "settings", "style"]) for (const field of section[group] ?? []) props.add(field.prop);
  }
  return props;
}

/** The attributes a JSX element sets, and whether it spreads anything but its group. */
function attributesOf(jsx) {
  const sourceFile = ts.createSourceFile("node.tsx", jsx, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const set = new Set();
  let spreadsMore = false;
  const visit = (node) => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      for (const attribute of node.attributes.properties) {
        if (ts.isJsxAttribute(attribute)) set.add(attribute.name.getText(sourceFile));
        else if (ts.isJsxSpreadAttribute(attribute) && attribute.expression.getText(sourceFile) !== "$group") spreadsMore = true;
      }
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return { set, spreadsMore };
}

/** What each screen sets on each tile it places. */
const setByScreens = new Map();
for (const folder of fs.readdirSync(path.join(ROOT, "src/screens"))) {
  const file = path.join(ROOT, "src/screens", folder, "index.tsx");
  if (!fs.existsSync(file)) continue;
  const sourceFile = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (node) => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tile = node.tagName.getText(sourceFile);
      const entry = setByScreens.get(tile) ?? { set: new Set(), spreadsMore: false };
      for (const attribute of node.attributes.properties) {
        if (ts.isJsxAttribute(attribute)) entry.set.add(attribute.name.getText(sourceFile));
        else if (ts.isJsxSpreadAttribute(attribute) && node.attributes.properties.indexOf(attribute) > 1) entry.spreadsMore = true;
      }
      setByScreens.set(tile, entry);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
}

const isStrings = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");
const screens = [];
for (const tile of tileNames()) {
  const file = path.join(ROOT, MODULES, tile, "wiring.json");
  if (!fs.existsSync(file)) {
    problem(tile, "has no wiring.json (node scripts/wiring-from-screens.mjs writes it for a tile a screen places)");
    continue;
  }
  let wiring;
  try {
    wiring = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    problem(tile, `wiring.json isn't JSON: ${error.message}`);
    continue;
  }
  const { imports, rootLevel, classLevel, node } = wiring;
  if (!Array.isArray(imports) || !imports.every((entry) => typeof entry?.from === "string" && (entry.names === undefined || isStrings(entry.names)) && (entry.types === undefined || isStrings(entry.types)))) {
    problem(tile, "imports must be [{ from, names?, types? }]");
    continue;
  }
  for (const { from } of imports) {
    if ((from.startsWith("@/") && !WIRING_APP_PATHS.has(from)) || from.startsWith(".")) {
      problem(tile, `imports from "${from}", an app's own file: a wiring imports only packages, "@/core/providers" and "@/components/modules", so the tile drops into any app`);
    }
  }
  if (!isStrings(rootLevel) || !isStrings(classLevel)) {
    problem(tile, "rootLevel and classLevel must be lists of statements");
    continue;
  }
  if (typeof node !== "string" || !node.startsWith(`<${tile}`) || !/llPath="\$screen\.\$tile"\s+\{\.\.\.\$group\}/.test(node)) {
    problem(tile, 'node must be the tile\'s JSX with llPath="$screen.$tile" first, then {...$group}');
    continue;
  }
  if (wiring.sibling !== undefined && !(isStrings(wiring.sibling) && wiring.sibling.length && wiring.sibling.every((name) => /^[A-Za-z_]\w*$/.test(name)))) {
    problem(tile, "sibling must be a list of names the node reads from the tile beside it (CollectionHeader01: products, columns, setColumns)");
    continue;
  }
  if (!classLevel.some((line) => line.includes(`useLLGroup<${tile}Props>(["$screen", "$tile"]`))) {
    problem(tile, `classLevel must read the tile's group: const $group = useLLGroup<${tile}Props>(["$screen", "$tile"]…)`);
  }

  // Nothing a tile shows out of reach.
  if (!NO_DATA_SOURCE[tile]) {
    const fields = fieldsOf(tile);
    const inNode = attributesOf(node);
    const inScreens = setByScreens.get(tile) ?? { set: new Set(), spreadsMore: false };
    if (!inNode.spreadsMore && !inScreens.spreadsMore) {
      for (const prop of typedPropsOf(tile)) {
        const stillReadFromOldValues = (OLD_FIELDS_STILL_READ[tile] ?? []).includes(prop);
        if (!fields.has(prop) && !inNode.set.has(prop) && !inScreens.set.has(prop) && !stillReadFromOldValues) {
          problem(tile, `${prop} is neither a Live Layer field (meta.json) nor set by its wiring or a screen: nothing can set it`);
        }
      }
    }
  }
  screens.push({ tile, wiring });
}

const dir = path.join(ROOT, ".wiring-check");
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir);
for (const { tile, wiring } of screens) fs.writeFileSync(path.join(dir, `Wired${tile}.tsx`), screenFrom(tile, wiring));
fs.writeFileSync(
  path.join(dir, "tsconfig.json"),
  JSON.stringify({ extends: "../tsconfig.json", compilerOptions: { noEmit: true }, include: ["../src/**/*", "../App.tsx", "./*.tsx", "../expo-env.d.ts"] }, null, 2),
);
let output = "";
try {
  execFileSync(path.join(ROOT, "node_modules/.bin/tsc"), ["-p", path.join(dir, "tsconfig.json")], { cwd: ROOT, encoding: "utf8", stdio: "pipe" });
} catch (error) {
  output = `${error.stdout ?? ""}${error.stderr ?? ""}`;
}
// Only the built screens' errors: the app's own are typecheck's.
for (const line of output.split("\n")) {
  const match = line.match(/\.wiring-check\/Wired(\w+)\.tsx\((\d+),\d+\): (error TS\d+: .*)/);
  if (match) problem(match[1], `doesn't compile (line ${match[2]} of its built screen): ${match[3]}`);
}
if (!problems.length) fs.rmSync(dir, { recursive: true, force: true });

if (problems.length) {
  console.error(`check-wiring: ${problems.length} problem(s)${fs.existsSync(dir) ? " (built screens kept in .wiring-check/)" : ""}\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`check-wiring: ok (${screens.length} tiles, each compiled as a dropped screen)`);
