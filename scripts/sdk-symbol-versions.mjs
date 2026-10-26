#!/usr/bin/env node
/**
 * Writes scripts/lib/sdk-symbol-versions.json: for each name the tiles use from a @tiledev package
 * (scripts/lib/sdk-symbols.mjs says how a use is named), the version since which every published release
 * of that package has it. Read from each release's own type files, as npm serves them: its main entry's
 * exports, and the members its `.d.ts` files declare (@tiledev/types ships `src/*.ts`). check:tiles holds
 * each tile's `meta.json` to it (docs/ARCHITECTURE.md §6.2 rule 6).
 *
 * Run it when check:tiles names a use the table doesn't list: a tile started using something, or uses
 * something a newer release added. A name no published release has (an SDK built locally) stays out, so
 * check:tiles keeps refusing it until that release is published.
 *
 *   node scripts/sdk-symbol-versions.mjs [--downloads <folder>]
 *
 * Every release is fetched with `npm pack` (about 80, a minute or two) into a new temporary folder, or
 * into <folder>, where a release already unpacked there is read as it is.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import ts from "typescript";
import { ROOT } from "./lib/ast.mjs";
import { SYMBOL_VERSIONS, compareVersions, exportsOf, membersDeclaredIn, sinceVersion, tileUses } from "./lib/sdk-symbols.mjs";

const downloadsFlag = process.argv.indexOf("--downloads");
const downloads = downloadsFlag > 0 ? path.resolve(process.argv[downloadsFlag + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), "sdk-symbol-versions-"));

/** Every name the tiles use, by package. */
const used = new Map();
for (const { uses } of tileUses().values()) {
  for (const [packageName, names] of uses) {
    const all = used.get(packageName) ?? new Set();
    for (const name of names.keys()) all.add(name);
    used.set(packageName, all);
  }
}

const npm = (...args) => execFileSync("npm", args, { cwd: downloads, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/** A release unpacked into the downloads folder: its `package/` folder. */
function unpacked(packageName, version) {
  const folder = path.join(downloads, packageName.replace("/", "+"), version);
  if (!fs.existsSync(path.join(folder, "package/package.json"))) {
    fs.mkdirSync(folder, { recursive: true });
    const tarball = npm("pack", `${packageName}@${version}`, "--ignore-scripts", "--silent", "--pack-destination", folder).split("\n").pop();
    execFileSync("tar", ["-xzf", path.join(folder, tarball), "-C", folder]);
  }
  return path.join(folder, "package");
}

const typeFilesIn = (folder) =>
  fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? entry.name === "node_modules" ? [] : typeFilesIn(path.join(folder, entry.name))
      : /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path.join(folder, entry.name)] : [],
  );

/** What a release has: its main entry's exports and every member its type files declare. */
function namesIn(packageFolder) {
  const manifest = JSON.parse(fs.readFileSync(path.join(packageFolder, "package.json"), "utf8"));
  const main = manifest.exports?.["."];
  const entry = path.join(packageFolder, (typeof main === "object" ? main.types : null) ?? manifest.types ?? manifest.typings ?? "index.d.ts");
  const program = ts.createProgram([entry], { noEmit: true, types: [], module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions: true });
  const sourceFiles = typeFilesIn(packageFolder).map((file) => ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true));
  return new Set([...exportsOf(program, entry), ...membersDeclaredIn(sourceFiles)]);
}

/**
 * Releases published by mistake, left out of "every release since": a tile is never meant for them, and
 * npm's ranges pass over them to the release that replaced them.
 * - sdk-apptile-live-selling 0.16.1 (2026-10-26) was a stale build, without 0.16.0's silent auctions and
 *   chat; 0.16.2, minutes later, is "0.16.1 as meant to ship" (that repo's release commit 4662719).
 */
const BROKEN_RELEASES = { "@tiledev/sdk-apptile-live-selling": ["0.16.1"] };

const table = {
  "//": "Written by scripts/sdk-symbol-versions.mjs: for each name a tile uses from a @tiledev package, the version since which every release has it. check:tiles holds each tile's meta.json to it.",
};
const missing = [];
for (const packageName of [...used.keys()].sort()) {
  const published = JSON.parse(npm("view", packageName, "versions", "--json"));
  const versions = (Array.isArray(published) ? published : [published]).filter((version) => /^\d+\.\d+\.\d+$/.test(version) && !(BROKEN_RELEASES[packageName] ?? []).includes(version)).sort(compareVersions);
  const releases = versions.map((version) => ({ version, names: namesIn(unpacked(packageName, version)) }));
  const since = {};
  for (const name of [...used.get(packageName)].sort()) {
    const first = sinceVersion(releases, name);
    if (first) since[name] = first;
    else missing.push(`${packageName}: ${name}`);
  }
  table[packageName] = since;
  console.log(`${packageName}: ${Object.keys(since).length} names, ${versions.length} releases (${versions[0]}–${versions.at(-1)})`);
}

fs.writeFileSync(path.join(ROOT, SYMBOL_VERSIONS), `${JSON.stringify(table, null, 2)}\n`);
console.log(`wrote ${SYMBOL_VERSIONS}${downloadsFlag > 0 ? "" : ` (releases in ${downloads})`}`);
if (missing.length) console.warn(`in no published release, so left out (check:tiles refuses them):\n  ${missing.join("\n  ")}`);
