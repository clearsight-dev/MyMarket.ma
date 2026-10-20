/**
 * Which tile props the app's Settings panel values fill (docs/ARCHITECTURE.md §7.7): the app-wide words,
 * icons, Quick Add switch and photo shape (Common Buttons and Product Photos) that `useAppSettings()` reads
 * from the Live Layer, and that a screen or a tile's wiring passes, under the tile's own prop names, as
 * `useLLGroup`'s third argument: `useLLGroup(path, defaults, { cartIcon: app.buttons.cartIcon })`. The PM
 * panel shows one tile instance's own values and can't see these, so a field they fill must never hide,
 * nor decide whether another field hides (`showWhen`, scripts/lib/tile-meta.mjs).
 *
 * Read from the code, never from a list kept by hand:
 * - the settings a file reads: `const app = useAppSettings()`, then `app.buttons.<name>` or
 *   `app.productPhotos.<name>` (a `?? fallback` after it is fine), read with the TypeScript compiler;
 * - which tile they fill: every `useLLGroup(path, defaults, { prop: app.buttons.<name>, … })` in the
 *   screens (the path names the tile placed there) and in each tile's `wiring.json` (`["$screen", "$tile"]`
 *   is the tile itself, which is how a dropped tile is wired).
 * Anything written another way is reported, not guessed: a setting read anywhere but a useLLGroup's third
 * argument, or one passed to a group whose tile can't be found. (Until 2026-10-21 these were the bundles of
 * `useCommonButtons()`; the wiring now says which settings its tile takes.)
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ROOT, parse, tilePlacements, walk } from "./ast.mjs";

const MODULES = "src/components/modules";
/** The groups `useAppSettings()` returns that the Settings panel fills. */
const SETTINGS_GROUPS = new Set(["buttons", "productPhotos"]);

/** Strips `( … )`, `as const` and `satisfies`, which change nothing that is read here. */
function bare(node) {
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression;
  return node;
}

/** The names a file gives `useAppSettings()`: `const app = useAppSettings()`. */
function namesOfAppSettings(sourceFile, where, problems) {
  const names = new Set();
  walk(sourceFile, (node) => {
    if (!ts.isCallExpression(node) || node.expression.getText(sourceFile) !== "useAppSettings") return;
    const declaration = node.parent;
    if (ts.isVariableDeclaration(declaration) && ts.isIdentifier(declaration.name)) names.add(declaration.name.text);
    else problems.push(`${where}: can't follow useAppSettings() here: write \`const app = useAppSettings()\``);
  });
  return names;
}

/** The setting an expression reads (`app.buttons.cartIcon`, or it `?? fallback`): "buttons.cartIcon", else null. */
function settingRead(expression, names) {
  let node = bare(expression);
  if (node && ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) node = bare(node.left);
  if (!node || !ts.isPropertyAccessExpression(node)) return null;
  const group = bare(node.expression);
  if (!ts.isPropertyAccessExpression(group) || !SETTINGS_GROUPS.has(group.name.text)) return null;
  const root = bare(group.expression);
  return ts.isIdentifier(root) && names.has(root.text) ? `${group.name.text}.${node.name.text}` : null;
}

/**
 * Every `useLLGroup` call in a file with the settings its third argument passes (prop → setting), and its
 * path's parts when they are written out (`["home", "tile2"]`). Reports a setting read anywhere else.
 */
