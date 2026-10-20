#!/usr/bin/env node
/**
 * The screen rules of docs/ARCHITECTURE.md §6.4, checked on every `src/screens/<Name>/index.tsx`:
 *
 * - Each tile gets `llPath="<screen>.tile<N>"` FIRST, a string literal, unique in the screen, where
 *   `<screen>` is the folder name with a lower-case first letter (`MostPopular` → `mostPopular`).
 * - Then the spread of its own `useLLGroup([<screen>, "tile<N>"], WORDS?, appSettings?)`, one group per
 *   tile instance. **A screen gives its tiles words, and nothing else** (2026-10-19, ENG-928, Head of
 *   Engineering: "Words back in screen as default and live layer lives on top of that"): its defaults,
 *   when it gives any, are a module-scope constant of words written out, each a words field (`text`,
 *   `textarea`) of the tile that spreads them; never a collection, product, picture, colour or any other
 *   choice, which are the store's Live Layer's. The app-wide values (the third argument) are the Settings
 *   panel's (`useAppSettings()`, under the tile's own prop names: `{ cartIcon: app.buttons.cartIcon }`, a
 *   `?? fallback` after one allowed; until 2026-10-21 `useCommonButtons()`'s bundles) and what app.json says
 *   about the store (its name, its policy pages): a module-scope constant whose every value is read from
 *   `@/config` or the contract's `APP_INFO`, alone or spread beside them (`{ ...STORE_NAME, cartIcon: … }`).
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
import { readTileMeta } from "./lib/tile-meta.mjs";

/** A tile's words fields (`text`, `textarea` in its meta.json): what a screen may give it as defaults. */
const wordsFieldsOf = (tile) => {
  const fields = new Set();
  for (const section of Object.values(readTileMeta(tile).liveLayer ?? {})) {
    for (const group of ["basic", "settings", "style"]) for (const field of section[group] ?? []) if (["text", "textarea"].includes(field.type)) fields.add(field.prop);
  }
  return fields;
};

/** Tiles that may hold tiles as JSX children, each with its reason in docs/ARCHITECTURE.md §6.4. */
const MAY_HOLD_TILES = new Set(["ProductGrid01", "WaitlistGrid01", "CartLineList01", "ReplayGrid01"]);
const TILE_NAME = /^[A-Z][A-Za-z]*\d{2}$/;

/** Strips `( … )`, `as const` and `satisfies`, which change nothing that is read here. */
function bare(node) {
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression;
  return node;
}

/** Whether an expression is a value read from app.json: a name imported from "@/config" (or the contract's `APP_INFO`), or a property of one. */
function readFromAppJson(expression, fromAppJson) {
  let node = bare(expression);
  while (node && (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node))) node = bare(node.expression);
  return !!node && ts.isIdentifier(node) && fromAppJson.has(node.text);
}

/** Whether an expression reads the Settings panel's values: `app.buttons.<name>` or `app.productPhotos.<name>`, or it `?? fallback`. */
function readsAppSettings(expression, appSettings) {
  let node = bare(expression);
  if (node && ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) node = bare(node.left);
  if (!node || !ts.isPropertyAccessExpression(node)) return false;
  const group = bare(node.expression);
  if (!ts.isPropertyAccessExpression(group) || !["buttons", "productPhotos"].includes(group.name.text)) return false;
  const root = bare(group.expression);
  return ts.isIdentifier(root) && appSettings.has(root.text);
}

/**
 * What is wrong with a useLLGroup's app-wide values (its third argument): the Settings panel's
 * (`{ prop: app.buttons.<name>, … }`), a module-scope constant of app.json's values, or an object of those.
 */
function appWideProblems(argument, moduleScope, fromAppJson, sourceFile, appSettings = new Set()) {
  const node = bare(argument);
  if (!node) return [];
  if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) return [];
  if (ts.isIdentifier(node)) {
    const initializer = bare(moduleScope.get(node.text));
    if (!initializer || !ts.isObjectLiteralExpression(initializer)) return [`its app-wide values (${node.text}) must be a module-scope object of app.json's values`];
    return initializer.properties
      .filter((property) => !(ts.isPropertyAssignment(property) && readFromAppJson(property.initializer, fromAppJson)))
      .map((property) => `${node.text}.${property.name?.getText(sourceFile) ?? property.getText(sourceFile)} isn't read from app.json ("@/config"): a value of the store's own is published, not set in the screen`);
  }
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.flatMap((property) => {
      if (ts.isSpreadAssignment(property)) return appWideProblems(property.expression, moduleScope, fromAppJson, sourceFile, appSettings);
      if (ts.isPropertyAssignment(property) && (readsAppSettings(property.initializer, appSettings) || readFromAppJson(property.initializer, fromAppJson))) return [];
      return [`its app-wide values are the Settings panel's (app.buttons.<name>, app.productPhotos.<name>) and app.json's, not "${property.getText(sourceFile)}"`];
    });
  }
  return [`its app-wide values must be the Common Buttons or app.json's values, not "${node.getText(sourceFile)}"`];
}

