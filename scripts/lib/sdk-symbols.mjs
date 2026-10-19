/**
 * What each tile uses from the @tiledev packages, and since which version each package has it
 * (docs/ARCHITECTURE.md §6.2 rule 6; the tile dependencies audit, 2026-10-19). A drop writes a tile and
 * its wiring into an app that may be on an older SDK, so a tile's `meta.json` declares, for each package,
 * a version that has everything the tile and its wiring use.
 *
 * What a tile uses is read with the TypeScript checker, from the tile's own files (not its tests) and
 * from a screen built from its wiring (scripts/lib/wired-screen.mjs, as check:wiring builds it). Each use
 * is named as the package's own files name it:
 * - an export, by the name it is imported by: `useStoreCreditPage`, `formatMoney`, `Product`;
 * - a member, by the names of what holds it and its own, joined by dots: a field read
 *   (`StoreCreditPage.retry`), an option passed (`UseProductPageOptions.parseDescription`), a prop set
 *   on a package's component (`LiveVideoTargetProps.autoPip`), and an argument by its place (`useSignIn(1)`).
 * A member the tile's own types declare too (`OptionValueState & { preorder?: boolean }`) still
 * typechecks on a version without it, so it is "better on newer": listed, but it sets no minimum.
 *
 * scripts/sdk-symbol-versions.mjs reads every published version of each package and writes, for each
 * name the tiles use, the version since which every release has it: scripts/lib/sdk-symbol-versions.json.
 * check:tiles holds each tile's declared version to it.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ROOT } from "./ast.mjs";
import { MODULES, tileNames } from "./tile-meta.mjs";
import { screenFrom } from "./wired-screen.mjs";

export const SYMBOL_VERSIONS = "scripts/lib/sdk-symbol-versions.json";

/** "@tiledev/sdk-shopify" for an import of that package or of a file inside it; null for any other. */
export const tiledevPackageOf = (importPath) => importPath.match(/^(@tiledev\/[^/]+)(\/|$)/)?.[1] ?? null;

/** The @tiledev package a file belongs to, from where it sits in node_modules; null for any other file. */
const packageOfFile = (fileName) => fileName.match(/\/node_modules\/(@tiledev\/[^/]+)\//)?.[1] ?? null;
const isAppFile = (fileName) => !fileName.includes("/node_modules/");

/** Declarations a tile can use as a member: fields, methods, props, arguments, an enum's values. */
const MEMBER_KINDS = new Set([
  ts.SyntaxKind.PropertySignature,
  ts.SyntaxKind.PropertyDeclaration,
  ts.SyntaxKind.MethodSignature,
  ts.SyntaxKind.MethodDeclaration,
  ts.SyntaxKind.GetAccessor,
  ts.SyntaxKind.SetAccessor,
  ts.SyntaxKind.Parameter,
  ts.SyntaxKind.EnumMember,
]);
/** Declarations whose name is part of a member's name. Anything else around it (a `{ … }` type, a union) adds nothing. */
const HOLDER_KINDS = new Set([
  ...MEMBER_KINDS,
  ts.SyntaxKind.InterfaceDeclaration,
  ts.SyntaxKind.TypeAliasDeclaration,
  ts.SyntaxKind.ClassDeclaration,
  ts.SyntaxKind.FunctionDeclaration,
  ts.SyntaxKind.VariableDeclaration,
  ts.SyntaxKind.EnumDeclaration,
]);

/** A declaration's part of a member's name: its name, `(2)` for a second argument, "" for none, null for a computed name. */
function partOf(node) {
  if (!HOLDER_KINDS.has(node.kind)) return "";
  if (ts.isParameter(node)) return `(${node.parent.parameters.indexOf(node) + 1})`;
  const { name } = node;
  if (name && (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name) || ts.isPrivateIdentifier(name))) return name.text;
  return null;
}

/**
 * A member's name, the same in the installed package and in every published version of it:
 * `StoreCreditPage.retry`, `UseProductPageOptions.recommendations.enabled`, `useSignIn(1)`. Null for a
 * declaration that isn't a member, has a computed name, or isn't held by anything named.
 */
