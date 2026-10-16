#!/usr/bin/env node
/**
 * The screen rules of docs/ARCHITECTURE.md §6.4, checked on every `src/screens/<Name>/index.tsx`:
 *
 * - Each tile gets `llPath="<screen>.tile<N>"` FIRST, a string literal, unique in the screen, where
 *   `<screen>` is the folder name with a lower-case first letter (`MostPopular` → `mostPopular`).
 * - Then the spread of its own `useLLGroup([<screen>, "tile<N>"], DEFAULTS?)`, one group per tile
 *   instance. DEFAULTS are optional (2026-10-16: a dropped tile's own defaults fill what is unset);
 *   when given they are a module-scope constant, or `undefined` before app settings.
 * - No tile rendered in a `.map`, passed as a prop, or inside another tile. The one documented
 *   exception: tiles that scroll above a grid that is the screen's scroller are its children
 *   (`ProductGrid01`, `WaitlistGrid01`, `CartLineList01`, `ReplayGrid01`; §6.4).
 * - No spacer Views (scripts/lib/ast.mjs).
 *
 *   node scripts/check-screens.mjs     exits 1 with every problem listed
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ROOT, attributesOf, checkSpacers, createReport, parse, tagName, walk } from "./lib/ast.mjs";

/** Tiles that may hold tiles as JSX children, each with its reason in docs/ARCHITECTURE.md §6.4. */
const MAY_HOLD_TILES = new Set(["ProductGrid01", "WaitlistGrid01", "CartLineList01", "ReplayGrid01"]);
const TILE_NAME = /^[A-Z][A-Za-z]*\d{2}$/;

const report = createReport();
const screens = fs.readdirSync(path.join(ROOT, "src/screens")).filter((folder) => fs.existsSync(path.join(ROOT, "src/screens", folder, "index.tsx")));

for (const folder of screens) {
  const sourceFile = parse(`src/screens/${folder}/index.tsx`);
  const screenId = folder[0].toLowerCase() + folder.slice(1);

  // Tiles: named value imports from "@/components/modules".
  const tiles = new Set();
  const moduleScope = new Set();
  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement) && statement.moduleSpecifier.text === "@/components/modules" && statement.importClause?.namedBindings) {
      if (statement.importClause.isTypeOnly) continue;
      for (const element of statement.importClause.namedBindings.elements) {
        if (!element.isTypeOnly && TILE_NAME.test(element.name.text)) tiles.add(element.name.text);
      }
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) if (ts.isIdentifier(declaration.name)) moduleScope.add(declaration.name.text);
    }
  }

  // `const x = useLLGroup(["screen", "tileN"], DEFAULTS?, appSettings?)`.
  const groups = new Map();
  walk(sourceFile, (node) => {
    if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name) || !node.initializer) return;
    const callExpression = node.initializer;
    if (!ts.isCallExpression(callExpression) || callExpression.expression.getText(sourceFile) !== "useLLGroup") return;
    const [pathArg, defaults] = callExpression.arguments;
    const pathSegments = pathArg && ts.isArrayLiteralExpression(pathArg) ? pathArg.elements.map((element) => (ts.isStringLiteral(element) ? element.text : null)) : [];
    if (pathSegments.length !== 2 || pathSegments.includes(null)) {
      report.add(sourceFile, callExpression, "useLLGroup path must be a literal [screen, tile] pair");
      return;
    }
    // No defaults, `undefined` (app settings only), or a module-scope constant (a stable reference).
    const noDefaults = !defaults || (ts.isIdentifier(defaults) && defaults.text === "undefined");
    if (!noDefaults && !(ts.isIdentifier(defaults) && moduleScope.has(defaults.text))) {
      report.add(sourceFile, callExpression, `useLLGroup(["${pathSegments.join('", "')}"]): its DEFAULTS, when given, are a module-scope constant`);
    }
    groups.set(node.name.text, { path: pathSegments.join("."), node: callExpression, used: 0 });
  });

  const seen = new Set();
  walk(sourceFile, (node) => {
    const name = tagName(node);
    if (!name || !tiles.has(name)) return;
    const attributes = attributesOf(node);
    const first = attributes[0];
    const llPath =
      first && ts.isJsxAttribute(first) && first.name.getText(sourceFile) === "llPath"
        ? ts.isStringLiteral(first.initializer)
          ? first.initializer.text
          : first.initializer && ts.isJsxExpression(first.initializer) && first.initializer.expression && ts.isStringLiteral(first.initializer.expression)
            ? first.initializer.expression.text
            : null
        : undefined;
    if (llPath === undefined) report.add(sourceFile, node, `<${name}> must take llPath first`);
    else if (llPath === null) report.add(sourceFile, node, `<${name}> llPath must be a string literal`);
    else {
      if (!new RegExp(`^${screenId}\\.tile\\d+$`).test(llPath)) report.add(sourceFile, node, `<${name}> llPath "${llPath}" must be "${screenId}.tile<N>"`);
      if (seen.has(llPath)) report.add(sourceFile, node, `llPath "${llPath}" is used twice`);
      seen.add(llPath);
      const spread = attributes[1];
      const group = spread && ts.isJsxSpreadAttribute(spread) && ts.isIdentifier(spread.expression) ? groups.get(spread.expression.text) : undefined;
      if (!group) report.add(sourceFile, node, `<${name} llPath="${llPath}"> must spread its useLLGroup values right after llPath`);
      else {
        group.used += 1;
        if (group.path !== llPath) report.add(sourceFile, node, `<${name}> spreads useLLGroup("${group.path}") but its llPath is "${llPath}"`);
      }
    }

    // Where the tile is: not in a prop, not in a .map, not inside another tile (bar the documented one).
    for (let child = node, parent = node.parent; parent && !ts.isSourceFile(parent); child = parent, parent = parent.parent) {
      if (ts.isJsxAttribute(parent)) {
        report.add(sourceFile, node, `<${name}> is passed as a prop (${parent.name.getText(sourceFile)}): tiles are placed in the screen's JSX`);
        break;
      }
      if ((ts.isArrowFunction(parent) || ts.isFunctionExpression(parent)) && ts.isCallExpression(parent.parent)) {
        const callee = parent.parent.expression;
        if (ts.isPropertyAccessExpression(callee) && ["map", "flatMap", "forEach"].includes(callee.name.text)) {
          report.add(sourceFile, node, `<${name}> is rendered in a .${callee.name.text}: no lists of tiles`);
          break;
        }
      }
      if (ts.isFunctionDeclaration(parent) || ts.isArrowFunction(parent) || ts.isFunctionExpression(parent)) break;
      const parentTile = tagName(parent);
      if (parentTile && parentTile !== name && tiles.has(parentTile) && ts.isJsxElement(parent) && parent.children.includes(child)) {
        if (!MAY_HOLD_TILES.has(parentTile)) report.add(sourceFile, node, `<${name}> is inside <${parentTile}>: no tile inside a tile`);
        break;
      }
    }
  });

  for (const [variable, group] of groups) {
    if (group.used === 0) report.add(sourceFile, group.node, `useLLGroup("${group.path}") (${variable}) is read but no tile spreads it`);
    if (group.used > 1) report.add(sourceFile, group.node, `useLLGroup("${group.path}") is spread into ${group.used} tiles: one group per tile instance`);
  }

  checkSpacers(sourceFile, report);
}

report.exit("check-screens");
