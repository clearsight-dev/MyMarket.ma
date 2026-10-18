/**
 * Which tile props the app's Common Buttons fill (docs/ARCHITECTURE.md §7.7): the Settings panel's
 * app-wide words, icons, Quick Add switch and photo shape, which `useCommonButtons()` hands each kind of
 * tile as a bundle (`commonButtons.productCards`) and a screen passes as `useLLGroup`'s third argument.
 * The PM panel shows one tile instance's own values and can't see these, so a field they fill must never
 * hide, nor decide whether another field hides (`showWhen`, scripts/lib/tile-meta.mjs).
 *
 * Read from the code, never from a list kept by hand:
 * - the bundles and their props: the object `useCommonButtons()` returns, each bundle a `setOnly({ … })`
 *   of names, `name: value` pairs and spreads of the hook's own objects (`...favorites`), read with the
 *   TypeScript compiler;
 * - which tile takes which bundle: every `useLLGroup(path, defaults, commonButtons.<bundle>)` in the
 *   screens (the path names the tile placed there) and in each tile's `wiring.json` (`["$screen", "$tile"]`
 *   is the tile itself, which is how a dropped tile is wired).
 * Anything written another way is reported, not guessed: a bundle the hook builds differently, or a
 * bundle a screen passes that can't be traced to a tile.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ROOT, parse, tilePlacements, walk } from "./ast.mjs";

const HOOK = "src/core/hooks/useCommonButtons.ts";
const MODULES = "src/components/modules";

/** Strips `( … )`, `as const` and `satisfies`, which change nothing that is read here. */
function bare(node) {
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression;
  return node;
}

/**
 * Each bundle the hook returns, with the props it fills: bundle name → Set of props. Throws when the
 * hook is written in a way this can't follow, so check:tiles fails rather than missing a prop.
 */
export function commonButtonBundles() {
  const sourceFile = parse(HOOK);
  const hook = sourceFile.statements.find((statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === "useCommonButtons");
  if (!hook?.body) throw new Error(`${HOOK}: no function useCommonButtons`);
  // The hook's own objects, spread into bundles: `const favorites = { addFavoriteLabel, … }`.
  const localObjects = new Map();
  walk(hook.body, (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isObjectLiteralExpression(bare(node.initializer))) {
      localObjects.set(node.name.text, bare(node.initializer));
    }
  });
  const propsOfObject = (object, bundle) => {
    const props = new Set();
    for (const property of object.properties) {
      if (ts.isShorthandPropertyAssignment(property)) props.add(property.name.text);
      else if (ts.isPropertyAssignment(property) && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) props.add(property.name.text);
      else if (ts.isSpreadAssignment(property) && ts.isIdentifier(bare(property.expression)) && localObjects.has(bare(property.expression).text)) {
        for (const prop of propsOfObject(localObjects.get(bare(property.expression).text), bundle)) props.add(prop);
      } else {
        throw new Error(`${HOOK}: can't read "${property.getText(sourceFile)}" in the bundle ${bundle}: write a name, a name: value pair, or a spread of the hook's own object`);
      }
    }
    return props;
  };
  // The returned object whose every property is a `setOnly({ … })`: the bundles.
  const bundles = new Map();
  walk(hook.body, (node) => {
    if (!ts.isReturnStatement(node) || !node.expression || !ts.isObjectLiteralExpression(bare(node.expression))) return;
    const properties = bare(node.expression).properties;
    const isBundle = (property) =>
      ts.isPropertyAssignment(property) &&
      ts.isCallExpression(bare(property.initializer)) &&
      bare(property.initializer).expression.getText(sourceFile) === "setOnly";
    if (properties.length === 0 || !properties.every(isBundle)) return;
    for (const property of properties) {
      const name = property.name.getText(sourceFile);
      const values = bare(bare(property.initializer).arguments[0]);
      if (!values || !ts.isObjectLiteralExpression(values)) throw new Error(`${HOOK}: the bundle ${name} isn't setOnly({ … })`);
      bundles.set(name, propsOfObject(values, name));
    }
  });
  if (bundles.size === 0) throw new Error(`${HOOK}: no bundles found (an object of setOnly({ … }) returned by the hook)`);
  return bundles;
}

/** The names a file gives `useCommonButtons()`: `const commonButtons = useCommonButtons()`. */
function namesOfCommonButtons(sourceFile, where, problems) {
  const names = new Set();
  walk(sourceFile, (node) => {
    if (!ts.isCallExpression(node) || node.expression.getText(sourceFile) !== "useCommonButtons") return;
    const declaration = node.parent;
    if (ts.isVariableDeclaration(declaration) && ts.isIdentifier(declaration.name)) names.add(declaration.name.text);
    else problems.push(`${where}: can't follow useCommonButtons() here: write \`const commonButtons = useCommonButtons()\``);
  });
  return names;
}