export function memberName(declaration) {
  if (!MEMBER_KINDS.has(declaration.kind)) return null;
  const parts = [];
  for (let node = declaration; node && !ts.isSourceFile(node); node = node.parent) {
    const part = partOf(node);
    if (part === null) return null;
    if (part) parts.unshift(part);
  }
  if (parts.length < 2) return null;
  return parts.reduce((name, part) => (part.startsWith("(") ? `${name}${part}` : `${name}.${part}`));
}

/** Every member some type files declare: a published release's, read by scripts/sdk-symbol-versions.mjs. */
export function membersDeclaredIn(sourceFiles) {
  const members = new Set();
  const visit = (node) => {
    const name = memberName(node);
    if (name) members.add(name);
    ts.forEachChild(node, visit);
  };
  for (const sourceFile of sourceFiles) visit(sourceFile);
  return members;
}

/** The names a package's main entry exports, from a program over that entry. */
export function exportsOf(program, entryFile) {
  const checker = program.getTypeChecker();
  const moduleSymbol = checker.getSymbolAtLocation(program.getSourceFile(entryFile));
  return new Set(moduleSymbol ? checker.getExportsOfModule(moduleSymbol).map((symbol) => symbol.name) : []);
}

const isTestFile = (file) => /\.test\.tsx?$/.test(file);
const tileFiles = (dir) =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? tileFiles(`${dir}/${entry.name}`) : /\.(ts|tsx)$/.test(entry.name) && !isTestFile(entry.name) ? [`${dir}/${entry.name}`] : [],
  );
const readWiring = (tile) => {
  const file = path.join(ROOT, MODULES, tile, "wiring.json");
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
};
const wiredScreenPath = (tile) => path.join(ROOT, ".tile-uses", `Wired${tile}.tsx`);

/** A program over the tiles' files and a screen built from each wiring, those screens held in memory. */
function programFor(tiles) {
  const config = ts.getParsedCommandLineOfConfigFile(path.join(ROOT, "tsconfig.json"), {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} });
  const options = { ...config.options, noEmit: true };
  const screens = new Map();
  for (const tile of tiles) {
    const wiring = readWiring(tile);
    if (Array.isArray(wiring?.imports) && Array.isArray(wiring.rootLevel) && Array.isArray(wiring.classLevel) && typeof wiring.node === "string") {
      screens.set(wiredScreenPath(tile), screenFrom(tile, wiring));
    }
  }
  const host = ts.createCompilerHost(options, true);
  const { fileExists, readFile, getSourceFile } = host;
  host.fileExists = (file) => screens.has(file) || fileExists.call(host, file);
  host.readFile = (file) => screens.get(file) ?? readFile.call(host, file);
  host.getSourceFile = (file, languageVersion, ...rest) =>
    screens.has(file) ? ts.createSourceFile(file, screens.get(file), languageVersion, true, ts.ScriptKind.TSX) : getSourceFile.call(host, file, languageVersion, ...rest);
  const globals = config.fileNames.filter((file) => file.endsWith(".d.ts") && isAppFile(file));
  const files = tiles.flatMap((tile) => tileFiles(`${MODULES}/${tile}`)).map((file) => path.join(ROOT, file));
  return ts.createProgram({ rootNames: [...globals, ...files, ...screens.keys()], options, host });
}

/**
 * What each tile uses from the @tiledev packages, from its own files and its wiring:
 * tile → { uses: package → name → { required, where }, problems }. `required` is false for a member the
 * tile's own types declare too; `where` is the first place it's used ("index.tsx:12", "wiring.json").
 * A problem is a use this can't name: a whole package imported as one object, or a file inside a package.
 */
