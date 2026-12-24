#!/usr/bin/env node
/**
 * Each tile's `wiring.json` (step 5 of the drag-and-drop work, 2026-10-16), from the way this app's screens
 * already wire it: what a dropped tile needs in a screen, in the three parts the Head of Engineering set,
 * plus the node:
 *
 *   imports     [{ from, names, types }]: what the code below uses, merged into the screen's imports
 *   rootLevel   statements at module scope
 *   classLevel  statements in the screen component's body, before its return: hooks, then handlers
 *   node        the tile's JSX, placed where it is dropped
 *
 * For a tile, the simplest of its places in the screens is sliced: the node, the `useLLGroup` line it
 * spreads (without the screen's defaults: a dropped tile's own fill what is unset), and every statement the
 * node needs, followed through the component body and the module, with each name's import. A name that
 * starts with `$` is replaced on drop: `$screen` and `$tile` are the instance's id (`shop`, `tile40`), and
 * each other `$name` is a name of this instance's own (its group, its data). A name without one is shared:
 * the screen's `nav` is reused, not declared twice.
 *
 *   node scripts/wiring-from-screens.mjs            writes src/components/modules/<Tile>/wiring.json
 *   node scripts/wiring-from-screens.mjs --check    exits 1 when a placed tile's wiring.json differs
 *   node scripts/wiring-from-screens.mjs --missing  writes only tiles that have none (an app's own tiles,
 *                                                   beside the base's copied ones)
 *
 * Tiles no screen places keep a hand-written wiring.json; check:tiles checks every one.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ROOT, parse } from "./lib/ast.mjs";
import { MODULES } from "./lib/tile-meta.mjs";

const TILE_NAME = /^[A-Z][A-Za-z]*\d{2}$/;
const GLOBALS = new Set(["undefined", "null", "Math", "JSON", "Number", "String", "Boolean", "Array", "Object", "Date", "Promise", "console", "true", "false"]);

/** Every name an expression or statement reads, minus the ones it declares inside itself (arrow params, locals). */
function namesRead(node, sourceFile) {
  const read = new Set();
  const declared = new Set();
  const visit = (current) => {
    if (ts.isParameter(current) || ts.isVariableDeclaration(current) || ts.isBindingElement(current)) {
      collectBound(current.name, declared);
    }
    if (ts.isIdentifier(current)) {
      const parent = current.parent;
      const isName =
        (ts.isPropertyAccessExpression(parent) && parent.name === current) ||
        (ts.isPropertyAssignment(parent) && parent.name === current) ||
        (ts.isJsxAttribute(parent) && parent.name === current) ||
        ((ts.isParameter(parent) || ts.isVariableDeclaration(parent) || ts.isBindingElement(parent)) && parent.name === current) ||
        (ts.isBindingElement(parent) && parent.propertyName === current) ||
        ts.isTypeReferenceNode(parent) ||
        ts.isQualifiedName(parent) ||
        (ts.isJsxOpeningElement(parent) || ts.isJsxSelfClosingElement(parent) || ts.isJsxClosingElement(parent));
      if (!isName) read.add(current.text);
      if (ts.isShorthandPropertyAssignment(parent)) read.add(current.text);
    }
    ts.forEachChild(current, visit);
  };
  visit(node);
  for (const name of declared) read.delete(name);
  return read;
}

function collectBound(name, into) {
  if (ts.isIdentifier(name)) into.add(name.text);
  else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
    for (const element of name.elements) if (ts.isBindingElement(element)) collectBound(element.name, into);
  }
}

/** The names a statement declares (`const a = …`, `const { a, b } = …`, `function a() {}`). */
function namesDeclared(statement) {
  const names = new Set();
  if (ts.isVariableStatement(statement)) for (const declaration of statement.declarationList.declarations) collectBound(declaration.name, names);
  if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement) || ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) && statement.name) {
    names.add(statement.name.text);
  }
  return names;
}

/** A screen's parts: its imports by name, its module statements, its component's body. */
function screenOf(file) {
  const sourceFile = parse(file);
  const imports = new Map();
  const moduleStatements = [];
  let component = null;
  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement) && statement.importClause) {
      const from = statement.moduleSpecifier.text;
      const clause = statement.importClause;
      if (clause.name) imports.set(clause.name.text, { from, name: "default", type: clause.isTypeOnly });
      if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const element of clause.namedBindings.elements) {
          imports.set(element.name.text, { from, name: (element.propertyName ?? element.name).text, type: clause.isTypeOnly || element.isTypeOnly });
        }
      }
      continue;
    }
    if (ts.isFunctionDeclaration(statement) && statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) component = statement;
    else if (!ts.isImportDeclaration(statement)) moduleStatements.push(statement);
  }
  const body = component?.body?.statements.filter((statement) => !ts.isReturnStatement(statement)) ?? [];
  return { sourceFile, imports, moduleStatements, body, component };
}

