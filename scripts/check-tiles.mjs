#!/usr/bin/env node
/**
 * The tile contract of docs/ARCHITECTURE.md §6.2, checked on every tile in src/components/modules/:
 *
 * - Rule 1: `index.tsx` default-exports a component named after the folder (`ProductGrid01`) and
 *   exports `<Name>Props`.
 * - Rule 3: no Live Layer reads in a tile (`useLL`, `useLLGroup`, `useLLCats`, `useLiveLayer`).
 * - Rules 5 and 6: imports are `react`, `react-native`, `@tiledev/*`, `@/core/providers`, the tile's own
 *   files, and the packages its `meta.json` declares. Never another tile. Every declared package is
 *   used, by the tile or by its wiring (which a drop writes into the app's screen), and every package
 *   either uses is declared: a @tiledev one from a version that has all they use from it, read from the
 *   code and checked against scripts/lib/sdk-symbol-versions.json, and no newer than this app's; any
 *   other at this app's own range (scripts/lib/sdk-symbols.mjs; the audit of 2026-10-19).
 * - §6.1: writes go through domain hooks: no `fetch`, no SDK client object (`shopify`) in a tile.
 * - §12: no `any` in tiles or in the app contract (`src/core/providers`).
 * - Rule 11: no spacer Views (scripts/lib/ast.mjs).
 * - Rule 9: every `Text` and `TextInput` passes `allowFontScaling` (`fontScaling` from `useTheme`), so all
 *   text follows the Accessibility screen's font-size switch.
 * - The record: `meta.json` has the tile's name, a one-sentence description, its categories and its
 *   Live Layer fields, each a real prop with bounds (scripts/lib/tile-meta.mjs, §6.2); at most 5 layouts;
 *   and each `showWhen` and `default` sound (§6.2 rule 14): named fields of the tile, values they take,
 *   defaults equal to the code's, no loops, and nothing the Common Buttons fill hiding or deciding what
 *   hides (scripts/lib/common-buttons.mjs reads which props those are).
 * - Rule 13: a tile is never a sheet on its own: its component doesn't return a bare `<Modal>` (a
 *   sheet, dialog or overlay is part of the tile that opens it, or a page of its own).
 * - Product cards: a tile that opens a product from a card (`onPressProduct`) offers Quick Add to Cart
 *   (`showQuickAdd`, `onQuickAdd`, `addingProductIds`, `addToCartLabel`, `soldOutLabel`, `cartIcon`), so
 *   the Settings panel's Common Buttons reach every product card, today's and tomorrow's (§6.2 rule 15).
 *   A card whose design has no Add to Cart (rule 15's listed exceptions, 2026-10-18) opens the product
 *   with `onOpenProduct` instead, which this doesn't key on.
 * - Tests: `fixtures.ts` and `<Tile>.test.tsx` beside the tile (§12). A test file isn't held to the
 *   import rules: it is never part of the app.
 * - Rule 19: a colour names one of the six theme colours or is written out: no `colors.<other name>` in
 *   the tiles (every file), the rest of src/, App.tsx or live-layer/store-content.json, but in the tiles
 *   still being converted, each as many times as scripts/lib/old-colour-names-allowed.json says
 *   (scripts/lib/six-colours.mjs, 2026-10-22).
 *
 *   node scripts/check-tiles.mjs     exits 1 with every problem listed
 *
 * The rules a script can't judge (accessibility, merchant residue, English outside DEFAULTS) are for
 * review.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ROOT, checkSpacers, createReport, parse, walk } from "./lib/ast.mjs";
import { readCommonButtons } from "./lib/common-buttons.mjs";
import { SYMBOL_VERSIONS, dependencyProblems, tileUses } from "./lib/sdk-symbols.mjs";
import { checkSixColours } from "./lib/six-colours.mjs";
import { checkTileMeta, propsOf } from "./lib/tile-meta.mjs";

const MODULES = "src/components/modules";
/** Text a shopper reads: each one follows the Accessibility screen's font-size switch (rule 9). */
const TEXT_TAGS = new Set(["Text", "TextInput", "Animated.Text"]);
const CONTRACT = "src/core/providers";
const ALWAYS = new Set(["react", "react-native", "@/core/providers"]);
const LIVE_LAYER = new Set(["useLL", "useLLGroup", "useLLCats", "useLiveLayer"]);
/** What every product card takes, so Quick Add to Cart reaches it (§6.2 rule 15). */
const QUICK_ADD_PROPS = ["showQuickAdd", "onQuickAdd", "addingProductIds", "addToCartLabel", "soldOutLabel", "cartIcon"];
const isTestFile = (file) => /\.test\.tsx?$/.test(file);