export function tileUses(tiles = tileNames()) {
  const program = programFor(tiles);
  const checker = program.getTypeChecker();
  const result = new Map();

  for (const tile of tiles) {
    const uses = new Map();
    const problems = [];
    const add = (packageName, name, required, where) => {
      const names = uses.get(packageName) ?? new Map();
      uses.set(packageName, names);
      const known = names.get(name);
      if (!known) names.set(name, { required, where });
      else if (required && !known.required) names.set(name, { required, where });
    };
    const addImport = (from, names, where) => {
      const packageName = tiledevPackageOf(from);
      if (!packageName) return;
      if (from !== packageName) {
        problems.push(`${where}  imports "${from}": import from the package's main entry, "${packageName}"`);
        return;
      }
      for (const name of names) add(packageName, name, true, where);
    };
    const addSymbol = (symbol, where) => {
      const declarations = symbol?.declarations ?? [];
      const required = !declarations.some((declaration) => isAppFile(declaration.getSourceFile().fileName));
      for (const declaration of declarations) {
        const packageName = packageOfFile(declaration.getSourceFile().fileName);
        const name = packageName && memberName(declaration);
        if (name) add(packageName, name, required, where);
      }
    };

    const read = (sourceFile, label) => {
      const whereOf = (node) => (label ?? `${path.relative(path.join(ROOT, MODULES, tile), sourceFile.fileName)}:${sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1}`);
      const visit = (node) => {
        if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
          const clause = ts.isImportDeclaration(node) ? node.importClause : null;
          const bindings = ts.isImportDeclaration(node) ? clause?.namedBindings : node.exportClause;
          if (bindings && (ts.isNamespaceImport(bindings) || ts.isNamespaceExport(bindings))) {
            if (tiledevPackageOf(node.moduleSpecifier.text)) problems.push(`${whereOf(node)}  imports all of "${node.moduleSpecifier.text}" as one object: import the names it uses`);
          } else {
            const names = [...(clause?.name ? ["default"] : []), ...(bindings?.elements ?? []).map((element) => (element.propertyName ?? element.name).text)];
            addImport(node.moduleSpecifier.text, names, whereOf(node));
          }
          return;
        }
        // A field read or a prop set: `credit.retry`, `<Image priority …>`.
        if (ts.isIdentifier(node)) {
          const symbol = checker.getSymbolAtLocation(node);
          if (symbol && !(symbol.flags & ts.SymbolFlags.Alias)) addSymbol(symbol, whereOf(node));
        }
        // An option passed, `useProductPage(handle, { parseDescription })`, or a prop set, `<LiveVideoTarget autoPip />`.
        if (ts.isObjectLiteralExpression(node) || ts.isJsxAttributes(node)) {
          const contextual = checker.getContextualType(node);
          for (const element of contextual ? node.properties : []) {
            if (!element.name || !(ts.isIdentifier(element.name) || ts.isStringLiteral(element.name))) continue;
            for (const type of contextual.isUnion() ? contextual.types : [contextual]) {
              addSymbol(checker.getPropertyOfType(checker.getApparentType(type), element.name.text), whereOf(element));
            }
          }
        }
        // A field taken apart: `const { shown, purchase } = productPage`.
        if (ts.isBindingElement(node) && ts.isObjectBindingPattern(node.parent)) {
          const property = node.propertyName ?? node.name;
          if (ts.isIdentifier(property) || ts.isStringLiteral(property)) {
            addSymbol(checker.getPropertyOfType(checker.getTypeAtLocation(node.parent), property.text), whereOf(node));
          }
        }
        // An argument, by its place: a second argument a newer version added.
        if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
          const declaration = checker.getResolvedSignature(node)?.getDeclaration();
          const packageName = declaration && packageOfFile(declaration.getSourceFile().fileName);
          const parameters = packageName ? declaration.parameters ?? [] : [];
          (node.arguments ?? []).forEach((_, index) => {
            const parameter = parameters[Math.min(index, parameters.length - 1)];
            const name = parameter && memberName(parameter);
            if (name) add(packageName, name, true, whereOf(node));
          });
        }
        ts.forEachChild(node, visit);
      };
      visit(sourceFile);
    };

    for (const file of tileFiles(`${MODULES}/${tile}`)) read(program.getSourceFile(path.join(ROOT, file)));
    // The screen's imports are the wiring's own, one line each.
    const screen = program.getSourceFile(wiredScreenPath(tile));
    if (screen) read(screen, "wiring.json");
    result.set(tile, { uses, problems });
  }
  return result;
}