/** The bundles an expression passes: `commonButtons.productCards`, or spread into an object with the screen's own. */
function bundlesIn(expression, names) {
  const node = bare(expression);
  if (!node) return [];
  if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && names.has(node.expression.text)) return [node.name.text];
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.flatMap((property) => (ts.isSpreadAssignment(property) ? bundlesIn(property.expression, names) : []));
  }
  return [];
}

/**
 * Every `useLLGroup` call in a file with the bundles its third argument passes, and its path's parts
 * when they are written out (`["home", "tile2"]`). Reports a bundle passed anywhere else.
 */
function bundlePasses(sourceFile, where, problems) {
  const names = namesOfCommonButtons(sourceFile, where, problems);
  if (names.size === 0) return [];
  const passes = [];
  const traced = new Set();
  walk(sourceFile, (node) => {
    if (!ts.isCallExpression(node) || node.expression.getText(sourceFile) !== "useLLGroup") return;
    const [pathArgument, , appSettings] = node.arguments;
    const bundles = bundlesIn(appSettings, names);
    if (bundles.length === 0) return;
    const pathNode = bare(pathArgument);
    const parts =
      pathNode && ts.isArrayLiteralExpression(pathNode) && pathNode.elements.every((element) => ts.isStringLiteral(element))
        ? pathNode.elements.map((element) => element.text)
        : null;
    walk(appSettings, (inner) => traced.add(inner));
    passes.push({ parts, bundles, line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1 });
  });
  // A bundle read anywhere but a useLLGroup's third argument can't be traced to a tile.
  walk(sourceFile, (node) => {
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && names.has(node.expression.text) && !traced.has(node)) {
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
      problems.push(`${where}:${line}: ${node.getText(sourceFile)} is passed outside useLLGroup's third argument, so the tile it fills can't be known`);
    }
  });
  return passes;
}

let cached = null;

/**
 * What the Common Buttons fill, per tile: `bundles` (bundle → its props), `propsByTile` (tile → Map of
 * prop → the bundles that fill it) and `problems` (code this can't follow). Read once per run.
 */
export function readCommonButtons() {
  if (cached) return cached;
  const problems = [];
  let bundles = new Map();
  try {
    bundles = commonButtonBundles();
  } catch (error) {
    problems.push(error.message);
  }
  const bundlesByTile = new Map();
  const take = (tile, bundle, where) => {
    if (!bundles.has(bundle)) {
      if (bundles.size) problems.push(`${where}: commonButtons.${bundle} isn't a bundle of useCommonButtons() (${[...bundles.keys()].join(", ")})`);
      return;
    }
    if (!bundlesByTile.has(tile)) bundlesByTile.set(tile, new Set());
    bundlesByTile.get(tile).add(bundle);
  };

  const placements = tilePlacements();
  for (const folder of fs.readdirSync(path.join(ROOT, "src/screens"))) {
    const file = `src/screens/${folder}/index.tsx`;
    if (!fs.existsSync(path.join(ROOT, file))) continue;
    for (const { parts, bundles: passed, line } of bundlePasses(parse(file), file, problems)) {
      const placed = parts && placements.get(parts.join("."));
      if (!placed) {
        problems.push(`${file}:${line}: passes ${passed.map((bundle) => `commonButtons.${bundle}`).join(", ")} to a group whose tile can't be found (its path written out, and a tile placed with that llPath)`);
        continue;
      }
      for (const bundle of passed) take(placed.tile, bundle, `${file}:${line}`);
    }
  }
  for (const tile of fs.readdirSync(path.join(ROOT, MODULES))) {
    const file = `${MODULES}/${tile}/wiring.json`;
    if (!fs.existsSync(path.join(ROOT, file))) continue;
    const wiring = JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
    // The wiring's hooks and handlers, as the body of a screen component (as a drop writes them).
    const code = `function DroppedScreen() {\n${(wiring.classLevel ?? []).join("\n")}\n}`;
    const sourceFile = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    for (const { parts, bundles: passed } of bundlePasses(sourceFile, file, problems)) {
      // `["$screen", "$tile"]` is the tile itself; a path written out is another tile on its page.
      const owner = parts?.join(".") === "$screen.$tile" ? tile : parts && placements.get(parts.join("."))?.tile;
      // A page's group this app doesn't place has no instance here: nothing for the panel to judge.
      if (owner) for (const bundle of passed) take(owner, bundle, `${file} (classLevel)`);
    }
  }

  const propsByTile = new Map();
  for (const [tile, tileBundles] of bundlesByTile) {
    const filled = new Map();
    for (const bundle of tileBundles) {
      for (const prop of bundles.get(bundle)) {
        if (!filled.has(prop)) filled.set(prop, new Set());
        filled.get(prop).add(bundle);
      }
    }
    propsByTile.set(tile, filled);
  }
  cached = { bundles, propsByTile, problems };
  return cached;
}

/** The props of `tile` the Common Buttons fill: prop → the bundles that fill it (empty for most tiles). */
export function commonButtonPropsOf(tile) {
  return readCommonButtons().propsByTile.get(tile) ?? new Map();
}
