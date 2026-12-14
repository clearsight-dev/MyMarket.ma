// The app's own Live Layer instances (ENG-1022): live-layer/instances.json, a free file, merged with the
// generator's base rows and checked against the screens as they are. Through the real generator, always with
// --check (it never writes the schema here), on this repo's own file plus a fixture row, so a fleet app's own
// rows stay in: the generator reads the copy through LIVE_LAYER_INSTANCES.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { mergeInstances, placementProblems, readAppInstances } from "./instances.mjs";

const generator = new URL("../gen-live-layer-schema.mjs", import.meta.url).pathname;
const ownFile = new URL("../../live-layer/instances.json", import.meta.url).pathname;
const ownRows = () => (fs.existsSync(ownFile) ? JSON.parse(fs.readFileSync(ownFile, "utf8")) : []);

function generate(extraRows) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "instances-"));
  const file = path.join(dir, "instances.json");
  fs.writeFileSync(file, JSON.stringify([...ownRows(), ...extraRows]));
  const run = spawnSync(process.execPath, [generator, "--check"], { encoding: "utf8", env: { ...process.env, LIVE_LAYER_INSTANCES: file } });
  fs.rmSync(dir, { recursive: true, force: true });
  return run;
}

describe("the app's instance list, through the generator", () => {
  test("the app's own list, read through the override, still checks clean", () => {
    const run = generate([]);
    assert.equal(run.status, 0, run.stderr);
  });

  test("an app instance no screen places fails schema:check, naming its llPath", () => {
    const run = generate([["fixtureApp.tile1", "ProductGrid01", ["Home"]]]);
    assert.equal(run.status, 1);
    assert.match(run.stderr, /fixtureApp\.tile1/);
  });
});

// The rules themselves, on fixture rows and a fixture screen's placements.

const BASE = [
  ["base.tile1", "ProductGrid01", ["Home"]],
  ["base.tile2", "TextBlock01", ["Home"]],
];
const placedOn = (entries) => new Map(entries.map(([llPath, tile]) => [llPath, { tile, screen: "FixtureApp" }]));

describe("mergeInstances and placementProblems", () => {
  test("an app instance placed on a screen passes; unplaced, it fails", () => {
    const { rows, problems } = mergeInstances(BASE, [["fixtureApp.tile1", "ProductGrid01", ["FixtureApp"]]]);
    assert.deepEqual(problems, []);
    const base = [["base.tile1", "ProductGrid01"], ["base.tile2", "TextBlock01"]];
    assert.deepEqual(placementProblems(placedOn([...base, ["fixtureApp.tile1", "ProductGrid01"]]), rows), []);
    const unplaced = placementProblems(placedOn(base), rows);
    assert.equal(unplaced.length, 1);
    assert.match(unplaced[0], /^fixtureApp\.tile1:/);
  });

  test("a base llPath is replaced in place; null drops it; app rows come after the base's", () => {
    const { rows } = mergeInstances(BASE, [
      ["app.tile1", "ImageBanner01", ["Home"]],
      ["base.tile1", "FixtureFork01", ["Home"]],
      ["base.tile2", null],
    ]);
    assert.deepEqual(rows.map(([llPath, tile]) => [llPath, tile]), [["base.tile1", "FixtureFork01"], ["app.tile1", "ImageBanner01"]]);
  });

  test("dropping an llPath the base doesn't list is a problem", () => {
    const { problems } = mergeInstances(BASE, [["nowhere.tile1", null]]);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /^nowhere\.tile1:/);
  });

  test("no rows merged leaves the base rows as they are", () => {
    assert.deepEqual(mergeInstances(BASE, []).rows, BASE);
  });
});

describe("readAppInstances", () => {
  const read = (text) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "instances-"));
    const file = path.join(dir, "instances.json");
    if (text !== undefined) fs.writeFileSync(file, text);
    const result = readAppInstances(file);
    fs.rmSync(dir, { recursive: true, force: true });
    return result;
  };

  test("a missing file is no rows", () => assert.deepEqual(read(undefined), { rows: [], problems: [] }));

  test("a missing file it must read is a problem", () => {
    assert.equal(readAppInstances(path.join(os.tmpdir(), "no-such-dir", "instances.json"), { mustExist: true }).problems.length, 1);
  });

  test("well-formed rows are returned as written", () => {
    const rows = [["a.tile1", "ProductGrid01", ["Home"], { omit: ["style"] }], ["b.tile1", null]];
    assert.deepEqual(read(JSON.stringify(rows)), { rows, problems: [] });
  });

  for (const [name, text] of [
    ["not JSON", "["],
    ["not an array", "{}"],
    ["a row that isn't a tuple", JSON.stringify([{ llPath: "a.tile1" }])],
    ["an llPath twice", JSON.stringify([["a.tile1", null], ["a.tile1", null]])],
    ["no screens", JSON.stringify([["a.tile1", "ProductGrid01"]])],
    ["a non-string tile", JSON.stringify([["a.tile1", 3, ["Home"]]])],
    ["options that aren't an object", JSON.stringify([["a.tile1", "ProductGrid01", ["Home"], ["style"]]])],
    ["a null row with more after it", JSON.stringify([["a.tile1", null, ["Home"]]])],
    ["an unknown option", JSON.stringify([["a.tile1", "ProductGrid01", ["Home"], { omitfield: ["title"] }]])],
    ["an option that isn't a list of names", JSON.stringify([["a.tile1", "ProductGrid01", ["Home"], { omit: 5 }]])],
  ]) {
    test(`refuses ${name}, and keeps none of the rows`, () => {
      const { rows, problems } = read(text);
      assert.deepEqual(rows, []);
      assert.ok(problems.length > 0);
    });
  }
});
