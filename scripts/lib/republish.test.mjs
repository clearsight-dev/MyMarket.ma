/**
 * Bringing a store's published Live Layer to its own values (scripts/lib/republish.mjs,
 * scripts/live-layer-republish.mjs): taking keys out, setting and filling them, the plan's key-by-key
 * difference, and the command's arguments (a dry run unless --yes; no default environment).
 *
 *   npm run test:checks
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { ROOT } from "./ast.mjs";
import { launchWarnings } from "./launch-check.mjs";
import {
  argumentsOf,
  changesProblems,
  countsOf,
  fill,
  liveLayerCategoryOf,
  planLines,
  planMarkdown,
  readBundled,
  removeAt,
  republishPlan,
  setAt,
  valueAt,
  valuesOf,
} from "./republish.mjs";

describe("taking a key out (removeAt)", () => {
  test("a value: only it goes", () => {
    const config = { product: { tile3: { accentColor: "colors.text", chipHeight: 44 } } };
    assert.equal(removeAt(config, "product.tile3.accentColor"), true);
    assert.deepEqual(config, { product: { tile3: { chipHeight: 44 } } });
  });

  test("an object: everything under it goes", () => {
    const config = { variantSelector: { tile4: { labelTypography: { textTransform: "uppercase", letterSpacing: 0.5 }, preorderLabel: "Preauthorize Now" } } };
    assert.equal(removeAt(config, "variantSelector.tile4.labelTypography"), true);
    assert.deepEqual(config, { variantSelector: { tile4: { preorderLabel: "Preauthorize Now" } } });
  });

  test("an object it leaves empty goes too, up to the first that still holds something", () => {
    const config = { itemsYouWon: { tile1: { title: "" }, tile2: { icon: "trophy-outline" } } };
    removeAt(config, "itemsYouWon.tile1.title");
    assert.deepEqual(config, { itemsYouWon: { tile2: { icon: "trophy-outline" } } });
    removeAt(config, "itemsYouWon.tile2.icon");
    assert.deepEqual(config, {});
  });

  test("nothing there: nothing changes", () => {
    const config = { home: { tile1: { title: "Live" } } };
    assert.equal(removeAt(config, "home.tile1.subtitle"), false);
    assert.equal(removeAt(config, "home.tile1.title.words"), false);
    assert.equal(removeAt(config, "shop.tile2.title"), false);
    assert.deepEqual(config, { home: { tile1: { title: "Live" } } });
  });
});

describe("reading and setting a key", () => {
  test("setAt makes the objects on the way and copies what it sets", () => {
    const config = {};
    const spacing = { paddingTop: 8 };
    setAt(config, "variantSelector.tile8.spacing", spacing);
    spacing.paddingTop = 99;
    assert.deepEqual(config, { variantSelector: { tile8: { spacing: { paddingTop: 8 } } } });
    assert.deepEqual(valueAt(config, "variantSelector.tile8.spacing"), { paddingTop: 8 });
    assert.equal(valueAt(config, "variantSelector.tile8.spacing.paddingLeft"), undefined);
    assert.equal(valueAt(config, "variantSelector.tile8.spacing.paddingTop.more"), undefined);
  });

  test("valuesOf: an object is a branch, a list or anything else one value; an empty object none", () => {
    const values = valuesOf({ a: { b: 1, c: [{ d: 2 }], e: {} }, f: "x", g: null });
    assert.deepEqual([...values], [["a.b", 1], ["a.c", [{ d: 2 }]], ["f", "x"], ["g", null]]);
  });

  test("fill: the file fills what isn't published; a published value wins, null is nothing published", () => {
    const published = { home: { tile1: { title: "PM's words", subtitle: null } } };
    const result = fill(published, { home: { tile1: { title: "File's words", subtitle: "Sub", timeColor: "#777472" } }, shop: { tile1: { title: "Shop" } } });
    assert.deepEqual(result, { home: { tile1: { title: "PM's words", subtitle: "Sub", timeColor: "#777472" } }, shop: { tile1: { title: "Shop" } } });
    assert.equal(published.home.tile1.subtitle, null);
  });
});

describe("a changes file's problems", () => {
  const file = { account: { tile8: { dividerColor: "#E4E3E3" } }, itemsYouWon: { tile1: { icon: "trophy-outline" } } };

  test("a good one has none", () => {
    const changes = { about: "x", set: { "account.tile8.dividerColor": "faint lines" }, remove: { "itemsYouWon.tile1.title": "the screen's words" } };
    assert.deepEqual(changesProblems(changes, file), []);
  });

  test("a key set that the file has no value for, or removed that the file still has (the fill would put it back)", () => {
    const problems = changesProblems({ set: { "account.tile9.dividerColor": "x" }, remove: { "itemsYouWon.tile1.icon": "y" } }, file);
    assert.equal(problems.length, 2);
    assert.match(problems[0], /set "account\.tile9\.dividerColor": the store's file has no value for it/);
    assert.match(problems[1], /remove "itemsYouWon\.tile1\.icon": the store's file still has it/);
  });

  test("one key both set and removed, a key that isn't a path, a reason missing, a part it doesn't have", () => {
    const problems = changesProblems({ set: { "account.tile8.dividerColor": "x" }, remove: { "account.tile8": "y", tile8: "z", "a.b": " " }, extra: {} }, file);
    assert.ok(problems.some((problem) => /^"extra": a changes file has only about, set and remove/.test(problem)));
    assert.ok(problems.some((problem) => /^"tile8": a key is a dotted path/.test(problem)));
    assert.ok(problems.some((problem) => /^"a\.b": say why/.test(problem)));
    assert.ok(problems.some((problem) => /^set "account\.tile8\.dividerColor" and remove "account\.tile8": one or the other/.test(problem)));
    assert.deepEqual(changesProblems([], file), ["the changes file is an object: { about, set: { key: why }, remove: { key: why } }"]);
  });
});

describe("one environment's plan (republishPlan)", () => {
  const published = {
    brand: { colors: { primary: "#6C5444", accent: "#A94D62" } },
    app: { theme: { colors: { background: "#FFFFFF", text: "#1C1714", muted: "#777472", control: "#D6D5D5" } } },
    home: { tile5: { borderColor: "colors.text", title: "A PM's words" } },
    account: { tile8: { dividerColor: "colors.text" } },
    blog: { tile4: { iconColor: "colors.control", title: "This blog isn't here" } },
    product: { tile3: { accentColor: "colors.text" } },
    variantSelector: { tile4: { buttonRadius: 2, labelTypography: { textTransform: "uppercase", letterSpacing: 0.5 }, preorderLabel: "Preauthorize Now" } },
  };
  const file = {
    brand: { colors: { primary: "#6C5444", accent: "#A94D62" } },
    app: { theme: { colors: { background: "#FFFFFF", onAccent: "#FFFFFF", onBackground: "#1C1714" } } },
    home: { tile5: { title: "The file's words", subtitleColor: "#777472" } },
    account: { tile8: { dividerColor: "#E4E3E3" } },
    blog: { tile4: { iconColor: "#D6D5D5", title: "This blog isn't here" } },
    variantSelector: { tile4: { preorderLabel: "Preauthorize Now" } },
  };
  const changes = {
    about: "a test",
    set: { "account.tile8.dividerColor": "faint lines" },
    remove: { "product.tile3.accentColor": "the brand colour", "variantSelector.tile4.buttonRadius": "rounded", "variantSelector.tile4.labelTypography": "as written" },
  };
  const plan = republishPlan(published, file, changes);
  const entry = (key) => plan.entries.find((one) => one.key === key);

  test("the config: six colours, the listed keys out, the listed key set, the rest filled; a PM's value kept", () => {
    assert.deepEqual(plan.config, {
      brand: { colors: { primary: "#6C5444", accent: "#A94D62" } },
      app: { theme: { colors: { background: "#FFFFFF", onBackground: "#1C1714", onAccent: "#FFFFFF" } } },
      home: { tile5: { borderColor: "colors.onBackground", title: "A PM's words", subtitleColor: "#777472" } },
      account: { tile8: { dividerColor: "#E4E3E3" } },
      blog: { tile4: { iconColor: "#D6D5D5", title: "This blog isn't here" } },
      variantSelector: { tile4: { preorderLabel: "Preauthorize Now" } },
    });
  });

  test("each difference, key by key, with why", () => {
    assert.deepEqual(entry("account.tile8.dividerColor"), { key: "account.tile8.dividerColor", change: "changed", from: "colors.text", to: "#E4E3E3", why: "faint lines" });
    assert.deepEqual(entry("home.tile5.borderColor"), { key: "home.tile5.borderColor", change: "changed", from: "colors.text", to: "colors.onBackground", why: "six colours: colors.text is colors.onBackground now" });
    assert.equal(entry("blog.tile4.iconColor").why, "six colours: colors.control written out, the store's own colour for it");
    assert.deepEqual(entry("product.tile3.accentColor"), { key: "product.tile3.accentColor", change: "removed", from: "colors.text", to: undefined, why: "the brand colour" });
    assert.deepEqual(
      ["variantSelector.tile4.labelTypography.textTransform", "variantSelector.tile4.labelTypography.letterSpacing"].map((key) => [entry(key).change, entry(key).why]),
      [["removed", "as written"], ["removed", "as written"]],
    );
    assert.equal(entry("app.theme.colors.muted").why, "six colours: the theme keeps only the six");
    assert.equal(entry("app.theme.colors.text").change, "removed");
    assert.deepEqual([entry("app.theme.colors.onBackground").change, entry("app.theme.colors.onBackground").why], ["added", "six colours: the theme's text is its onBackground now"]);
    assert.deepEqual([entry("home.tile5.subtitleColor").change, entry("home.tile5.subtitleColor").why], ["added", "the store's file: nothing is published here yet"]);
    // Unchanged values are no entry: a PM's words, a preorder label the file has too.
    assert.equal(entry("home.tile5.title"), undefined);
    assert.equal(entry("variantSelector.tile4.preorderLabel"), undefined);
    assert.deepEqual(countsOf(plan.entries), { added: 3, changed: 3, removed: 7 });
  });

  test("what is published is left as it was", () => {
    assert.equal(published.product.tile3.accentColor, "colors.text");
    assert.equal(published.app.theme.colors.muted, "#777472");
  });

  test("nothing published: the file is the plan, every key added", () => {
    const fresh = republishPlan({}, file, {});
    assert.deepEqual(fresh.config, file);
    assert.ok(fresh.entries.every((one) => one.change === "added"));
  });

  test("published already as planned: nothing to do", () => {
    assert.deepEqual(republishPlan(plan.config, file, changes).entries, []);
  });

  test("a changes file with problems is refused", () => {
    assert.throws(() => republishPlan(published, file, { set: { "shop.tile1.title": "x" } }), /the changes file has problems/);
  });

  test("the lines to read and the Markdown tables: changed, removed, added; a pipe in a value escaped", () => {
    const lines = planLines(plan.entries);
    assert.equal(lines[0], "Changed (3):");
    assert.ok(lines.includes('  account.tile8.dividerColor: "colors.text" → "#E4E3E3"   [faint lines]'));
    assert.ok(lines.includes('  product.tile3.accentColor: "colors.text" → (removed)   [the brand colour]'));
    assert.ok(lines.includes("Added (3):"));
    const markdown = planMarkdown([{ key: "a.b", change: "changed", from: "x|y", to: "z", why: "one | two" }]);
    assert.deepEqual(markdown, ["#### Changed (1)", "", "| Key | Now | After | Why |", "|---|---|---|---|", '| `a.b` | `"x\\|y"` | `"z"` | one \\| two |', ""]);
  });
});

describe("the command's arguments", () => {
  test("a dry run unless --yes, for the environment it names", () => {
    assert.deepEqual(argumentsOf(["--env", "prod", "--file", "f.json", "--changes", "c.json"]), {
      env: "prod",
      file: "f.json",
      changes: "c.json",
      out: undefined,
      markdown: false,
      fromSnapshot: false,
      publish: false,
    });
    assert.equal(argumentsOf(["--env", "prod", "--yes"]).publish, true);
    assert.equal(argumentsOf(["--env", "dev", "--from-snapshot", "--markdown"]).fromSnapshot, true);
  });

  test("no environment, or another: refused, so prod is never published by default", () => {
    assert.match(argumentsOf(["--yes"]).problem, /^--env dev or --env prod/);
    assert.match(argumentsOf(["--env", "production", "--yes"]).problem, /^--env dev or --env prod/);
    assert.match(argumentsOf(["--env", "--yes"]).problem, /^--env needs a value/);
    assert.match(argumentsOf(["--env", "dev", "--env", "prod", "--yes"]).problem, /^--env given twice/);
  });

  test("--yes never from the bundled copy; --changes needs --file; a flag it doesn't know is refused", () => {
    assert.match(argumentsOf(["--env", "dev", "--from-snapshot", "--yes"]).problem, /^--yes reads what is published now/);
    assert.match(argumentsOf(["--env", "dev", "--changes", "c.json"]).problem, /^--changes sets values from the store's file/);
    assert.match(argumentsOf(["--env", "prod", "--yes-prod"]).problem, /^"--yes-prod" isn't an argument/);
    assert.match(argumentsOf(["--env=prod", "--yes"]).problem, /^"--env=prod" isn't an argument/);
  });
});

describe("the app's own Live Layer category (extra.tile.liveLayerCategory)", () => {
  test("unset or blank is the base layer; spaces are trimmed", () => {
    assert.equal(liveLayerCategoryOf({ extra: { tile: {} } }), "");
    assert.equal(liveLayerCategoryOf({ extra: { tile: { liveLayerCategory: "  " } } }), "");
    assert.equal(liveLayerCategoryOf({ extra: { tile: { liveLayerCategory: " store-a " } } }), "store-a");
  });

  test("readBundled reads that category's file, and nothing (not the base layer's) when it has none", () => {
    const snapshotFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ll-")), "snapshot.json");
    const manifest = { layers: { "": { version: 3, blobKey: "files/base.json" }, "store-a": { version: 7, blobKey: "files/store-a.json" } } };
    const files = { "files/base.json": { a: "base" }, "files/store-a.json": { a: "store" } };
    fs.writeFileSync(snapshotFile, JSON.stringify({ dev: { manifest, files } }));
    assert.deepEqual(readBundled(snapshotFile, "dev"), { config: { a: "base" }, version: 3, file: "files/base.json" });
    assert.deepEqual(readBundled(snapshotFile, "dev", "store-a"), { config: { a: "store" }, version: 7, file: "files/store-a.json" });
    assert.deepEqual(readBundled(snapshotFile, "dev", "store-b"), { config: {}, version: undefined, file: undefined });
  });
});

describe("the D2C base's own files (live-layer/)", () => {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
  const file = read("live-layer/store-content.json");

  test("its store file names no colour outside the six", () => {
    const schema = read("live-layer.schema.json");
    const colourWarnings = launchWarnings(schema, file).warnings.filter((warning) => /colou?r/.test(warning));
    assert.deepEqual(colourWarnings, []);
  });

  test("French, English and Arabic fill the same places: a category's file is never merged with the base", () => {
    const placesOf = (content) => Object.entries(content).flatMap(([screen, tiles]) => (screen === "brand" || screen === "app" ? [] : Object.keys(tiles).map((tile) => `${screen}.${tile}`))).sort();
    for (const [name, code] of [["store-content.json", "FR"], ["store-content.en.json", "EN"], ["store-content.ar.json", "AR"]]) {
      const content = read(`live-layer/${name}`);
      assert.deepEqual(placesOf(content), placesOf(file), name);
      assert.equal(content.app.language.code, code);
      // The brand is one, but for the space between letters: Arabic's join, so it has none.
      const { typography, ...brand } = content.brand;
      const { typography: baseTypography, ...baseBrand } = file.brand;
      assert.deepEqual(brand, baseBrand, name);
      for (const [slot, { letterSpacing, ...style }] of Object.entries(typography)) {
        const { letterSpacing: baseSpacing, ...baseStyle } = baseTypography[slot];
        assert.deepEqual(style, baseStyle, name);
        assert.equal(letterSpacing, code === "AR" ? undefined : baseSpacing, name);
      }
    }
  });
});