/** Each tile element the component returns: its tile, its llPath, the group it spreads, its other attributes. */
function placesIn(screen) {
  const places = [];
  const visit = (node) => {
    if ((ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && TILE_NAME.test(node.tagName.getText(screen.sourceFile))) {
      const tile = node.tagName.getText(screen.sourceFile);
      if (fs.existsSync(path.join(ROOT, MODULES, tile, "meta.json"))) places.push({ tile, element: node });
    }
    ts.forEachChild(node, visit);
  };
  if (screen.component) visit(screen.component);
  return places;
}

/** One place sliced into a wiring: the statements it needs, renamed for a drop. */
function wiringOf(screen, { tile, element }) {
  const { sourceFile } = screen;
  const attributes = element.attributes.properties;
  const groupSpread = attributes.find((attribute) => ts.isJsxSpreadAttribute(attribute) && ts.isIdentifier(attribute.expression));
  const group = groupSpread?.expression.text;
  const groupStatement = screen.body.find((statement) => namesDeclared(statement).has(group));
  if (!group || !groupStatement) return null;
  const groupCall = groupStatement.declarationList.declarations[0].initializer;
  const appSettings = groupCall.arguments[2];

  // What the node reads, then each statement that declares it, followed until nothing new is needed.
  const needed = new Set();
  for (const attribute of attributes) {
    if (attribute === groupSpread) continue;
    if (ts.isJsxAttribute(attribute) && attribute.name.getText(sourceFile) === "llPath") continue;
    for (const name of namesRead(attribute, sourceFile)) needed.add(name);
  }
  if (appSettings) for (const name of namesRead(appSettings, sourceFile)) needed.add(name);
  const bodyKept = new Set();
  const moduleKept = new Set();
  const importsKept = new Map();
  const queue = [...needed];
  const seen = new Set();
  while (queue.length) {
    const name = queue.shift();
    if (seen.has(name) || GLOBALS.has(name) || name === group) continue;
    seen.add(name);
    const bodyStatement = screen.body.find((statement) => namesDeclared(statement).has(name));
    if (bodyStatement) {
      bodyKept.add(bodyStatement);
      queue.push(...namesRead(bodyStatement, sourceFile));
      continue;
    }
    const moduleStatement = screen.moduleStatements.find((statement) => namesDeclared(statement).has(name));
    if (moduleStatement) {
      moduleKept.add(moduleStatement);
      queue.push(...namesRead(moduleStatement, sourceFile));
      continue;
    }
    if (screen.imports.has(name)) importsKept.set(name, screen.imports.get(name));
  }
  // Hooks run for what the node shows (`useFocusEffect(cart.viewed)`): body statements that declare
  // nothing and read only what is kept.
  const keptNames = new Set([...bodyKept].flatMap((statement) => [...namesDeclared(statement)]));
  for (const statement of screen.body) {
    if (!ts.isExpressionStatement(statement)) continue;
    const reads = [...namesRead(statement, sourceFile)].filter((name) => !GLOBALS.has(name));
    const local = reads.filter((name) => screen.body.some((s) => namesDeclared(s).has(name)));
    if (local.length && local.every((name) => keptNames.has(name))) {
      bodyKept.add(statement);
      for (const name of reads) if (screen.imports.has(name)) importsKept.set(name, screen.imports.get(name));
    }
  }
  // Types the kept code names: imported (`NavigationProp<ParamListBase>`) or the screen's own
  // (`type OrderRoute = RouteProp<…>`), followed until every one is in.
  const typeQueue = [...moduleKept, ...bodyKept];
  const typesSeen = new Set();
  while (typeQueue.length) {
    const statement = typeQueue.shift();
    const visitTypes = (node) => {
      if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName) && !typesSeen.has(node.typeName.text)) {
        const name = node.typeName.text;
        typesSeen.add(name);
        if (screen.imports.has(name)) importsKept.set(name, screen.imports.get(name));
        const declaration = screen.moduleStatements.find((candidate) => namesDeclared(candidate).has(name));
        if (declaration && !moduleKept.has(declaration)) {
          moduleKept.add(declaration);
          typeQueue.push(declaration);
        }
      }
      ts.forEachChild(node, visitTypes);
    };
    visitTypes(statement);
    // A kept type alias can read values too (`typeof X`), and those need their imports.
    for (const name of namesRead(statement, sourceFile)) if (screen.imports.has(name)) importsKept.set(name, screen.imports.get(name));
  }

  // A name is this instance's own when its value follows from the group: renamed `$name` on drop.
  const own = new Set([group]);
  for (const statement of screen.body) {
    if (!bodyKept.has(statement)) continue;
    const declared = namesDeclared(statement);
    if (declared.size && [...namesRead(statement, sourceFile)].some((name) => own.has(name))) for (const name of declared) own.add(name);
  }
  const placeholder = (name) => (name === group ? "$group" : `$${name}`);
  // Code as it reads at the left margin: the screen's indentation taken off its continuation lines.
  const dedent = (text) => {
    const lines = text.split("\n");
    const indents = lines.slice(1).filter((line) => line.trim()).map((line) => line.match(/^ */)[0].length);
    const cut = indents.length ? Math.min(...indents) : 0;
    const closing = lines.length > 1 && /^\s*\/?>$/.test(lines[lines.length - 1]) ? 0 : 2;
    return lines.map((line, index) => (index === 0 ? line : " ".repeat(index === lines.length - 1 && closing === 0 ? 0 : 2) + line.slice(cut))).join("\n");
  };
  const rename = (node) => {
    let text = node.getText(sourceFile);
    const start = node.getStart(sourceFile);
    const edits = [];
    const visit = (current) => {
      if (ts.isIdentifier(current) && own.has(current.text)) {
        const parent = current.parent;
        const isPropertyName = (ts.isPropertyAccessExpression(parent) && parent.name === current) || (ts.isPropertyAssignment(parent) && parent.name === current) || (ts.isJsxAttribute(parent) && parent.name === current) || (ts.isBindingElement(parent) && parent.propertyName === current);
        // `{ columns }` (taking a key, or giving one) keeps the key: `{ columns: $columns }`.
        const keepsKey = (ts.isBindingElement(parent) && !parent.propertyName && parent.name === current && ts.isObjectBindingPattern(parent.parent)) || ts.isShorthandPropertyAssignment(parent);
        if (!isPropertyName) edits.push([current.getStart(sourceFile) - start, current.getEnd() - start, keepsKey ? `${current.text}: ${placeholder(current.text)}` : placeholder(current.text)]);
      }
      ts.forEachChild(current, visit);
    };
    visit(node);
    for (const [from, to, replacement] of edits.sort((a, b) => b[0] - a[0])) text = text.slice(0, from) + replacement + text.slice(to);
    return dedent(text);
  };

  const groupLine = `const $group = useLLGroup<${tile}Props>(["$screen", "$tile"]${appSettings ? `, undefined, ${rename(appSettings)}` : ""});`;
  const classLevel = [];
  for (const statement of screen.body) {
    if (statement === groupStatement) classLevel.push(groupLine);
    else if (bodyKept.has(statement)) classLevel.push(rename(statement));
  }
  const rootLevel = screen.moduleStatements.filter((statement) => moduleKept.has(statement)).map((statement) => statement.getText(sourceFile));

  // The node, self-closing (a tile that holds tiles, a grid's heading, is dropped empty): llPath as the
  // instance's id, the group as `$group`, every other attribute as the screen writes it.
  const attributeTexts = attributes.map((attribute) =>
    ts.isJsxAttribute(attribute) && attribute.name.getText(sourceFile) === "llPath" ? 'llPath="$screen.$tile"' : rename(attribute),
  );
  const oneLine = `<${tile} ${attributeTexts.join(" ")} />`;
  const node = oneLine.length <= 110 && !oneLine.includes("\n") ? oneLine : `<${tile}\n  ${attributeTexts.map((text) => text.split("\n").join("\n  ")).join("\n  ")}\n/>`;

  importsKept.set("useLLGroup", { from: "@/core/providers", name: "useLLGroup", type: false });
  importsKept.set(tile, { from: "@/components/modules", name: tile, type: false });
  importsKept.set(`${tile}Props`, { from: "@/components/modules", name: `${tile}Props`, type: true });
  const byModule = new Map();
  for (const [local, { from, name, type }] of importsKept) {
    const entry = byModule.get(from) ?? { from, names: [], types: [] };
    const spelled = name === local ? name : name === "default" ? `default as ${local}` : `${name} as ${local}`;
    (type ? entry.types : entry.names).push(spelled);
    byModule.set(from, entry);
  }
  const imports = [...byModule.values()]
    .map((entry) => ({ from: entry.from, ...(entry.names.length ? { names: entry.names.sort() } : {}), ...(entry.types.length ? { types: entry.types.sort() } : {}) }))
    .sort((a, b) => a.from.localeCompare(b.from));
  // Configured by its own fields: some kept statement reads the group (its collection, its show).
  const selfConfigured = classLevel.some((line) => line !== groupLine && line.includes("$group"));
  return { wiring: { imports, rootLevel, classLevel, node }, selfConfigured };
}

