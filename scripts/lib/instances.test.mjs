// The app's own Live Layer instances (ENG-1022): live-layer/instances.json, a free file, merged with the
// generator's base rows and checked against the screens as they are. Run through the real generator, with
// LIVE_LAYER_INSTANCES pointing at a fixture file, always with --check (it never writes the schema here).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

const generator = new URL("../gen-live-layer-schema.mjs", import.meta.url).pathname;

function generate(rows) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "instances-"));
  const file = path.join(dir, "instances.json");
  fs.writeFileSync(file, JSON.stringify(rows));
  const run = spawnSync(process.execPath, [generator, "--check"], { encoding: "utf8", env: { ...process.env, LIVE_LAYER_INSTANCES: file } });
  fs.rmSync(dir, { recursive: true, force: true });
  return run;
}

describe("the app's instance list, through the generator", () => {
  test("an empty list changes nothing: the committed schema is still up to date", () => {
    const run = generate([]);
    assert.equal(run.status, 0, run.stderr);
  });

  test("an app instance no screen places fails schema:check, naming its llPath", () => {
    const run = generate([["fixtureApp.tile1", "ProductGrid01", ["Home"]]]);
    assert.equal(run.status, 1);
    assert.match(run.stderr, /fixtureApp\.tile1/);
  });

  test("a null row drops the base row, so the screen's placement is no longer listed", () => {
    const run = generate([["signIn.tile2", null]]);
    assert.equal(run.status, 1);
    assert.match(run.stderr, /signIn\.tile2/);
  });

  test("a row at a base llPath replaces the base row's tile", () => {
    const run = generate([["signIn.tile2", "PasswordSignIn01", ["SignIn"]]]);
    assert.equal(run.status, 1);
    assert.match(run.stderr, /signIn\.tile2/);
  });
});
