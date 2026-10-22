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
});
