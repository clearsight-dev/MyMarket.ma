/**
 * The fleet declaration (fleet-base/) against this repository: every value identity.json names is there,
 * a plugin's options are found by position at the plugin that owns them, and every path free and bound name
 * exists. fleet.py (the template's) reads these files in place and can't tell when they've drifted: a plugin
 * added above `expo.plugins.3` moves OneSignal's options, and the fleet creator then writes into the wrong
 * plugin with no error.
 *
 *   npm run test:checks
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, test } from "node:test";

const root = new URL("../../", import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, root), "utf8");
const identity = JSON.parse(read("fleet-base/identity.json"));
const files = { "app.json": JSON.parse(read("app.json")), "tile.json": JSON.parse(read("tile.json")) };

/** The value at a dotted path, a number indexing a list; undefined when any step is missing. */
function valueAt(object, path) {
  return path.split(".").reduce((value, step) => (value == null ? undefined : value[step]), object);
}

/** Paths free names that a fleet app adds itself, so the base doesn't have them. */
const ADDED_BY_A_FLEET_APP = new Set(["eas.json", ".tile", ".fleet", ".claude", "CLAUDE.md"]);

/** A declaration file's paths, without its comments and blank lines. */
function declaredPaths(name) {
  return read(`fleet-base/${name}`)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

describe("fleet-base/identity.json", () => {
  test("names a file this repository has, for every field", () => {
    for (const field of identity.fields) assert.ok(files[field.file], `${field.file} (${field.path})`);
  });

  test("every path it names has a value", () => {
    const missing = identity.fields.filter((field) => valueAt(files[field.file], field.path) === undefined);
    assert.deepEqual(missing.map((field) => `${field.file} ${field.path}`), []);
  });

  test("a plugin's option is found only at the plugin it names, so a plugin added above it fails here", () => {
    const plugins = files["app.json"].expo.plugins;
    for (const field of identity.fields) {
      const byPosition = /^expo\.plugins\.(\d+)\.1\.(.+)$/.exec(field.path);
      if (!byPosition) continue;
      const [, position, option] = byPosition;
      const owners = plugins
        .map((plugin, index) => ({ index, name: Array.isArray(plugin) ? plugin[0] : plugin, options: plugin[1] }))
        .filter((plugin) => valueAt(plugin.options, option) !== undefined);
      assert.deepEqual(
        owners.map((plugin) => plugin.index),
        [Number(position)],
        `${field.path}: "${option}" is set by ${owners.map((p) => `${p.index} (${p.name})`).join(", ") || "no plugin"}`,
      );
    }
  });
});

describe("fleet-base/free and fleet-base/bound", () => {
  for (const name of ["free", "bound"]) {
    test(`every path ${name} names exists (a glob: the folder it starts from)`, () => {
      const missing = declaredPaths(name)
        .map((path) => path.replace(/\/\*\*$/, ""))
        .filter((path) => !path.includes("*") && !ADDED_BY_A_FLEET_APP.has(path))
        .filter((path) => !fs.existsSync(new URL(path, root)));
      assert.deepEqual(missing, []);
    });
  }

  test("the theme stays the base's: a store's colours are its Live Layer (docs/ARCHITECTURE.md §1.1)", () => {
    assert.ok(!declaredPaths("free").some((path) => path.includes("themeConstants")));
  });
});
