#!/usr/bin/env node
/**
 * The screens' Live Layer defaults as Live Layer data (step 4 of the drag-and-drop work, 2026-10-16): an
 * app's own values move from its screens (`useLLGroup(path, DEFAULTS)`) into its published Live Layer
 * (docs/ARCHITECTURE.md §7.4), so each tile instance's DEFAULTS become `{ [screen]: { [tile]: values } }`,
 * the config the dashboard publishes for the base layer (category "").
 *
 * Values are read from the source, not run: object and array literals, spreads, constants in the same
 * file or imported (an app.json import included), template strings over those, `as`/`satisfies`. Only the
 * tile's Live Layer fields (its meta.json) move; any other prop stays in the screen's code, and anything
 * that can't be read is listed rather than guessed.
 *
 *   node scripts/live-layer-from-screens.mjs --out <file>    writes the config and prints what stays in code
 *
 * It publishes nothing: publishing an app's Live Layer is the dashboard's, and asked for first.
 *
 * The base's own screens carry only neutral words since 2026-10-19 (ENG-928; check:screens refuses
 * anything else), so on the base this writes just those: it is for an app copied from the base before then. Leave out of what you
 * publish the values its screens read from app.json (the store's name, its policy pages): published, they
 * would stop app.json taking effect (docs/00-platform-context.md, "Moving a screen's defaults").
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ROOT, attributesOf, parse, tagName, walk } from "./lib/ast.mjs";
import { MODULES, readTileMeta } from "./lib/tile-meta.mjs";

const out = process.argv[process.argv.indexOf("--out") + 1];
if (!process.argv.includes("--out") || !out) {
  console.error("usage: node scripts/live-layer-from-screens.mjs --out <file>");
  process.exit(1);
}

class Unreadable extends Error {}

/** A module's top-level constants (destructured ones too) and its imports, read once. */
const modules = new Map();
function moduleOf(file) {
  if (modules.has(file)) return modules.get(file);
  const relative = path.relative(ROOT, file);
  if (file.endsWith(".json")) {
    const json = { json: JSON.parse(fs.readFileSync(file, "utf8")) };
    modules.set(file, json);
    return json;
  }
  const sourceFile = parse(relative);
  const constants = new Map();
  const imports = new Map();
  for (const statement of sourceFile.statements) {
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && declaration.initializer) constants.set(declaration.name.text, { expression: declaration.initializer });
        if (ts.isObjectBindingPattern(declaration.name) && declaration.initializer) {
          for (const element of declaration.name.elements) {
            const key = (element.propertyName ?? element.name).getText(sourceFile);
            if (ts.isIdentifier(element.name)) constants.set(element.name.text, { from: declaration.initializer, key });
          }
        }
      }
    }
    if (ts.isImportDeclaration(statement) && statement.importClause && !statement.importClause.isTypeOnly) {
      const target = resolveImport(file, statement.moduleSpecifier.text);
      if (!target) continue;
      if (statement.importClause.name) imports.set(statement.importClause.name.text, { file: target, name: "default" });
      const bindings = statement.importClause.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) imports.set(element.name.text, { file: target, name: (element.propertyName ?? element.name).text });
      }
    }
  }
  const record = { sourceFile, constants, imports };
  modules.set(file, record);
  return record;
}

/** A relative or `@/` import to a file in this app; null for a package. */
function resolveImport(fromFile, specifier) {
  const base = specifier.startsWith("@/") ? path.join(ROOT, "src", specifier.slice(2)) : specifier.startsWith(".") ? path.resolve(path.dirname(fromFile), specifier) : null;
  if (!base) return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}.json`, path.join(base, "index.ts"), path.join(base, "index.tsx")]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/** A name's value in a module: its constant, or what it imports. */
function valueOfName(file, name, seen = new Set()) {
  const key = `${file}#${name}`;
  if (seen.has(key)) throw new Unreadable(`${name} refers to itself`);
  seen.add(key);
  const module = moduleOf(file);
  if (module.json) {
    if (name === "default") return module.json;
    throw new Unreadable(`${name} in ${path.relative(ROOT, file)}`);
  }
  const constant = module.constants.get(name);
  if (constant?.expression) return valueOf(constant.expression, file, seen);
  if (constant?.from) return propertyOf(valueOf(constant.from, file, seen), constant.key);
  const imported = module.imports.get(name);
  if (imported) return valueOfName(imported.file, imported.name, seen);
  throw new Unreadable(`${name} (not a constant of ${path.relative(ROOT, file)})`);
}

function propertyOf(object, key) {
  if (object == null || typeof object !== "object") throw new Unreadable(`.${key} of a value that isn't an object`);
  return object[key];
}