const report = createReport();
const screens = fs.readdirSync(path.join(ROOT, "src/screens")).filter((folder) => fs.existsSync(path.join(ROOT, "src/screens", folder, "index.tsx")));

for (const folder of screens) {
  const sourceFile = parse(`src/screens/${folder}/index.tsx`);
  const screenId = folder[0].toLowerCase() + folder.slice(1);

  // Tiles: named value imports from "@/components/modules"; app.json's values: imports from "@/config".
  const tiles = new Set();
  const moduleScope = new Map();
  const fromAppJson = new Set();
  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement) && statement.moduleSpecifier.text === "@/components/modules" && statement.importClause?.namedBindings) {
      if (statement.importClause.isTypeOnly) continue;
      for (const element of statement.importClause.namedBindings.elements) {
        if (!element.isTypeOnly && TILE_NAME.test(element.name.text)) tiles.add(element.name.text);
      }
    }
    if (ts.isImportDeclaration(statement) && statement.moduleSpecifier.text === "@/config" && statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings)) {
      for (const element of statement.importClause.namedBindings.elements) fromAppJson.add(element.name.text);
    }
    // The contract's APP_INFO is app.json's values too (2026-10-21, read through src/config).
    if (ts.isImportDeclaration(statement) && statement.moduleSpecifier.text === "@/core/providers" && statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings)) {
      for (const element of statement.importClause.namedBindings.elements) if (element.name.text === "APP_INFO") fromAppJson.add("APP_INFO");
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) if (ts.isIdentifier(declaration.name)) moduleScope.set(declaration.name.text, declaration.initializer);
    }
  }

  // The names the screen gives the Settings panel's values: `const app = useAppSettings()`.
  const appSettings = new Set();
  walk(sourceFile, (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isCallExpression(node.initializer) && node.initializer.expression.getText(sourceFile) === "useAppSettings") {
      appSettings.add(node.name.text);
    }
  });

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
    // Its defaults: none (`undefined` before the app-wide values), or a module-scope constant of words
    // written out, checked against the tile's words fields where the tile spreads it (below).
    const noDefaults = !defaults || (ts.isIdentifier(defaults) && defaults.text === "undefined");
    let words = null;
    if (!noDefaults) {
      const initializer = ts.isIdentifier(defaults) ? bare(moduleScope.get(defaults.text)) : null;
      const allWritten = initializer && ts.isObjectLiteralExpression(initializer) && initializer.properties.every(
        (property) => ts.isPropertyAssignment(property) && (ts.isStringLiteral(bare(property.initializer)) || ts.isNoSubstitutionTemplateLiteral(bare(property.initializer))),
      );
      if (!allWritten) {
        report.add(sourceFile, callExpression, `useLLGroup(["${pathSegments.join('", "')}"]): its defaults, when given, are a module-scope constant of words written out; anything else is the store's Live Layer's (docs/ARCHITECTURE.md §7.4)`);
      } else {
        words = { name: defaults.text, keys: initializer.properties.map((property) => property.name.getText(sourceFile).replace(/^["']|["']$/g, "")) };
      }
    }
    for (const problem of appWideProblems(callExpression.arguments[2], moduleScope, fromAppJson, sourceFile, appSettings)) {
      report.add(sourceFile, callExpression, `useLLGroup(["${pathSegments.join('", "')}"]): ${problem}`);
    }
    groups.set(node.name.text, { path: pathSegments.join("."), node: callExpression, used: 0, words });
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
        // A screen gives a tile words only: each key of its defaults a words field of this tile.
        const wordsFields = group.words ? wordsFieldsOf(name) : null;
        for (const key of group.words?.keys ?? []) {
          if (!wordsFields.has(key)) report.add(sourceFile, group.node, `${group.words.name}.${key}: ${name}'s "${key}" isn't a words field; a screen gives its tiles words only, the rest is the store's Live Layer's (docs/ARCHITECTURE.md §7.4)`);
        }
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