/**
 * Tiles whose Store wiring stays hand-written, because the place this would pick isn't the tile's own kind
 * of screen (2026-10-21):
 * - TextBlock01: its one place is the Article page's byline (the article's title and date, from
 *   `useArticle`); dropped, it is a heading and words with the brand logo.
 * - ReplayHeader01: the Clips page borrows it (its own page model's header), but it is the Replay screen's
 *   header, wired to `useReplayPage`.
 * - ImageBanner01 (2026-10-27): its one place is the Article page's photo (the article's picture, from
 *   `useArticle`); dropped, it is a banner of the PM's picture that opens its collection, product or page,
 *   wired as ImageBanner02 is.
 * - MenuAccordion01 (fleet-lift-2 story 24): its one place is the Menu drawer, a modal whose opens replace
 *   it; dropped on a page, its opens navigate, as Account's links do.
 */
// CollectionHeader01 (ENG-1244, 2026-12-23): its places read the grid beside it, and slicing Home's copied
// Home's grid (`["home", "tile2"]`) into every dropped screen. Hand-written, it names what it reads from that
// grid in `sibling` and the dashboard binds it to the grid on the screen it lands on.
// FreeShippingBar01 (fleet-lift-2 story 26): the Cart's slice imports its own `./freeShipping` and the window's render
// prop, which no dropped screen has; its wiring is the plain one.
const HAND_WRITTEN = new Set(["TextBlock01", "ReplayHeader01", "ImageBanner01", "MenuAccordion01", "FreeShippingBar01", "CollectionHeader01"]);