/** An expression's value, read from the source. */
function valueOf(expression, file, seen = new Set()) {
  const module = moduleOf(file);
  const text = () => expression.getText(module.sourceFile);
  if (ts.isParenthesizedExpression(expression) || ts.isAsExpression(expression) || ts.isSatisfiesExpression(expression) || ts.isNonNullExpression(expression) || ts.isTypeAssertionExpression(expression)) {
    return valueOf(expression.expression, file, seen);
  }
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) return expression.text;
  if (ts.isNumericLiteral(expression)) return Number(expression.text);
  if (expression.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (expression.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (expression.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isIdentifier(expression) && expression.text === "undefined") return undefined;
  if (ts.isPrefixUnaryExpression(expression) && expression.operator === ts.SyntaxKind.MinusToken) return -valueOf(expression.operand, file, seen);
  // Plain arithmetic over numbers (a photo's shape written as `480 / 697`).
  if (ts.isBinaryExpression(expression)) {
    const left = valueOf(expression.left, file, seen);
    const right = valueOf(expression.right, file, seen);
    if (typeof left !== "number" || typeof right !== "number") throw new Unreadable(text());
    switch (expression.operatorToken.kind) {
      case ts.SyntaxKind.PlusToken: return left + right;
      case ts.SyntaxKind.MinusToken: return left - right;
      case ts.SyntaxKind.AsteriskToken: return left * right;
      case ts.SyntaxKind.SlashToken: return left / right;
      default: throw new Unreadable(text());
    }
  }
  if (ts.isTemplateExpression(expression)) {
    let result = expression.head.text;
    for (const span of expression.templateSpans) {
      const part = valueOf(span.expression, file, seen);
      if (typeof part !== "string" && typeof part !== "number") throw new Unreadable(text());
      result += String(part) + span.literal.text;
    }
    return result;
  }
  if (ts.isArrayLiteralExpression(expression)) {
    return expression.elements.flatMap((element) => (ts.isSpreadElement(element) ? valueOf(element.expression, file, seen) : [valueOf(element, file, seen)]));
  }
  if (ts.isObjectLiteralExpression(expression)) {
    const result = {};
    for (const property of expression.properties) {
      if (ts.isSpreadAssignment(property)) Object.assign(result, valueOf(property.expression, file, seen));
      else if (ts.isPropertyAssignment(property) && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) {
        result[property.name.text] = valueOf(property.initializer, file, seen);
      } else if (ts.isShorthandPropertyAssignment(property)) result[property.name.text] = valueOfName(file, property.name.text, new Set(seen));
      else throw new Unreadable(property.getText(module.sourceFile));
    }
    return result;
  }
  if (ts.isIdentifier(expression)) return valueOfName(file, expression.text, new Set(seen));
  if (ts.isPropertyAccessExpression(expression)) return propertyOf(valueOf(expression.expression, file, seen), expression.name.text);
  if (ts.isElementAccessExpression(expression) && ts.isStringLiteral(expression.argumentExpression)) {
    return propertyOf(valueOf(expression.expression, file, seen), expression.argumentExpression.text);
  }
  throw new Unreadable(text());
}

/** A tile's Live Layer field props, from its meta.json. */
const fieldsOf = (tile) => {
  const props = new Set();
  for (const section of Object.values(readTileMeta(tile).liveLayer ?? {})) {
    for (const group of ["basic", "settings", "style"]) for (const field of section[group] ?? []) props.add(field.prop);
  }
  return props;
};

const config = {};
const keptInCode = [];
const unreadable = [];
let instances = 0;
const screensDir = path.join(ROOT, "src/screens");
for (const folder of fs.readdirSync(screensDir).sort()) {
  const file = path.join(screensDir, folder, "index.tsx");
  if (!fs.existsSync(file)) continue;
  const { sourceFile } = moduleOf(file);
  // Each `const x = useLLGroup([screen, tile], DEFAULTS?, …)`, then the tile that spreads `x`.
  const groups = new Map();
  walk(sourceFile, (node) => {
    if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name) || !node.initializer || !ts.isCallExpression(node.initializer)) return;
    if (node.initializer.expression.getText(sourceFile) !== "useLLGroup") return;
    const [pathArgument, defaults] = node.initializer.arguments;
    if (!pathArgument || !ts.isArrayLiteralExpression(pathArgument)) return;
    const segments = pathArgument.elements.map((element) => (ts.isStringLiteral(element) ? element.text : null));
    if (segments.length !== 2 || segments.includes(null)) return;
    groups.set(node.name.text, { segments, defaults });
  });
  walk(sourceFile, (node) => {
    const tile = tagName(node);
    if (!tile || !fs.existsSync(path.join(ROOT, MODULES, tile, "meta.json"))) return;
    const spread = attributesOf(node).find((attribute) => ts.isJsxSpreadAttribute(attribute) && ts.isIdentifier(attribute.expression));
    const group = spread && groups.get(spread.expression.text);
    if (!group?.defaults || (ts.isIdentifier(group.defaults) && group.defaults.text === "undefined")) return;
    const [screen, tileId] = group.segments;
    const where = `${screen}.${tileId} (${tile})`;
    instances += 1;
    let values;
    try {
      values = valueOf(group.defaults, file);
    } catch (error) {
      if (!(error instanceof Unreadable)) throw error;
      unreadable.push(`${where}: ${error.message}`);
      return;
    }
    const fields = fieldsOf(tile);
    const moved = {};
    for (const [prop, value] of Object.entries(values ?? {})) {
      if (value === undefined) continue;
      if (fields.has(prop)) moved[prop] = value;
      else keptInCode.push(`${where}: ${prop} (not a Live Layer field)`);
    }
    if (Object.keys(moved).length) ((config[screen] ??= {})[tileId] = moved);
  });
}

fs.writeFileSync(out, JSON.stringify(config, null, 2) + "\n");
const values = Object.values(config).flatMap((screen) => Object.values(screen)).reduce((total, tile) => total + Object.keys(tile).length, 0);
console.log(`${instances} tile instances with defaults: ${values} values in ${Object.values(config).reduce((n, s) => n + Object.keys(s).length, 0)} instances → ${out}`);
if (keptInCode.length) console.log(`\nStay in the screens' code (${keptInCode.length}):\n  ${keptInCode.join("\n  ")}`);
if (unreadable.length) console.log(`\nCouldn't be read (${unreadable.length}), to move by hand:\n  ${unreadable.join("\n  ")}`);