function settingPasses(sourceFile, where, problems) {
  const names = namesOfAppSettings(sourceFile, where, problems);
  if (names.size === 0) return [];
  const passes = [];
  const traced = new Set();
  walk(sourceFile, (node) => {
    if (!ts.isCallExpression(node) || node.expression.getText(sourceFile) !== "useLLGroup") return;
    const [pathArgument, , appSettings] = node.arguments;
    const values = bare(appSettings);
    if (!values || !ts.isObjectLiteralExpression(values)) return;
    const props = new Map();
    for (const property of values.properties) {
      if (!ts.isPropertyAssignment(property)) continue;
      const setting = settingRead(property.initializer, names);
      if (!setting) continue;
      props.set(property.name.getText(sourceFile), setting);
      walk(property.initializer, (inner) => traced.add(inner));
    }
    if (props.size === 0) return;
    const pathNode = bare(pathArgument);
    const parts =
      pathNode && ts.isArrayLiteralExpression(pathNode) && pathNode.elements.every((element) => ts.isStringLiteral(element))
        ? pathNode.elements.map((element) => element.text)
        : null;
    passes.push({ parts, props, line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1 });
  });
  // A setting read anywhere but a useLLGroup's third argument can't be traced to a tile.
  walk(sourceFile, (node) => {
    if (!ts.isPropertyAccessExpression(node) || traced.has(node)) return;
    const group = bare(node.expression);
    if (!ts.isPropertyAccessExpression(group) || !SETTINGS_GROUPS.has(group.name.text)) return;
    const root = bare(group.expression);
    if (!ts.isIdentifier(root) || !names.has(root.text)) return;
    const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
    problems.push(`${where}:${line}: ${node.getText(sourceFile)} is passed outside useLLGroup's third argument, so the tile it fills can't be known`);
  });
  return passes;
}

let cached = null;

/**
 * What the Settings panel's values fill, per tile: `bundles` (setting → the props it fills, across the
 * app), `propsByTile` (tile → Map of prop → the settings that fill it) and `problems` (code this can't
 * follow). Read once per run.
 */
export function readCommonButtons() {
  if (cached) return cached;
  const problems = [];
  const bundles = new Map();
  const propsByTile = new Map();
  const take = (tile, prop, setting) => {
    if (!propsByTile.has(tile)) propsByTile.set(tile, new Map());
    const filled = propsByTile.get(tile);
    if (!filled.has(prop)) filled.set(prop, new Set());
    filled.get(prop).add(setting);
    if (!bundles.has(setting)) bundles.set(setting, new Set());
    bundles.get(setting).add(prop);
  };

  const placements = tilePlacements();
  for (const folder of fs.readdirSync(path.join(ROOT, "src/screens"))) {
    const file = `src/screens/${folder}/index.tsx`;
    if (!fs.existsSync(path.join(ROOT, file))) continue;
    for (const { parts, props, line } of settingPasses(parse(file), file, problems)) {
      const placed = parts && placements.get(parts.join("."));
      if (!placed) {
        problems.push(`${file}:${line}: passes app settings (${[...props.values()].join(", ")}) to a group whose tile can't be found (its path written out, and a tile placed with that llPath)`);
        continue;
      }
      for (const [prop, setting] of props) take(placed.tile, prop, setting);
    }
  }
  for (const tile of fs.readdirSync(path.join(ROOT, MODULES))) {
    const file = `${MODULES}/${tile}/wiring.json`;
    if (!fs.existsSync(path.join(ROOT, file))) continue;
    const wiring = JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
    // The wiring's hooks and handlers, as the body of a screen component (as a drop writes them).
    const code = `function DroppedScreen() {\n${(wiring.classLevel ?? []).join("\n")}\n}`;
    const sourceFile = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    for (const { parts, props } of settingPasses(sourceFile, file, problems)) {
      // `["$screen", "$tile"]` is the tile itself; a path written out is another tile on its page.
      const owner = parts?.join(".") === "$screen.$tile" ? tile : parts && placements.get(parts.join("."))?.tile;
      // A page's group this app doesn't place has no instance here: nothing for the panel to judge.
      if (owner) for (const [prop, setting] of props) take(owner, prop, setting);
    }
  }
  cached = { bundles, propsByTile, problems };
  return cached;
}

/** The props of `tile` the Settings panel's values fill: prop → the settings that fill it (empty for most tiles). */
export function commonButtonPropsOf(tile) {
  return readCommonButtons().propsByTile.get(tile) ?? new Map();
}
