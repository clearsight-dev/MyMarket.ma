/**
 * The checks on a tile's record (scripts/lib/tile-meta.mjs): every real tile passes, and each refusal
 * fires on a bad sample. A sample is a real tile's `meta.json` with one thing broken, so the tile's own
 * props and code defaults are what it is checked against. Each sample writes every `showWhen` it relies
 * on itself, so it doesn't change when a tile's own do.
 *
 *   npm run test:checks
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readCommonButtons } from "./common-buttons.mjs";
import { checkTileMeta, effectiveShowWhen, readTileMeta, tileNames } from "./tile-meta.mjs";

/** A tile's record with `change` applied to a copy: (meta, field(prop), section(key)) => void. */
function problemsAfter(tile, change) {
  const meta = structuredClone(readTileMeta(tile));
  const sections = meta.liveLayer;
  const field = (prop) => {
    for (const section of Object.values(sections)) {
      for (const group of ["basic", "settings", "style"]) {
        const found = (section[group] ?? []).find((candidate) => candidate.prop === prop);
        if (found) return found;
      }
    }
    throw new Error(`${tile} has no field ${prop}`);
  };
  change(meta, field, (key) => sections[key]);
  return checkTileMeta(tile, meta);
}

/** Fails unless some problem matches `pattern`, and shows them all when none does. */
function assertRefused(problems, pattern) {
  assert.ok(problems.some((problem) => pattern.test(problem)), `expected a problem matching ${pattern}, got:\n  ${problems.join("\n  ") || "(none)"}`);
}

test("every tile's record passes", () => {
  for (const tile of tileNames()) assert.deepEqual(checkTileMeta(tile, readTileMeta(tile)), [], tile);
});

describe("showWhen", () => {
  test("a key that isn't a field of the tile", () => {
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("columns").showWhen = { colour: true })), /"colour" is not a field of CollectionsGrid01/);
  });

  test("a choice the field doesn't have, alone or in a list", () => {
    assertRefused(
      problemsAfter("CollectionsGrid01", (_, field) => (field("columns").showWhen = { layout: "carousel" })),
      /"layout" can't be "carousel" \(it takes one of "grid", "row", "staggered", "bento", "list"\)/,
    );
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("columns").showWhen = { layout: ["grid", "carousel"] })), /"layout" can't be "carousel"/);
  });

  test("an on/off named with something else", () => {
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("titleColor").showWhen = { showTitle: "yes" })), /"showTitle" can't be "yes" \(it takes true or false\)/);
  });

  test("a number out of the field's range", () => {
    assertRefused(problemsAfter("ProductSection01", (_, field) => (field("gap").showWhen = { productCount: 20 })), /"productCount" can't be 20 \(it takes a number, 2–12\)/);
  });

  test("filled on a field that isn't words, a link or a list", () => {
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("titleColor").showWhen = { showTitle: { filled: true } })), /"filled" is for words, a link or a list .*"showTitle" is boolean/);
  });

  test("a value on words (filled is the only condition for them)", () => {
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("subtitleColor").showWhen = { subtitle: "Sale" })), /a value or a list names a choice, an on\/off or a number .*"subtitle" is text/);
  });

  test("a condition of another shape", () => {
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("subtitleColor").showWhen = { subtitle: { filled: "yes" } })), /a condition is a value, a list of values, or \{ "filled": true \}/);
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("subtitleColor").showWhen = { subtitle: { hasWords: true } })), /a condition is a value, a list of values/);
  });

  test("an empty showWhen, and an empty list", () => {
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("columns").showWhen = {})), /an object of conditions/);
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("columns").showWhen = { layout: [] })), /an empty list lets nothing through/);
  });

  test("a field named with a value has no default", () => {
    assertRefused(
      problemsAfter("CollectionsGrid01", (_, field) => {
        delete field("layout").default;
        field("columns").showWhen = { layout: "grid" };
      }),
      /names it with a value, so it needs a "default" \(what CollectionsGrid01 uses while it's unset: "grid", as CollectionsGrid01's code\)/,
    );
  });

  test("a loop, of two fields or of one", () => {
    assertRefused(
      problemsAfter("CollectionsGrid01", (_, field) => {
        field("showTitle").default = true;
        field("title").showWhen = { showTitle: true };
        field("showTitle").showWhen = { title: { filled: true } };
      }),
      /goes round in a loop \((showTitle → title → showTitle|title → showTitle → title)\)/,
    );
    assertRefused(
      problemsAfter("CollectionsGrid01", (_, field) => (field("nameOnBar").showWhen = { nameOnBar: true, layout: ["grid", "staggered", "bento"] })),
      /goes round in a loop \(nameOnBar → nameOnBar\)/,
    );
  });

  test("a field behind one that hides, without that one's conditions", () => {
    assertRefused(
      problemsAfter("ProductSection01", (_, field) => {
        field("showTitle").default = true;
        field("titleOnPill").default = false;
        field("titleOnPill").showWhen = { showTitle: true };
        field("titlePillColor").showWhen = { titleOnPill: true };
      }),
      /names "titleOnPill", which shows only when "showTitle" is true: add that here too/,
    );
  });

  test("a field's key that its section names too, letting more through", () => {
    assertRefused(
      problemsAfter("ImageBanner01", (_, field, section) => {
        field("layout").default = "picture";
        section("words").showWhen = { layout: ["wordsOver", "wordsBeside", "wordsAbove"] };
        field("backgroundColor").showWhen = { layout: ["picture", "wordsAbove"] };
      }),
      /its section's showWhen names "layout" too, and this lets through what that doesn't/,
    );
  });

  test("a section's showWhen is checked like a field's", () => {
    assertRefused(problemsAfter("ImageBanner01", (_, __, section) => (section("words").showWhen = { look: "bold" })), /liveLayer\.words\.showWhen": "look" is not a field of ImageBanner01/);
  });

  test("a list's column has no showWhen or default", () => {
    assertRefused(problemsAfter("BannerCarousel01", (_, field) => (field("slides").itemFields[1].showWhen = { layout: "wordsOver" })), /a list's column has no showWhen/);
  });
});

