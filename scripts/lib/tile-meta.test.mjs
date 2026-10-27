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
import { checkTileMeta, codeDefaultsOf, effectiveShowWhen, readTileMeta, tileNames } from "./tile-meta.mjs";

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

test("a colour's default is read where the tile draws it, getThemeValue(<prop>, <default>) (2026-10-22)", () => {
  const defaults = codeDefaultsOf("MenuLink01");
  assert.deepEqual(defaults.get("dividerColor"), { value: "#E2E2E2" });
  assert.deepEqual(defaults.get("textColor"), { value: "colors.onBackground" });
  // No second argument: no default (none drawn).
  assert.equal(defaults.get("rowColor"), undefined);
  // Its other defaults are still the ones in its props.
  assert.deepEqual(defaults.get("rowStyle"), { value: "divided" });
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
    assertRefused(problemsAfter("ProductCarousel01", (_, field) => (field("gap").showWhen = { productCount: 20 })), /"productCount" can't be 20 \(it takes a number, 2–12\)/);
  });

  test("filled on a field that isn't words, a link, a picture or a list", () => {
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("titleColor").showWhen = { showTitle: { filled: true } })), /"filled" is for words, a link, a picture or a list .*"showTitle" is boolean/);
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
      problemsAfter("ProductCarousel01", (_, field) => {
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

describe("a picture is an image field (the dashboard's picture picker), 2026-10-21", () => {
  test("a TImage prop declared as a url field", () => {
    assertRefused(problemsAfter("ImageBanner01", (_, field) => (field("imageUrl").type = "url")), /a TImage prop is an "image" field \(the dashboard's picture picker\), not "url"/);
  });

  test("an image field on a prop that isn't TImage", () => {
    assertRefused(problemsAfter("ImageBanner01", (_, field) => (field("heading").type = "image")), /a image field's prop is typed TImage, not TText/);
  });

  test("filled works on a picture: settings that show once one is set", () => {
    assert.deepEqual(
      problemsAfter("ProductCarousel01", (_, field) => (field("cardsOverlap").showWhen = { backgroundImageUrl: { filled: true } })).filter((problem) => problem.includes("filled")),
      [],
    );
  });
});

describe("a video is a video field (the dashboard's Bunny Stream picker, keeping the video's address), 2026-10-21", () => {
  test("a video field on a prop that isn't a TUrl", () => {
    assertRefused(problemsAfter("VideoBanner01", (_, field) => (field("posterUrl").type = "video")), /a video field's prop is typed TUrl, not TImage/);
  });

  test("a video column is a list cell, typed TUrl in the list's item", () => {
    const column = (field) => field("videos").itemFields.find((candidate) => candidate.prop === "videoUrl");
    assert.deepEqual(problemsAfter("VideoGrid01", (_, field) => assert.equal(column(field).type, "video")), []);
    assertRefused(
      problemsAfter("VideoGrid01", (_, field) => (field("videos").itemFields.find((candidate) => candidate.prop === "posterUrl").type = "video")),
      /a video column is typed TUrl in the list's item, not TImage/,
    );
  });

  test("filled works on a video: settings that show once one is chosen", () => {
    assert.deepEqual(
      problemsAfter("VideoBanner01", (_, field) => (field("showControls").showWhen = { videoUrl: { filled: true } })).filter((problem) => problem.includes("filled")),
      [],
    );
  });
});

describe("a shape is the aspect-ratio control, 2026-10-21", () => {
  test("a choice of ratios is refused: it's an aspectRatio field", () => {
    assertRefused(
      problemsAfter("ProductGrid01", (_, field) => {
        Object.assign(field("imageAspectRatio"), { type: "radio", options: [{ value: "1:1", label: "Square" }, { value: "4:5", label: "Portrait" }] });
      }),
      /a choice of shapes is an "aspectRatio" field/,
    );
  });

  test("a shape as a slider is refused: by its prop's name or its label (2026-10-27)", () => {
    assertRefused(
      problemsAfter("ImageBanner01", (_, field) => Object.assign(field("aspectRatio"), { type: "slider", min: 0.25, max: 10 })),
      /a shape is an "aspectRatio" field \(the dashboard's aspect-ratio control, a TAspectRatio prop\), not "slider"/,
    );
    assertRefused(
      problemsAfter("ImageBanner01", (_, field) => Object.assign(field("logoWidth"), { label: "Logo Shape" })),
      /a shape is an "aspectRatio" field/,
    );
  });

  test("a TAspectRatio prop on another control is refused", () => {
    assertRefused(problemsAfter("ProductGrid01", (_, field) => (field("imageAspectRatio").type = "text")), /a TAspectRatio prop is an "aspectRatio" field/);
  });

  test("presets: at most three W:H shapes, 1:2 to 3:1, and only on an aspectRatio field", () => {
    assertRefused(problemsAfter("ProductGrid01", (_, field) => (field("imageAspectRatio").presets = ["1:1", "16:9", "4:5", "2:3"])), /"presets" is an aspectRatio field's/);
    assertRefused(problemsAfter("ProductGrid01", (_, field) => (field("imageAspectRatio").presets = ["1:1", "16:9", "1:4"])), /"presets" is an aspectRatio field's/);
    assert.deepEqual(problemsAfter("ProductGrid01", (_, field) => (field("imageAspectRatio").presets = ["1:1", "4:3", "4:5"])), []);
  });

  test("a layout sets a shape the control makes, custom ones too", () => {
    const layoutProblems = (value) =>
      problemsAfter("BlogSection01", (meta) => (meta.layouts[1].values.imageAspectRatio = value)).filter((problem) => problem.includes("imageAspectRatio"));
    assert.deepEqual(layoutProblems("31:20"), []);
    assertRefused(layoutProblems("tall"), /isn't a value this aspectRatio field holds/);
  });
});

describe("the link field (2026-10-27): where a tap goes, as one TLink", () => {
  test("a TLink prop on another control is refused, and a link field's prop is a TLink", () => {
    assertRefused(problemsAfter("ImageBanner01", (_, field) => (field("link").type = "url")), /a TLink prop is a "link" field \(the dashboard's link control\), not "url"/);
    assertRefused(problemsAfter("ImageBanner01", (_, field) => (field("heading").type = "link")), /a link field's prop is typed TLink, not TText/);
  });

  test("a default is one destination of a known kind, or null", () => {
    assertRefused(problemsAfter("ImageBanner01", (_, field) => (field("link").default = { type: "page" })), /isn't a value this link field takes/);
    assertRefused(problemsAfter("ImageBanner01", (_, field) => (field("link").default = { type: "blog", handle: "news" })), /isn't a value this link field takes/);
    assertRefused(
      problemsAfter("ImageBanner01", (_, field) => (field("link").default = { type: "collection", handle: "sale", url: "https://x.example" })),
      /isn't a value this link field takes/,
    );
  });
});

describe("a list's columns", () => {
  test("a Shopify picker's column is typed for what it keeps in the list's item", () => {
    const column = (field, prop) => field("slides").itemFields.find((candidate) => candidate.prop === prop);
    assertRefused(
      problemsAfter("BannerCarousel01", (_, field) => (column(field, "link").type = "shopifyCollectionHandle")),
      /a shopifyCollectionHandle column is typed TShopifyCollectionHandle in the list's item, not TLink/,
    );
  });

  test("a column the list editor can't draw", () => {
    assertRefused(problemsAfter("BannerCarousel01", (_, field) => (field("slides").itemFields[0].type = "typography")), /a list column is one of/);
  });
});

describe("Common Buttons", () => {
  test("a field they fill never hides", () => {
    assertRefused(
      problemsAfter("ProductCarousel01", (_, field) => (field("cartIcon").showWhen = { showViewAll: true })),
      /Common Buttons fill "cartIcon" \(useAppSettings\(\)\.buttons\.cartIcon\), which the panel can't see per tile, so it never hides/,
    );
  });

  test("…nor through its section's showWhen", () => {
    assertRefused(problemsAfter("ProductCarousel01", (_, __, section) => (section("quickAdd").showWhen = { showViewAll: true })), /Common Buttons fill "addToCartLabel" .*\(its section's/);
  });

  test("a field they fill decides nothing", () => {
    assertRefused(
      problemsAfter("ProductCarousel01", (_, field) => (field("imageBackgroundColor").showWhen = { imageFit: "contain" })),
      /names "imageFit", which the app's Common Buttons fill \(useAppSettings\(\)\.productPhotos\.fit\)/,
    );
  });

  test("they are read from the screens and the wirings: each useLLGroup's app settings, under the tile's own prop names", () => {
    const { bundles, propsByTile, problems } = readCommonButtons();
    assert.deepEqual(problems, []);
    assert.deepEqual([...bundles.get("productPhotos.aspectRatio")], ["imageAspectRatio"]);
    for (const tile of ["ProductCarousel01", "ProductGridSection01", "ProductTabs01"]) {
      assert.deepEqual([...propsByTile.get(tile).get("imageFit")], ["productPhotos.fit"], `${tile}'s wiring takes the photos' fit`);
    }
    // Allow Quick Add decides what Add to Cart does, not whether it shows (2026-10-22): it fills no tile's prop.
    assert.equal(bundles.get("buttons.allowQuickAdd"), undefined, "Allow Quick Add fills no tile's showQuickAdd");
    assert.ok(propsByTile.get("StoreHeader01").has("cartIcon"), "the screens pass the cart icon to StoreHeader01");
    assert.deepEqual([...propsByTile.get("StoreHeader01").get("wishlistIcon")], ["buttons.wishlistNotSavedIcon"], "the store header's Favorites button takes the wishlist icon");
    assert.ok(propsByTile.get("SettingsHeader01").has("favoritesIcon"), "SettingsHeader01's Favorites button takes the wishlist icon");
    assert.ok(propsByTile.get("UpcomingAuctionsRail01").has("favoriteNotSavedIcon"), "UpcomingAuctionsRail01's wiring takes the favourite stars");
    assert.ok(!propsByTile.get("RepeatOrders01").has("showQuickAdd"), "RepeatOrders01 takes the photos alone");
    assert.equal(propsByTile.get("CollectionsGrid01"), undefined, "CollectionsGrid01 takes none");
    // Swipe Photos (ENG-958, 2026-10-22): the grid's photos per card, from every screen that places it and its wiring.
    assert.deepEqual([...bundles.get("productPhotos.photosPerCard")], ["photosPerCard"], "Swipe Photos fills only the grid's photos per card");
    assert.deepEqual([...propsByTile.get("ProductGrid01").get("photosPerCard")], ["productPhotos.photosPerCard"], "ProductGrid01 takes Swipe Photos");
  });
});

// Decided 2026-10-22, Head of Engineering: a product card's Add to Cart fields show only while the tile's
// "Show Add to Cart" is on. It is on while unset (rule 15), so it says `"default": true`, as its code does.
describe("Add to Cart's card fields show only while Show Add to Cart is on (2026-10-22)", () => {
  const CARD_TILES = [
    "ProductGrid01",
    "ProductRecommendations01",
    "RecentlyViewed01",
    "ProductCarousel01",
    "ProductTabs01",
    "ProductGridSection01",
    "LiveShopButton01",
    "ReplayShopBar01",
  ];
  /** Each field of a tile's record by prop. */
  const fieldsOf = (tile) =>
    new Map(
      Object.values(readTileMeta(tile).liveLayer).flatMap((section) =>
        ["basic", "settings", "style"].flatMap((group) => (section[group] ?? []).map((field) => [field.prop, { section, field }])),
      ),
    );

  test("Show Add to Cart is on while unset, in the record as in the code", () => {
    for (const tile of CARD_TILES) {
      assert.equal(fieldsOf(tile).get("showQuickAdd").field.default, true, tile);
      assert.deepEqual(codeDefaultsOf(tile).get("showQuickAdd"), { value: true }, tile);
    }
  });

  test("its style, colours, sold-out words and screen-reader words follow it", () => {
    const behindIt = {
      ProductGrid01: ["quickAddStyle", "quickAddBarColor", "quickAddBarTextColor", "soldOutButtonTextColor", "addToCartAccessibilityLabel", "addingLabel"],
      RecentlyViewed01: ["quickAddButton", "quickAddColor", "quickAddTextColor", "soldOutButtonColor", "soldOutButtonTextColor", "soldOutLabel", "addToCartAccessibilityLabel", "addingLabel"],
      LiveShopButton01: ["soldOutLabel", "auctionLabel", "addToCartAccessibilityLabel", "addingLabel"],
      ReplayShopBar01: ["soldOutLabel", "auctionLabel", "soldOutButtonTextColor", "addToCartAccessibilityLabel", "addingLabel"],
    };
    for (const tile of ["ProductRecommendations01", "ProductCarousel01", "ProductTabs01", "ProductGridSection01"]) {
      behindIt[tile] = ["quickAddButton", "quickAddColor", "quickAddTextColor", "soldOutButtonColor", "soldOutButtonTextColor", "addToCartAccessibilityLabel", "addingLabel"];
    }
    for (const [tile, props] of Object.entries(behindIt)) {
      const fields = fieldsOf(tile);
      for (const prop of props) assert.deepEqual(effectiveShowWhen(fields.get(prop).section, fields.get(prop).field), { showQuickAdd: true }, `${tile}.${prop}`);
    }
  });

  test("what stays shown: the words and icon the Common Buttons fill, and sold-out words a badge shares", () => {
    for (const tile of CARD_TILES) {
      const fields = fieldsOf(tile);
      for (const prop of ["addToCartLabel", "cartIcon"]) {
        assert.equal(effectiveShowWhen(fields.get(prop).section, fields.get(prop).field), null, `${tile}.${prop}: the panel can't see the app-wide value`);
      }
    }
    // The sold-out badge says the same words: "either of two" can't be said, so they stay shown.
    for (const tile of ["ProductGrid01", "ProductRecommendations01", "ProductCarousel01", "ProductTabs01", "ProductGridSection01"]) {
      const { section, field } = fieldsOf(tile).get("soldOutLabel");
      assert.equal(effectiveShowWhen(section, field), null, tile);
    }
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
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("columns").default = "lots")), /"lots" isn't a value this slider field takes/);
    assertRefused(problemsAfter("CollectionsGrid01", (_, field) => (field("layout").default = "carousel")), /"carousel" isn't a value this layout field takes/);
  });
});

describe("the Layout (rule 16)", () => {
  /** A sixth design, as the first: what the tests below add or break. */
  const sixth = (meta, id = "masonry") => ({ ...structuredClone(meta.layouts[0]), id, label: "Masonry" });

  test("at most 5 layouts: a 6th is a new tile", () => {
    assertRefused(
      problemsAfter("CollectionsGrid01", (meta) => meta.layouts.push(sixth(meta))),
      /6 layouts; a tile has at most 5 \(decided 2026-10-18, Head of Engineering\)\. A 6th layout is a new tile \(CollectionsGrid02\)/,
    );
  });

  test("one layout is no choice", () => {
    assertRefused(problemsAfter("VideoGrid01", (meta) => meta.layouts.splice(1)), /1 layout is no choice/);
  });

  test("each is a design the tile draws, named once, with its picture", () => {
    assertRefused(problemsAfter("VideoGrid01", (meta) => (meta.layouts[1].id = "masonry")), /"masonry" isn't a layout VideoGrid01 draws \(its props' layout takes "row", "grid"\)/);
    assertRefused(problemsAfter("VideoGrid01", (meta) => (meta.layouts[1].id = "row")), /id "row" twice/);
    assertRefused(problemsAfter("VideoGrid01", (meta) => (meta.layouts[1].picture = "http://cdn.example.com/grid.jpg")), /"picture" is the https address of the layout's picture/);
    assertRefused(problemsAfter("VideoGrid01", (meta) => (meta.layouts[1].label = " ")), /needs a "label", the words over its picture/);
    assertRefused(problemsAfter("VideoGrid01", (meta) => (meta.layouts[1].fixture = "grid")), /"fixture" isn't part of a layout/);
  });

  test("a layout that is a plain choice", () => {
    assertRefused(problemsAfter("VideoGrid01", (meta, field) => {
      delete meta.layouts;
      field("layout").type = "enum";
      field("layout").options = [{ value: "row", label: "Row" }, { value: "grid", label: "Grid" }];
    }), /a tile's layout is a set of designs: type "layout"/);
  });

  test("the field is the Layout, first in the first section's Basic, always shown", () => {
    assertRefused(
      problemsAfter("VideoGrid01", (meta) => {
        const [layout, ...rest] = meta.liveLayer.videos.basic;
        meta.liveLayer.videos.basic = [...rest, layout];
      }),
      /the Layout is the first field of the first section's basic \(liveLayer\.videos\.basic\[0\]\)/,
    );
    assertRefused(problemsAfter("VideoGrid01", (_, field) => (field("layout").type = "enum")), /a tile's layout is a set of designs: type "layout"/);
    assertRefused(problemsAfter("VideoGrid01", (_, field) => (field("layout").showWhen = { hide: false })), /the Layout always shows/);
    assertRefused(problemsAfter("VideoGrid01", (_, field) => (field("layout").default = "grid")), /the first layout's id, "row": a drop with nothing set looks like the first layout/);
    assertRefused(problemsAfter("VideoGrid01", (meta) => delete meta.layouts), /"layouts" is missing/);
  });

  test("every layout sets the same fields, so picking one resets what another set", () => {
    assertRefused(problemsAfter("VideoGrid01", (meta) => delete meta.layouts[1].values.cornerRadius), /every layout sets the same fields.* it leaves out cornerRadius/);
    assertRefused(problemsAfter("VideoGrid01", (meta) => (meta.layouts[1].values.gap = 8)), /it sets gap, which layouts\[0\] doesn't/);
  });

  test("what a layout sets: a look field of its own tile, by its prop, to a value its control holds", () => {
    const setting = (prop, value) => (meta) => {
      for (const layout of meta.layouts) layout.values[prop] = value;
    };
    assertRefused(problemsAfter("VideoGrid01", setting("card.gap", 8)), /a prop's name, without dots/);
    assertRefused(problemsAfter("VideoGrid01", setting("layout", "grid")), /never hold the layout itself/);
    assertRefused(problemsAfter("VideoGrid01", setting("shadow", 2)), /not a field of VideoGrid01/);
    assertRefused(problemsAfter("VideoGrid01", setting("title", "Our videos")), /a text field is content the PM gives; a layout sets only look/);
    assertRefused(problemsAfter("ProductPageBottomBar01", setting("cartIcon", "bag-outline")), /the app's Common Buttons fill "cartIcon"/);
    assertRefused(problemsAfter("SuggestionPills01", (meta) => {
      for (const layout of meta.layouts) layout.values.items = [];
    }), /a shopifyResourceList field is content the PM gives/);
    assertRefused(problemsAfter("VideoGrid01", setting("cornerRadius", 40)), /40 isn't a value this slider field holds/);
    assertRefused(problemsAfter("VideoGrid01", setting("captionColor", "pinkish")), /"pinkish" isn't a value this color field holds/);
    assertRefused(problemsAfter("VideoGrid01", setting("spacing", { paddingTop: -4 })), /isn't a value this spacing field holds/);
    assertRefused(problemsAfter("VideoGrid01", setting("captionTypography", { fontSize: "big" })), /isn't a value this typography field holds/);
  });

  test("the first layout is the tile's own defaults", () => {
    assertRefused(problemsAfter("VideoGrid01", (meta) => (meta.layouts[0].values.captionLines = "1")), /"1", but VideoGrid01's code uses "2" when "captionLines" is unset: the first layout is the tile's own defaults/);
    assertRefused(
      problemsAfter("VideoGrid01", (meta) => {
        for (const layout of meta.layouts) layout.values.spacing = { paddingTop: 8 };
      }),
      /a spacing the code gives no default is \{\}, which draws the tile's own/,
    );
  });

  test("only the tile's own Layout is a layout: a part's look is \"… Style\"", () => {
    assertRefused(problemsAfter("CollectionHeader01", (_, field) => (field("sortSheetLayout").label = "Sort Sheet Layout")), /only the tile's own Layout is called a layout; a part's look is "… Style"/);
    assertRefused(problemsAfter("CollectionHeader01", (_, field) => (field("sortSheetLayout").type = "layout")), /only the "layout" prop is a Layout/);
  });
});

describe("a choice: buttons for up to 5, a dropdown for more", () => {
  test("an enum of 5 or fewer is a radio", () => {
    assertRefused(problemsAfter("VideoGrid01", (_, field) => (field("captionLines").type = "enum")), /4 choices are buttons: "radio", not a dropdown/);
  });

  test("a radio of more than 5 is an enum", () => {
    assertRefused(
      problemsAfter("VideoGrid01", (_, field) => {
        field("captionLines").options.push({ value: "4", label: "4" }, { value: "5", label: "5" });
      }),
      /6 choices are a dropdown's: "enum" \(a radio has at most 5\)/,
    );
  });

  test("a radio names its choices like an enum", () => {
    assertRefused(problemsAfter("VideoGrid01", (_, field) => (field("captionLines").options = [])), /radio needs options/);
    assertRefused(problemsAfter("VideoGrid01", (_, field) => (field("titleAlign").showWhen = { captionLines: "9" })), /"captionLines" can't be "9" \(it takes one of "0", "1", "2", "3"\)/);
  });
});

describe("an alignment: left, center or right, as the dashboard's alignment icons", () => {
  test("a plain choice of left and center is an alignment", () => {
    assertRefused(
      problemsAfter("VideoGrid01", (_, field) => {
        field("titleAlign").type = "radio";
        field("titleAlign").options = [{ value: "left", label: "Left" }, { value: "center", label: "Centre" }];
      }),
      /a choice of left, center is an alignment: "type": "alignment"/,
    );
  });

  test("its options: some of left, center, right, in that order, each once", () => {
    assertRefused(problemsAfter("VideoGrid01", (_, field) => (field("titleAlign").options = [{ value: "center" }, { value: "left" }])), /an alignment's options are 2 or 3 of/);
    assertRefused(problemsAfter("VideoGrid01", (_, field) => (field("titleAlign").options = [{ value: "left" }, { value: "centre" }])), /an alignment's options are 2 or 3 of/);
  });

  test("it names its default when the code has one", () => {
    assertRefused(problemsAfter("VideoGrid01", (_, field) => delete field("titleAlign").default), /an alignment names its default, the code's: "default": "left"/);
  });


  test("a side choice is a radio with its words, never an alignment", () => {
    assertRefused(
      problemsAfter("ImageBanner01", (_, field) => {
        field("picturePosition").type = "alignment";
        field("picturePosition").options = [{ value: "left" }, { value: "right" }];
      }),
      /a side choice such as "picturePosition" is a "radio" with its words, "Left" and "Right"/,
    );
    // A radio of left and right on a side choice is right as it is.
    assert.deepEqual(problemsAfter("LiveHeader01", () => undefined), []);
  });
});

describe("labels fit the panel: at most 36 characters as it shows them", () => {
  test("a label too long, its group's name trimmed off first", () => {
    assertRefused(
      problemsAfter("VideoGrid01", (_, field) => (field("gap").label = "Gap Between the Cards, Above and Below Each Row")),
      /"Gap Between the Cards, Above and Below Each Row" is 47 characters; a label is at most 36/,
    );
    // Under "Videos", "Videos Gap Between the Cards in the Row" shows as "Gap Between the Cards in the Row" (32).
    assert.deepEqual(problemsAfter("VideoGrid01", (_, field) => (field("gap").label = "Videos Gap Between the Cards in the Row")), []);
  });

  test("a choice too long", () => {
    assertRefused(
      problemsAfter("VideoGrid01", (_, field) => (field("titleAlign").options[0].label = "At the left, under the heading's own line")),
      /the choice "At the left, under the heading's own line" is 41 characters/,
    );
  });
});

test("a number, a spacing box and a typography are Advanced (rule 18)", () => {
  for (const prop of ["gap", "spacing", "captionTypography"]) {
    assertRefused(problemsAfter("VideoGrid01", (_, field) => delete field(prop).advanced), /is fine-tuning, behind "Show advanced": "advanced": true/);
  }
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

describe("the tabs (decided 2026-10-27): Basic is the essentials, Settings what shows and how, Style the look", () => {
  /** Moves `prop` from wherever it is into `group` of the same section. */
  const moveTo = (prop, group) => (meta) => {
    for (const section of Object.values(meta.liveLayer)) {
      for (const from of ["basic", "settings", "style"]) {
        const at = (section[from] ?? []).findIndex((field) => field.prop === prop);
        if (at < 0) continue;
        const [field] = section[from].splice(at, 1);
        (section[group] ??= []).push(field);
        return;
      }
    }
  };

  test("a collection picker out of Basic", () => {
    assertRefused(problemsAfter("ImageBanner01", moveTo("link", "settings")), /a link field is what the tile shows or where a tap goes, so its tab is Basic, not Settings/);
  });

  test("a colour in Basic or Settings", () => {
    assertRefused(problemsAfter("ImageBanner01", moveTo("headingColor", "basic")), /a color field is the look, so its tab is Style, not Basic/);
  });

  test("words beside the tile's main ones in Basic", () => {
    assertRefused(problemsAfter("ImageBanner01", moveTo("accessibilityLabel", "basic")), /"accessibilityLabel" is words beside the tile's main ones, so its tab is Settings, not Basic/);
  });

  test("the tile's heading out of Basic", () => {
    assertRefused(problemsAfter("ImageBanner01", moveTo("heading", "style")), /"heading" is the tile's main words, so its tab is Basic, not Style/);
  });

  test("an icon outside Settings", () => {
    assertRefused(problemsAfter("MenuLink01", moveTo("icon", "style")), /an icon is which glyph a part shows, so its tab is Settings, not Style/);
  });

  test("a switch, a choice or a number in Basic", () => {
    assertRefused(problemsAfter("ImageBanner01", moveTo("hide", "basic")), /a boolean is a setting or a look, never an essential/);
    assertRefused(problemsAfter("ImageBanner01", moveTo("cornerRadius", "basic")), /a slider is a setting or a look, never an essential/);
  });

  test("a logo beside the picture in Basic", () => {
    assertRefused(problemsAfter("ImageBanner01", moveTo("logoUrl", "basic")), /"logoUrl" is a picture beside the one the tile shows, so its tab is Settings, not Basic/);
  });
});
