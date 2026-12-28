/**
 * Shared by scripts/check-screens.mjs and scripts/check-tiles.mjs: parsing with the TypeScript
 * compiler (no extra dependency), problem reporting, and the "no spacer Views" rule, which applies to
 * screens and tiles alike (docs/ARCHITECTURE.md §6.2 rule 11, §6.4).
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");

export function parse(file) {
  const text = fs.readFileSync(path.join(ROOT, file), "utf8");
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}

export function createReport() {
  const problems = [];
  return {
    problems,
    add(sourceFile, node, message) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
      problems.push(`${sourceFile.fileName}:${line + 1}  ${message}`);
    },
    exit(title) {
      if (problems.length === 0) {
        console.log(`${title}: ok`);
        return;
      }
      console.error(`${title}: ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
      for (const p of problems) console.error(`  ${p}`);
      process.exitCode = 1;
    },
  };
}

export function walk(node, visit) {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

export const tagName = (node) =>
  ts.isJsxElement(node) ? node.openingElement.tagName.getText() : ts.isJsxSelfClosingElement(node) ? node.tagName.getText() : null;

export const attributesOf = (node) =>
  (ts.isJsxElement(node) ? node.openingElement.attributes : node.attributes).properties;

/** A tile's name: words, then two digits (`ProductGrid01`). */
const TILE_NAME = /^[A-Z][A-Za-z]*\d{2}$/;

/**
 * Every tile the screens place, by its literal `llPath` (the first prop, §6.4): llPath → { tile, screen }.
 * Read from each `src/screens/<Name>/index.tsx`.
 */
export function tilePlacements() {
  const placed = new Map();
  for (const folder of fs.readdirSync(path.join(ROOT, "src/screens"))) {
    if (!fs.existsSync(path.join(ROOT, "src/screens", folder, "index.tsx"))) continue;
    const sourceFile = parse(`src/screens/${folder}/index.tsx`);
    walk(sourceFile, (node) => {
      const name = tagName(node);
      if (!name || !TILE_NAME.test(name)) return;
      const first = attributesOf(node)[0];
      if (!first || !ts.isJsxAttribute(first) || first.name.getText(sourceFile) !== "llPath") return;
      const value = ts.isStringLiteral(first.initializer) ? first.initializer.text : undefined;
      if (value) placed.set(value, { tile: name, screen: folder });
    });
  }
  return placed;
}

/** `StyleSheet.create({ name: { … } })` objects in the file, by sheet variable and style name. */
function styleSheets(sourceFile) {
  const sheets = new Map();
  walk(sourceFile, (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      node.initializer.expression.getText(sourceFile) === "StyleSheet.create" &&
      ts.isObjectLiteralExpression(node.initializer.arguments[0])
    ) {
      const styles = new Map();
      for (const prop of node.initializer.arguments[0].properties) {
        if (ts.isPropertyAssignment(prop) && ts.isObjectLiteralExpression(prop.initializer)) {
          styles.set(prop.name.getText(sourceFile), prop.initializer);
        }
      }
      sheets.set(node.name.text, styles);
    }
  });
  return sheets;
}

/** The style keys an expression sets, or null when they can't be known statically. */
function styleKeys(expression, sheets, sourceFile) {
  if (!expression) return new Set();
  if (ts.isParenthesizedExpression(expression)) return styleKeys(expression.expression, sheets, sourceFile);
  if (ts.isObjectLiteralExpression(expression)) {
    const keys = new Set();
    for (const prop of expression.properties) {
      if (!ts.isPropertyAssignment(prop) && !ts.isShorthandPropertyAssignment(prop)) return null;
      keys.add(prop.name.getText(sourceFile));
    }
    return keys;
  }
  if (ts.isPropertyAccessExpression(expression) && ts.isIdentifier(expression.expression)) {
    const style = sheets.get(expression.expression.text)?.get(expression.name.text);
    return style ? styleKeys(style, sheets, sourceFile) : null;
  }
  if (ts.isArrayLiteralExpression(expression)) {
    const keys = new Set();
    for (const element of expression.elements) {
      const elementKeys = styleKeys(element, sheets, sourceFile);
      if (elementKeys === null) return null;
      elementKeys.forEach((key) => keys.add(key));
    }
    return keys;
  }
  if (ts.isBinaryExpression(expression) && expression.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
    return styleKeys(expression.right, sheets, sourceFile);
  }
  if (ts.isConditionalExpression(expression)) {
    const trueKeys = styleKeys(expression.whenTrue, sheets, sourceFile);
    const falseKeys = styleKeys(expression.whenFalse, sheets, sourceFile);
    return trueKeys && falseKeys ? new Set([...trueKeys, ...falseKeys]) : null;
  }
  if (expression.kind === ts.SyntaxKind.NullKeyword || expression.kind === ts.SyntaxKind.UndefinedKeyword || expression.kind === ts.SyntaxKind.FalseKeyword) {
    return new Set();
  }
  return null;
}

/** Only sizing and placement: a View with nothing else is a gap, not an element. */
const SIZING = new Set([
  "height", "width", "minHeight", "minWidth", "maxHeight", "maxWidth",
  "flex", "flexGrow", "flexShrink", "flexBasis", "alignSelf",
  "margin", "marginTop", "marginBottom", "marginLeft", "marginRight", "marginHorizontal", "marginVertical",
]);
const HARMLESS_PROPS = new Set(["style", "key", "pointerEvents", "testID", "collapsable"]);

/**
 * No spacer Views: an empty, self-closing `<View>` whose style is only sizing (a height, a width, a
 * flex) is a gap or a divider in disguise. A View that draws something (a colour, a border) or holds
 * children is an element, and fine.
 */
export function checkSpacers(sourceFile, report) {
  const sheets = styleSheets(sourceFile);
  walk(sourceFile, (node) => {
    if (!ts.isJsxSelfClosingElement(node) || node.tagName.getText(sourceFile) !== "View") return;
    const attributes = node.attributes.properties;
    if (attributes.some((attribute) => !ts.isJsxAttribute(attribute) || !HARMLESS_PROPS.has(attribute.name.getText(sourceFile)))) return;
    const style = attributes.find((attribute) => attribute.name.getText(sourceFile) === "style");
    if (!style) return;
    const expression = style.initializer && ts.isJsxExpression(style.initializer) ? style.initializer.expression : undefined;
    const keys = styleKeys(expression, sheets, sourceFile);
    if (!keys || keys.size === 0) return;
    if ([...keys].every((key) => SIZING.has(key))) {
      report.add(sourceFile, node, `spacer View (style only ${[...keys].join(", ")}): use margin, padding or gap, or a border for a divider`);
    }
  });
}