describe("Common Buttons", () => {
  test("a field they fill never hides", () => {
    assertRefused(
      problemsAfter("ProductSection01", (_, field) => (field("cartIcon").showWhen = { showViewAll: true })),
      /Common Buttons fill "cartIcon" \(useCommonButtons\(\)\.productCards\), which the panel can't see per tile, so it never hides/,
    );
  });

  test("…nor through its section's showWhen", () => {
    assertRefused(problemsAfter("ProductSection01", (_, __, section) => (section("quickAdd").showWhen = { showViewAll: true })), /Common Buttons fill "addToCartLabel" .*\(its section's/);
  });

  test("a field they fill decides nothing", () => {
    assertRefused(
      problemsAfter("ProductSection01", (_, field) => {
        field("showQuickAdd").default = false;
        field("quickAddColor").showWhen = { showQuickAdd: true };
      }),
      /names "showQuickAdd", which the app's Common Buttons fill \(useCommonButtons\(\)\.productCards\)/,
    );
  });

  test("they are read from the hook, the screens and the wirings", () => {
    const { bundles, propsByTile, problems } = readCommonButtons();
    assert.deepEqual(problems, []);
    assert.deepEqual([...bundles.get("buyAgainCards")], ["imageAspectRatio", "imageFit"]);
    assert.ok(propsByTile.get("ProductSection01").has("showQuickAdd"), "ProductSection01's wiring takes productCards");
    assert.ok(propsByTile.get("StoreHeader01").has("cartIcon"), "the screens pass storeHeader to StoreHeader01");
    assert.ok(propsByTile.get("StoreHeader01").has("wishlistIcon"), "storeHeader carries the Favorites button's icon");
    assert.ok(propsByTile.get("SettingsHeader01").has("favoritesIcon"), "settingsHeader carries the Favorites button's icon");
    assert.ok(propsByTile.get("UpcomingAuctionsRail01").has("favoriteNotSavedIcon"), "UpcomingAuctionsRail01's wiring takes favoriteStars");
    assert.ok(!propsByTile.get("RepeatOrders01").has("showQuickAdd"), "RepeatOrders01 takes the photos alone");
    assert.equal(propsByTile.get("CollectionsGrid01"), undefined, "CollectionsGrid01 takes none");
  });
});

describe("default", () => {
  test("differs from the tile's code", () => {
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("layout").default = "row")), /"row", but CollectionsGrid01's code uses "grid" when "layout" is unset/);
  });

  test("on a prop the code gives no default", () => {
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("columns").default = 2)), /CollectionsGrid01's code gives "columns" no default/);
  });

  test("a code default that isn't a plain value", () => {
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("items").default = [])), /code default for "items" is `\[\]`, not a plain value/);
  });

  test("a value the field can't take", () => {
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("layout").default = "carousel")), /"carousel" isn't a value this enum field takes/);
  });
});

test("at most 5 layouts: a 6th is a new tile", () => {
  assertRefused(
    problemsAfter("CollectionsGrid01", (_, field) =>
      field("layout").options.push({ value: "masonry", label: "Masonry" }),
    ),
    /6 layouts; a tile has at most 5 \(decided 2026-10-18, Head of Engineering\)\. A 6th layout is a new tile \(CollectionsGrid02\)/,
  );
});

test("a Shopify picker's prop is typed for what it keeps: a blog's handle is TShopifyBlogHandle", () => {
  assertRefused(
    problemsAfter("BlogSection01", (_, field) => (field("blogHandle").type = "shopifyCollectionHandle")),
    /a shopifyCollectionHandle field's prop is typed TShopifyCollectionHandle, not TShopifyBlogHandle/,
  );
  assertRefused(problemsAfter("BlogSection01", (_, field) => (field("blogHandle").type = "shopifyBlog")), /type "shopifyBlog" is not a PM control/);
});

test("a field's whole showWhen is its section's with its own", () => {
  const section = { label: "Dark Fade", showWhen: { layout: "wordsOver", scrim: ["bottom", "full"] } };
  assert.deepEqual(effectiveShowWhen(section, { prop: "scrimStart", showWhen: { scrim: "bottom" } }), { layout: "wordsOver", scrim: "bottom" });
  assert.deepEqual(effectiveShowWhen(section, { prop: "scrimOpacity" }), { layout: "wordsOver", scrim: ["bottom", "full"] });
  assert.equal(effectiveShowWhen({ label: "Words" }, { prop: "wordsAlign" }), null);
});
