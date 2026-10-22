/**
 * The six-colours check (scripts/lib/six-colours.mjs, docs/ARCHITECTURE.md §6.2 rule 19): what it finds
 * in code and in JSON, and that every colour named outside the six fails it; and how a store's published
 * values are rewritten to the six (toSixColours).
 *
 *   npm run test:checks
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { ROOT } from "./ast.mjs";
import { checkSixColours, oldColourNamesIn, sixColourProblems, toSixColours } from "./six-colours.mjs";

test("the app as it is passes: no colour is named outside the six, in the tiles or anywhere else checked", () => {
  assert.deepEqual(checkSixColours().problems, []);
});

describe("finding old colour names", () => {
  test("in code, a quoted colors.<name> outside the six, with its line", () => {
    const code = [
      `const look = { divider: "colors.border", words: 'colors.text' };`,
      "getThemeValue(textColor ?? `colors.muted`);",
      `getThemeValue(buttonColor, "colors.primary"); getThemeValue(x, "colors.onAccent");`,
    ].join("\n");
    assert.deepEqual(oldColourNamesIn(code, "index.tsx"), [
      { line: 1, name: "border" },
      { line: 1, name: "text" },
      { line: 2, name: "muted" },
    ]);
  });

  test("in code, not a property of an object that happens to be called colors", () => {
    const code = `const colors = { icon: "#111111" }; draw(colors.icon, theme.colors.background, THEME.colors.onBackground.light);`;
    assert.deepEqual(oldColourNamesIn(code, "index.tsx"), []);
  });

  test("in JSON, colors.<name> anywhere in a string: a value, or words in a help", () => {
    const json = JSON.stringify({ values: { cardColor: "colors.surface", textColor: "colors.onBackground" }, help: "Empty: colors.muted, or colors.primary." }, null, 2);
    assert.deepEqual(oldColourNamesIn(json, "meta.json"), [
      { line: 3, name: "surface" },
      { line: 6, name: "muted" },
    ]);
  });
});

describe("every colour named outside the six fails", () => {
  const use = (file, name = "muted") => ({ file, line: 1, name });

  test("in a tile, a screen, the core or the store's values, at each use: no tile is allowed one", () => {
    const problems = sixColourProblems([
      use("src/components/modules/MenuLink01/index.tsx"),
      use("src/components/modules/MenuLink01/meta.json", "border"),
      use("src/screens/Order/index.tsx", "surface"),
      use("live-layer/store-content.json", "control"),
    ]);
    assert.equal(problems.length, 4);
    assert.match(problems[0], /^src\/components\/modules\/MenuLink01\/index\.tsx:1 {2}"colors\.muted": not one of the six theme colours/);
    assert.match(problems[3], /^live-layer\/store-content\.json:1 {2}"colors\.control": .*docs\/six-colours-recipe\.md/);
  });

  test("none found, none fails", () => {
    assert.deepEqual(sixColourProblems([]), []);
  });
});

describe("a store's published values with the six colours (toSixColours)", () => {
  const published = {
    brand: { colors: { primary: "#6C5444", accent: "#A94D62", secondary: "#A94D62" } },
    app: { theme: { colors: { background: "#FFFFFF", text: "#1C1714", muted: "#777472", control: "colors.primary" } } },
    home: { tile5: { borderColor: "colors.text", cardColor: "colors.muted", lineColor: "colors.control", buttonColor: "colors.primary", note: "colors.muted is grey" } },
    shop: { tile2: { items: [{ color: "colors.surface" }] } },
  };

  test("a value naming a dropped colour becomes the store's colour for it, else the base's; text becomes onBackground", () => {
    const { config } = toSixColours(published);
    assert.deepEqual(config.home.tile5, {
      borderColor: "colors.onBackground",
      cardColor: "#777472",
      // The store's own control isn't a colour written out, so the base's.
      lineColor: "#D4D4D4",
      buttonColor: "colors.primary",
      note: "colors.muted is grey",
    });
    assert.deepEqual(config.shop.tile2.items, [{ color: "#F1F1F1" }]);
  });

  test("the theme keeps the six, its text moved to onBackground; the original is left as it was", () => {
    const { config, changes } = toSixColours(published);
    assert.deepEqual(config.app.theme.colors, { background: "#FFFFFF", onBackground: "#1C1714" });
    assert.deepEqual(config.brand.colors, { primary: "#6C5444", accent: "#A94D62" });
    assert.ok(changes.some((change) => change.id === "app.theme.colors.muted" && change.to === null));
    assert.equal(published.home.tile5.cardColor, "colors.muted");
  });

  test("a published onBackground wins over text; nothing to change is no change", () => {
    const { config } = toSixColours({ app: { theme: { colors: { text: "#000000", onBackground: "#222222" } } } });
    assert.deepEqual(config.app.theme.colors, { onBackground: "#222222" });
    assert.deepEqual(toSixColours({ home: { tile1: { titleColor: "#111111" } } }).changes, []);
    assert.deepEqual(toSixColours(null).config, {});
  });
});

test("the schema offers no theme colours: the dashboard's own Theme UI writes app.theme.colors (2026-10-22)", () => {
  // Head of Engineering: "Don't expose in live layer schema; it's added via a UI into live layer."
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, "live-layer.schema.json"), "utf8"));
  const themeIds = schema.flatMap((group) => [group.id, ...(group.fields ?? []).map((field) => field.id)]).filter((id) => id.startsWith("app.theme"));
  assert.deepEqual(themeIds, []);
});
