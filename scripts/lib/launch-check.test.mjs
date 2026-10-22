/**
 * The launch check's warnings (scripts/lib/launch-check.mjs): what a store's published Live Layer lacks
 * before a build or update ships.
 *
 *   npm run test:checks
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { launchWarnings } from "./launch-check.mjs";

const schema = [
  { type: "app", id: "app.theme.colors", fields: [{ id: "app.theme.colors.background", type: "color" }] },
  { id: "home.tile2.products.basic", fields: [{ id: "home.tile2.collectionHandle", label: "Collection", type: "shopifyCollectionHandle" }, { id: "home.tile2.columns", type: "enum" }] },
  { id: "shop.tile38.cards.basic", fields: [{ id: "shop.tile38.items", label: "Collections", type: "shopifyCollectionList" }, { id: "shop.tile38.title", type: "text" }] },
  { id: "cartItems.tile1.words.basic", fields: [{ id: "cartItems.tile1.title", type: "text" }] },
];

describe("launchWarnings", () => {
  test("nothing published: one warning", () => {
    assert.deepEqual(launchWarnings(schema, null).warnings, ["nothing is published: every screen shows the base's neutral tiles and theme"]);
  });

  test("a store with its logo, colour and catalogue: no warnings", () => {
    const config = {
      brand: { logo: { uri: "https://cdn.example.com/logo.png", size: 120 }, colors: { primary: "#6C5444" } },
      home: { tile2: { collectionHandle: "new-arrivals" } },
      shop: { tile38: { items: [{ type: "collection", handle: "tops", title: "Tops" }] } },
    };
    const result = launchWarnings(schema, config);
    assert.deepEqual(result.warnings, []);
    assert.deepEqual(result.unpublishedInstances, ["cartItems.tile1"]);
  });

  test("no logo, no primary colour, a blank collection and an empty list: each warned", () => {
    const config = { brand: { colors: { accent: "#A94D62" } }, home: { tile2: { collectionHandle: "  " } }, shop: { tile38: { items: [] } } };
    const { warnings } = launchWarnings(schema, config);
    assert.equal(warnings.length, 4);
    assert.match(warnings[0], /^brand\.logo/);
    assert.match(warnings[1], /^brand\.colors\.primary/);
    assert.match(warnings[2], /^home\.tile2\.collectionHandle/);
    assert.match(warnings[3], /^shop\.tile38\.items/);
  });

  test("a value naming a colour dropped on 2026-10-22, and a theme colour of another name: each warned", () => {
    const config = {
      brand: { logo: { uri: "https://cdn.example.com/logo.png" }, colors: { primary: "#6C5444", secondary: "#A94D62" } },
      app: { theme: { colors: { background: "#FFFFFF", text: "#1C1714", muted: "#777472" } } },
      home: { tile2: { collectionHandle: "new-arrivals", dividerColor: "colors.text", cardColor: "colors.surface", titleColor: "colors.onBackground" } },
      shop: { tile38: { items: [{ type: "collection", handle: "tops", title: "Tops" }] } },
    };
    assert.deepEqual(launchWarnings(schema, config).warnings, [
      "brand.colors.secondary: the theme has six colours now, so this one is ignored",
      "app.theme.colors.text: the theme's text colour is onBackground now; publish it as app.theme.colors.onBackground",
      "app.theme.colors.muted: the theme has six colours now, so this one is ignored",
      'home.tile2.dividerColor: "colors.text" is no colour now, so the tile draws its own default; publish "colors.onBackground" (docs/six-colours-recipe.md)',
      'home.tile2.cardColor: "colors.surface" is no colour now, so the tile draws its own default; publish its colour written out (docs/six-colours-recipe.md)',
    ]);
  });
});