const wirings = new Map();
for (const folder of fs.readdirSync(path.join(ROOT, "src/screens")).sort()) {
  const file = `src/screens/${folder}/index.tsx`;
  if (!fs.existsSync(path.join(ROOT, file))) continue;
  const screen = screenOf(file);
  for (const place of placesIn(screen)) {
    if (HAND_WRITTEN.has(place.tile)) continue;
    const sliced = wiringOf(screen, place);
    if (!sliced) continue;
    const { wiring, selfConfigured } = sliced;
    // The tile's wiring: a place that takes its data from the tile's own fields (a dropped grid shows the
    // collection its PM picks), then the simplest.
    const rank = [selfConfigured ? 0 : 1, JSON.stringify(wiring).length];
    const best = wirings.get(place.tile);
    if (!best || rank[0] < best.rank[0] || (rank[0] === best.rank[0] && rank[1] < best.rank[1])) wirings.set(place.tile, { wiring, rank, from: folder });
  }
}

const check = process.argv.includes("--check");
const missingOnly = process.argv.includes("--missing");
const differ = [];
for (const [tile, { wiring, from }] of [...wirings].sort()) {
  const file = path.join(ROOT, MODULES, tile, "wiring.json");
  if (missingOnly && fs.existsSync(file)) {
    wirings.delete(tile);
    continue;
  }
  const out = JSON.stringify(wiring, null, 2) + "\n";
  if (check) {
    if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== out) differ.push(`${tile} (from ${from})`);
  } else fs.writeFileSync(file, out);
}
if (check) {
  if (differ.length) {
    console.error(`wiring.json differs from the screens for: ${differ.join(", ")} — run: node scripts/wiring-from-screens.mjs`);
    process.exit(1);
  }
  console.log(`wiring.json matches the screens for ${wirings.size} tiles`);
} else console.log(`wrote wiring.json for ${wirings.size} tiles: ${[...wirings].map(([tile, { from }]) => `${tile} ← ${from}`).join(", ")}`);