/** The lowest version a declared range allows: "^0.17.0", "~5.6.0", "0.5.1" → "0.17.0"; null when it can't be read. */
export function lowestVersion(range) {
  const match = /^\s*(?:\^|~|>=|=)?\s*v?(\d+\.\d+\.\d+)\s*$/.exec(range ?? "");
  return match ? match[1] : null;
}

/** Below 0, 0 or above 0 as version `a` is older than, the same as or newer than `b` ("0.9.1" before "0.10.0"). */
export function compareVersions(a, b) {
  const [left, right] = [a, b].map((version) => version.split(".").map(Number));
  for (let part = 0; part < 3; part++) if (left[part] !== right[part]) return left[part] - right[part];
  return 0;
}

/**
 * The oldest release from which every later one has `name`, counting back from the newest that has it:
 * releases is [{ version, names }], oldest first. Null when none has it. A name dropped and added again
 * counts from when it came back.
 */
export function sinceVersion(releases, name) {
  let first = null;
  for (const release of [...releases].reverse()) {
    if (release.names.has(name)) first = release.version;
    else if (first) break;
  }
  return first;
}

/**
 * What's wrong with a tile's `dependencies` (§6.2 rule 6), as messages, each starting with the file it's
 * about ("meta.json", "index.tsx:3", "wiring.json"):
 * - every @tiledev package the tile or its wiring uses is declared, from a version that has everything
 *   they use (`symbolVersions`) and no newer than this app's own (a drop never raises an app further
 *   than the tile needs);
 * - every package the wiring imports is declared;
 * - any other package at the range this app's package.json gives it.
 * `uses` is the tile's from `tileUses`; `wiringPackages` the packages its wiring.json imports, @tiledev
 * ones aside.
 */
export function dependencyProblems({ declared, uses, wiringPackages, appPackages, symbolVersions }) {
  const problems = [];
  for (const [packageName, names] of uses) {
    let needed = null;
    let neededFor = null;
    let oldest = null;
    for (const [name, { required, where }] of names) {
      const since = symbolVersions[packageName]?.[name];
      if (!since) {
        problems.push(`${where}  uses ${name} from ${packageName}, which ${SYMBOL_VERSIONS} doesn't list: run node scripts/sdk-symbol-versions.mjs (a name no published release has stays unlisted until one does)`);
        continue;
      }
      if (!oldest || compareVersions(since, oldest) < 0) oldest = since;
      if (required && (!needed || compareVersions(since, needed) > 0)) [needed, neededFor] = [since, `${name} (${where})`];
    }
    const lowest = needed ?? oldest;
    if (!lowest) continue;
    const range = declared[packageName];
    const appVersion = lowestVersion(appPackages[packageName]);
    if (!range) {
      problems.push(`meta.json  doesn't declare "${packageName}", which the tile or its wiring uses: declare "^${lowest}"${neededFor ? `, the release that added ${neededFor}` : ""}`);
      continue;
    }
    const declaredLowest = lowestVersion(range);
    if (!declaredLowest) problems.push(`meta.json  "${packageName}": "${range}" names no lowest version: write "^${lowest}"`);
    else if (compareVersions(declaredLowest, lowest) < 0) {
      problems.push(`meta.json  "${packageName}": "${range}" is older than the tile needs: ${neededFor} came in ${needed}, so declare "^${needed}"`);
    } else if (appVersion && compareVersions(declaredLowest, appVersion) > 0) {
      problems.push(`meta.json  "${packageName}": "${range}" is newer than this app's ${appPackages[packageName]}: a drop would raise an app further than the tile needs ("^${lowest}")`);
    }
  }
  for (const packageName of wiringPackages) {
    if (!declared[packageName]) problems.push(`wiring.json  imports "${packageName}", which meta.json doesn't declare: declare "${appPackages[packageName] ?? "the app's range"}"`);
  }
  for (const [packageName, range] of Object.entries(declared)) {
    if (tiledevPackageOf(packageName)) continue;
    if (!appPackages[packageName]) problems.push(`meta.json  declares "${packageName}", which this app's package.json doesn't have`);
    else if (range !== appPackages[packageName]) problems.push(`meta.json  "${packageName}": "${range}" isn't this app's "${appPackages[packageName]}": a tile declares the range the app pins`);
  }
  return problems;
}