const report = createReport();
const packageOf = (importPath) => (importPath.startsWith("@") ? importPath.split("/").slice(0, 2).join("/") : importPath.split("/")[0]);
const filesIn = (dir) =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesIn(`${dir}/${entry.name}`) : /\.(ts|tsx)$/.test(entry.name) ? [`${dir}/${entry.name}`] : [],
  );

function checkNoAny(sourceFile) {
  walk(sourceFile, (node) => {
    if (node.kind === ts.SyntaxKind.AnyKeyword) report.add(sourceFile, node, "`any` in a tile or the app contract: give it a type (`unknown` when it truly is unknown)");
  });
}

const tiles = fs.readdirSync(path.join(ROOT, MODULES), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
const appPackages = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).dependencies;
const symbolVersions = JSON.parse(fs.readFileSync(path.join(ROOT, SYMBOL_VERSIONS), "utf8"));
/** What each tile and its wiring use from the @tiledev packages, read with the TypeScript checker. */
const usesByTile = tileUses(tiles);

for (const tile of tiles) {
  const dir = `${MODULES}/${tile}`;
  const metaPath = path.join(ROOT, dir, "meta.json");
  let declaredRanges = {};
  if (!fs.existsSync(metaPath)) report.problems.push(`${dir}/meta.json  missing: the tile's record (name, description, categories, dependencies, liveLayer)`);
  else {
    const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    declaredRanges = meta.dependencies ?? {};
    for (const problem of checkTileMeta(tile, meta)) report.problems.push(`${dir}/meta.json  ${problem}`);
  }
  const props = propsOf(tile);
  if (props.has("onPressProduct")) {
    const missing = QUICK_ADD_PROPS.filter((prop) => !props.has(prop));
    if (missing.length) report.problems.push(`${dir}/index.tsx  draws product cards but doesn't offer Quick Add to Cart: add ${missing.join(", ")} (§6.2 rule 15)`);
  }
  for (const file of ["fixtures.ts", `${tile}.test.tsx`]) {
    if (!fs.existsSync(path.join(ROOT, dir, file))) report.problems.push(`${dir}/${file}  missing: every tile has fixtures and tests (§12)`);
  }
  const usedPackages = new Set();

  for (const file of filesIn(dir)) {
    if (isTestFile(file)) continue;
    const sourceFile = parse(file);
    for (const statement of sourceFile.statements) {
      if (!ts.isImportDeclaration(statement) && !(ts.isExportDeclaration(statement) && statement.moduleSpecifier)) continue;
      const importPath = statement.moduleSpecifier.text;
      if (importPath.startsWith(".")) {
        const target = path.relative(path.join(ROOT, dir), path.resolve(path.join(ROOT, path.dirname(file)), importPath));
        if (target.startsWith("..")) report.add(sourceFile, statement, `imports "${importPath}" from outside the tile: never another tile (rule 5)`);
        continue;
      }
      if (importPath === "@/components/modules" || importPath.startsWith("@/components/modules/")) {
        report.add(sourceFile, statement, `imports another tile ("${importPath}") (rule 5)`);
        continue;
      }
      if (ALWAYS.has(importPath) || importPath.startsWith("@tiledev/")) {
        if (importPath === "@/core/providers" && statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings)) {
          for (const element of statement.importClause.namedBindings.elements) {
            const imported = (element.propertyName ?? element.name).text;
            if (LIVE_LAYER.has(imported)) report.add(sourceFile, element, `${imported} in a tile: screens read the Live Layer, tiles get props (rule 3)`);
          }
        }
        if (importPath.startsWith("@tiledev/sdk-") && statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings)) {
          for (const element of statement.importClause.namedBindings.elements) {
            if (!element.isTypeOnly && !statement.importClause.isTypeOnly && (element.propertyName ?? element.name).text === "shopify") {
              report.add(sourceFile, element, "the SDK client in a tile: writes go through domain hooks (§6.1)");
            }
          }
        }
        continue;
      }
      if (importPath.startsWith("@/")) {
        report.add(sourceFile, statement, `imports app code "${importPath}": a tile may only import @/core/providers (rule 6)`);
        continue;
      }
      const packageName = packageOf(importPath);
      usedPackages.add(packageName);
      if (!(packageName in declaredRanges)) report.add(sourceFile, statement, `imports "${packageName}", which ${tile}/meta.json doesn't declare (rule 6)`);
    }

    walk(sourceFile, (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "fetch") {
        report.add(sourceFile, node, "fetch in a tile: data comes in as props, writes go through domain hooks (§6.1)");
      }
      if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && TEXT_TAGS.has(node.tagName.getText(sourceFile))) {
        const passed = node.attributes.properties.some(
          (attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText(sourceFile) === "allowFontScaling",
        );
        if (!passed) {
          report.add(sourceFile, node, `<${node.tagName.getText(sourceFile)}> without allowFontScaling: pass \`fontScaling\` from useTheme, so the text follows the font-size switch (§6.2 rule 9)`);
        }
      }
    });
    checkNoAny(sourceFile);
    checkSpacers(sourceFile, report);
  }

  // The wiring's imports count too: a drop writes the wiring into the app's screen, so a package (and the
  // version) only the wiring needs is declared here, e.g. a hook a newer sdk-shopify added (2026-10-19).
  const wiringPackages = new Set();
  const wiringPath = path.join(ROOT, dir, "wiring.json");
  if (fs.existsSync(wiringPath)) {
    for (const { from } of JSON.parse(fs.readFileSync(wiringPath, "utf8")).imports ?? []) {
      if (typeof from !== "string" || from.startsWith("@/") || from.startsWith(".") || ALWAYS.has(from)) continue;
      usedPackages.add(packageOf(from));
      if (!from.startsWith("@tiledev/")) wiringPackages.add(packageOf(from));
    }
  }
  // A @tiledev package counts as used wherever the tile or its wiring uses it: `useAnalytics` from
  // @/core/providers is sdk-analytics-apptile's. Each is declared at a version with all they use from it
  // (the audit of 2026-10-19).
  const { uses, problems: unreadableUses } = usesByTile.get(tile);
  for (const packageName of uses.keys()) usedPackages.add(packageName);
  for (const problem of [...unreadableUses, ...dependencyProblems({ declared: declaredRanges, uses, wiringPackages, appPackages, symbolVersions })]) {
    report.problems.push(`${dir}/${problem}`);
  }
  for (const packageName of Object.keys(declaredRanges)) {
    if (!usedPackages.has(packageName)) report.add(parse(`${dir}/index.tsx`), parse(`${dir}/index.tsx`), `${tile}/meta.json declares "${packageName}", which neither the tile nor its wiring uses`);
  }

  // Rule 1: the default export and the props type are named after the folder.
  const index = parse(`${dir}/index.tsx`);
  let defaultName = null;
  let propsExported = false;
  for (const statement of index.statements) {
    const exported = ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
    const isDefault = ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword);
    if (ts.isFunctionDeclaration(statement) && isDefault) defaultName = statement.name?.text ?? "(anonymous)";
    if (ts.isExportAssignment(statement) && !statement.isExportEquals) defaultName = ts.isIdentifier(statement.expression) ? statement.expression.text : "(expression)";
    if (exported && (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) && statement.name.text === `${tile}Props`) propsExported = true;
  }
  // Rule 13: the component's own `return <Modal …>` makes the tile a sheet and nothing else.
  for (const statement of index.statements) {
    const isDefault = ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword);
    if (!ts.isFunctionDeclaration(statement) || !isDefault || !statement.body) continue;
    const visit = (node) => {
      if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) return;
      if (ts.isReturnStatement(node) && node.expression) {
        let returned = node.expression;
        while (ts.isParenthesizedExpression(returned)) returned = returned.expression;
        const opening = ts.isJsxElement(returned) ? returned.openingElement : ts.isJsxSelfClosingElement(returned) ? returned : null;
        if (opening && opening.tagName.getText(index) === "Modal") {
          report.add(index, node, `${tile} is a sheet on its own (it returns a <Modal>): a sheet is part of the tile that opens it, or a page of its own (§6.2 rule 13)`);
        }
      }
      ts.forEachChild(node, visit);
    };
    ts.forEachChild(statement.body, visit);
  }
  if (defaultName !== tile) report.add(index, index.statements[0] ?? index, `${tile}/index.tsx must default-export a component named ${tile} (found ${defaultName ?? "none"}) (rule 1)`);
  if (!propsExported) report.add(index, index.statements[0] ?? index, `${tile}/index.tsx must export ${tile}Props (rule 1)`);
}

for (const file of filesIn(CONTRACT)) checkNoAny(parse(file));
// Code the Common Buttons reader can't follow: it would miss a prop they fill.
for (const problem of readCommonButtons().problems) report.problems.push(`${problem} (scripts/lib/common-buttons.mjs)`);
// Rule 19: the six colours, with the tiles still being converted listed.
const sixColours = checkSixColours();
report.problems.push(...sixColours.problems);
if (sixColours.summary) console.log(sixColours.summary);

report.exit("check-tiles");
