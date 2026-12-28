import { AccessibilityInfo, Dimensions, StyleSheet } from "react-native";
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent, within } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile } from "@/test/renderTile";
import { fixtures, products } from "./fixtures";
import ProductCarousel01 from "./index";

/**
 * The card (`ProductCard.tsx`) and the heading, View All and messages (`SectionParts.tsx`) are the same
 * files in ProductCarousel01, ProductGridSection01 and ProductTabs01: every card option is tested here,
 * and each of the others tests what it draws round them.
 */

const { colors } = THEME;

afterEach(() => {
  // React Native's own stand-in for AccessibilityInfo is a mock already, so a spy on it keeps its calls.
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

/** A card in the row is a share of the window's width. */
const cardWidthAt = (share: number) => Math.round(Dimensions.get("window").width * share);

/** The photo at the top of a card, found by the card's label. */
const photoOf = (cardName: string) => screen.getByRole("button", { name: cardName }).children[0];

/** The card's frame (its width, corners and border), around its link and its Add to Cart button. */
const cardOf = (cardName: string) => screen.getByRole("button", { name: cardName }).parent;

/** What holds a card in the row: the card and the gap after it. */
const holderOf = (cardName: string) => cardOf(cardName)?.parent;

/** The product cards on screen (each card's link is named by its title and price). */
const productCards = () => screen.queryAllByRole("button", { name: /, \$\d/ });

/** The sideways list the row is drawn in. */
const sidewaysLists = () => screen.container.queryAll((element) => typeof element.type === "string" && element.props.horizontal === true);

/** What holds a card's name and price. */
const textOf = (title: string) => screen.getByText(title).parent;

/** The picture behind the cards: the one image with the campaign's address. */
const picture = () =>
  screen.container.queryAll((element) => typeof element.type === "string" && element.props.source?.uri === "https://cdn.shopify.com/s/files/1/files/summer-campaign_1200x.jpg")[0];

describe("ProductCarousel01", () => {
  test("shows Featured Products as a heading, View All, and a card per product named by its title and price", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.fieldsUnset} />);
    expect(screen.getByRole("header", { name: "Featured Products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Gilded Oval Mirror, $34.99" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pearl Drop Earrings, $42.99" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Mystery Gift Box, $42.99" })).toBeOnTheScreen();
    expect(screen.getAllByText("$42.99")).toHaveLength(3);
  });

  test("a sideways row: cards 42% of the screen wide, 12 apart, none after the last, square photos, two title lines", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.fieldsUnset} />);
    expect(sidewaysLists()).toHaveLength(1);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.42), borderRadius: 8, borderWidth: 1 });
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 12 });
    expect(holderOf("Mystery Gift Box, $42.99")).not.toHaveStyle({ paddingRight: 12 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 2);
  });

  test("a tap on a card opens that product, and View All goes where the screen says", async () => {
    const onPressProduct = jest.fn();
    const onPressViewAll = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductCarousel01 {...fixtures.row} onPressProduct={onPressProduct} onPressViewAll={onPressViewAll} />);
    await user.press(screen.getByRole("button", { name: "Gilded Oval Mirror, $34.99" }));
    expect(onPressProduct).toHaveBeenCalledWith(products.onSale);
    await user.press(screen.getByRole("button", { name: "View All: Featured Products" }));
    expect(onPressViewAll).toHaveBeenCalledTimes(1);
  });

  test("strikes the compare-at price through on a product that's on sale, in the PM's colour; the PM can hide it", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.row} />);
    expect(screen.getByText("$48.00")).toHaveStyle({ textDecorationLine: "line-through", color: "#707070" });
    await renderTile(<ProductCarousel01 {...fixtures.row} {...fixtures.ownTextColors} />);
    expect(screen.getByText("$48.00")).toHaveStyle({ color: "#101010" });
    await renderTile(<ProductCarousel01 {...fixtures.compareAtHidden} />);
    expect(screen.getByText("$34.99")).toBeOnTheScreen();
    expect(screen.queryByText("$48.00")).not.toBeOnTheScreen();
  });

  test("draws the product's photo, its first image when it has no featured one, and a blank square with neither", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.row} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/product-11_660x.jpg" });
    expect(photoOf("Pearl Drop Earrings, $42.99")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/earrings-front_660x.jpg" });
    expect(photoOf("Mystery Gift Box, $42.99")).not.toHaveProp("source");
    expect(photoOf("Mystery Gift Box, $42.99")).toHaveStyle({ aspectRatio: 1, backgroundColor: "#F1F1F1" });
  });

  test("renders nothing when the PM hides it (even while it fails), for an empty collection, or with none chosen", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<ProductCarousel01 {...fixtures.sectionHidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ProductCarousel01 {...fixtures.sectionHiddenWhileFailing} />);
    expect(drawnByTile()).toHaveLength(0);
    expect(announce).not.toHaveBeenCalled();
    await renderTile(<ProductCarousel01 {...fixtures.emptyCollection} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ProductCarousel01 {...fixtures.noCollection} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("8 of a longer page by default, the PM's number, held to 2–12, and 8 for a number that isn't one", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.manyProducts} />);
    expect(productCards()).toHaveLength(8);
    expect(screen.queryByRole("button", { name: "Cotton Tee No. 9, $42.99" })).not.toBeOnTheScreen();
    await renderTile(<ProductCarousel01 {...fixtures.fewerProducts} />);
    expect(productCards()).toHaveLength(3);
    await renderTile(<ProductCarousel01 {...fixtures.mostProducts} />);
    expect(productCards()).toHaveLength(12);
    await renderTile(<ProductCarousel01 {...fixtures.productCountTooBig} />);
    expect(productCards()).toHaveLength(12);
    await renderTile(<ProductCarousel01 {...fixtures.productCountTooSmall} />);
    expect(productCards()).toHaveLength(2);
    await renderTile(<ProductCarousel01 {...fixtures.badProductCount} />);
    expect(productCards()).toHaveLength(8);
  });
});

describe("ProductCarousel01 while loading, and on an error", () => {
  test("loading: the heading, View All and a spinner in the brand colour, announced to screen readers; no cards", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.loading} />);
    expect(screen.getByRole("header", { name: "Featured Products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Loading products" })).toHaveProp("color", colors.primary.light);
    expect(productCards()).toHaveLength(0);
    await renderTile(<ProductCarousel01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Fetching the collection" })).toBeOnTheScreen();
    await renderTile(<ProductCarousel01 {...fixtures.loadingLabelCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading products" })).toBeOnTheScreen();
  });

  test("an error: the heading, a line (announced to VoiceOver) and Retry, which asks the screen again", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductCarousel01 {...fixtures.error} onRetry={onRetry} />);
    expect(screen.getByRole("header", { name: "Featured Products" })).toBeOnTheScreen();
    expect(screen.getByRole("alert", { name: "Couldn't load products" })).toHaveStyle({ color: "#707070", fontSize: 14, textAlign: "center" });
    expect(announce).toHaveBeenCalledWith("Couldn't load products");
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toHaveStyle({ backgroundColor: colors.primary.light, borderRadius: 8 });
    expect(screen.getByText("Retry")).toHaveStyle({ color: colors.onPrimary.light });
    await user.press(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("the PM's error words; emptied ones fall back; with nothing for Retry to do, the line alone", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.errorRelabelled} />);
    expect(screen.getByRole("alert", { name: "These didn't load" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeOnTheScreen();
    await renderTile(<ProductCarousel01 {...fixtures.errorLabelsCleared} />);
    expect(screen.getByRole("alert", { name: "Couldn't load products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
    await renderTile(<ProductCarousel01 {...fixtures.errorWithNoRetry} />);
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeOnTheScreen();
  });

  test("a failed refresh keeps the cards already shown, without an error", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<ProductCarousel01 {...fixtures.errorWithProducts} />);
    expect(productCards()).toHaveLength(4);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(announce).not.toHaveBeenCalled();
  });
});

describe("ProductCarousel01's heading", () => {
  test("the PM's heading, none when hidden, and never an empty one", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ownHeading} />);
    expect(screen.getByRole("header", { name: "Summer Edit" })).toHaveStyle({ color: colors.onBackground.light, paddingHorizontal: 16 });
    await renderTile(<ProductCarousel01 {...fixtures.headingHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(productCards()).toHaveLength(4);
    await renderTile(<ProductCarousel01 {...fixtures.headingCleared} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("at the left by default; centred alone, centred in the room left of View All, and its pill centred", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ownHeading} />);
    expect(screen.getByRole("header", { name: "Summer Edit" })).not.toHaveStyle({ textAlign: "center" });
    await renderTile(<ProductCarousel01 {...fixtures.headingCentred} />);
    expect(screen.getByRole("header", { name: "Summer Edit" })).toHaveStyle({ textAlign: "center", paddingHorizontal: 16, paddingBottom: 12 });
    await renderTile(<ProductCarousel01 {...fixtures.headingCentredBesideViewAll} />);
    const heading = screen.getByRole("header", { name: "Summer Edit" });
    expect(heading).toHaveStyle({ textAlign: "center", flex: 1 });
    expect(heading.parent).toContainElement(screen.getByRole("button", { name: "View All: Summer Edit" }));
    await renderTile(<ProductCarousel01 {...fixtures.headingCentredOnPill} />);
    expect(screen.getByRole("header", { name: "SALE" }).parent).toHaveStyle({ alignSelf: "center", borderRadius: 9999 });
  });

  test("on a pill: the words on a rounded patch in the PM's colour beside View All; the brand colour alone", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.headingOnPill} />);
    const heading = screen.getByRole("header", { name: "SALE" });
    expect(heading).toHaveStyle({ color: colors.onPrimary.light });
    expect(heading.parent).toHaveStyle({ alignSelf: "flex-start", borderRadius: 9999, paddingHorizontal: 14, backgroundColor: "#8D6E63" });
    expect(heading.parent?.parent?.parent).toContainElement(screen.getByRole("button", { name: "View All: SALE" }));
    await renderTile(<ProductCarousel01 {...fixtures.headingOnPillAlone} />);
    expect(screen.getByRole("header", { name: "SALE" }).parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByRole("header", { name: "SALE" }).parent?.parent).toHaveStyle({ paddingHorizontal: 16, paddingBottom: 12 });
  });
});

describe("ProductCarousel01's View All", () => {
  test("sits at the heading's right, outlined in ink, named with the heading", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.listingLook} />);
    const viewAll = screen.getByRole("button", { name: "View All: Featured Products" });
    const row = screen.getByRole("header", { name: "Featured Products" }).parent;
    expect(row).toHaveStyle({ flexDirection: "row", paddingHorizontal: 16, paddingBottom: 12 });
    expect(row).toContainElement(viewAll);
    expect(viewAll).toHaveStyle({ marginLeft: "auto", borderWidth: 1, borderRadius: 0, borderColor: colors.onBackground.light });
  });

  test("takes the PM's words, screen-reader words, colours, border, corners and size", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ownViewAll} />);
    expect(screen.getByRole("button", { name: "See every product in Featured Products" })).toHaveStyle({ borderWidth: 2, borderRadius: 12, borderColor: "#9AB3D5" });
    expect(screen.getByText("Shop All")).toHaveStyle({ color: "#2B4C7E", fontSize: 14 });
  });

  test("off, alone without a heading, by its words alone with the heading emptied, and not at all with nowhere to go", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.viewAllOff} />);
    expect(screen.queryByText("View All")).not.toBeOnTheScreen();
    await renderTile(<ProductCarousel01 {...fixtures.viewAllWithoutHeading} />);
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toHaveStyle({ marginLeft: "auto" });
    await renderTile(<ProductCarousel01 {...fixtures.viewAllWithHeadingCleared} />);
    expect(screen.getByRole("button", { name: "View All" })).toBeOnTheScreen();
    await renderTile(<ProductCarousel01 {...fixtures.viewAllWithNoAction} />);
    expect(screen.queryByText("View All")).not.toBeOnTheScreen();
  });

  test("under the cards, in the middle, last in the section", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.viewAllUnderCards} />);
    const viewAll = screen.getByRole("button", { name: "View All: Denim" });
    expect(viewAll).toHaveStyle({ alignSelf: "center", marginTop: 12, borderWidth: 0 });
    const [tileRoot] = drawnByTile();
    expect(typeof tileRoot !== "string" && tileRoot.children.at(-1)).toBe(viewAll);
    expect(screen.getByRole("header", { name: "Denim" })).toHaveStyle({ paddingHorizontal: 16 });
  });

  test("a bad publish: cleared words fall back, a border or corners that aren't numbers keep the defaults, numbers stop at the ends", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.badNewOptions} />);
    // The heading was a number: no heading, and View All is named by its words.
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View All" })).toHaveStyle({ borderWidth: 1, borderRadius: 0 });
    await renderTile(<ProductCarousel01 {...fixtures.newNumbersTooBig} />);
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toHaveStyle({ borderWidth: 2, borderRadius: 20 });
    await renderTile(<ProductCarousel01 {...fixtures.newNumbersTooSmall} />);
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toHaveStyle({ borderWidth: 0, borderRadius: 0 });
  });
});

describe("ProductCarousel01's cards", () => {
  test("take the PM's photo shape, title lines, card width, corners and border", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ownCardShape} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.5), borderRadius: 12, borderWidth: 0 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 4 / 5 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 1);
  });

  test("still draw, with their own settings, when a bad publish sends words and values off the list", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.badLiveLayerValues} />);
    expect(productCards()).toHaveLength(4);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.42), borderRadius: 8 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 2);
    const [tileRoot] = drawnByTile();
    expect(tileRoot).toHaveStyle({ marginTop: 24, marginBottom: 8 });
    expect(tileRoot).not.toHaveStyle({ paddingLeft: -4 });
    await renderTile(<ProductCarousel01 {...fixtures.badNumbersTooBig} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.6), borderRadius: 16 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 3);
  });

  test("photos fill their shape by default; whole when the PM says, and anything else fills", async () => {
    const photoFits = () =>
      screen.container
        .queryAll((element) => typeof element.type === "string" && typeof element.props.resizeMode === "string" && !!element.props.source?.uri)
        .map((element) => element.props.resizeMode as string);
    await renderTile(<ProductCarousel01 {...fixtures.row} />);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
    await renderTile(<ProductCarousel01 {...fixtures.row} imageFit="contain" />);
    expect(new Set(photoFits())).toEqual(new Set(["contain"]));
    await renderTile(<ProductCarousel01 {...fixtures.row} imageFit={"stretch" as "cover"} />);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
  });

  test("8 round the name and price and 3.5 between them by default; the PM's over the tile's own; a bad publish keeps the tile's own", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.row} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8, gap: 3.5 });
    await renderTile(<ProductCarousel01 {...fixtures.ownTextSpacing} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingTop: 10, paddingRight: 8, paddingBottom: 4, paddingLeft: 8, gap: 6 });
    await renderTile(<ProductCarousel01 {...fixtures.badTextSpacing} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingTop: 8, paddingLeft: 8, paddingBottom: 6, gap: 3.5 });
    await renderTile(<ProductCarousel01 {...fixtures.newNumbersTooBig} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ gap: 12 });
  });

  test("centres the name and the price; left by default, and for anything but centre", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.listingLook} />);
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("$34.99").parent).toHaveStyle({ justifyContent: "center" });
    await renderTile(<ProductCarousel01 {...fixtures.row} />);
    expect(screen.getByText("Sage Linen Wrap Top")).not.toHaveStyle({ textAlign: "center" });
    await renderTile(<ProductCarousel01 {...fixtures.badNewOptions} />);
    expect(screen.getByText("Sage Linen Wrap Top")).not.toHaveStyle({ textAlign: "center" });
  });

  test("the row's gap: the PM's, held to 4–24, and 12 for a word", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ownCardLook} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 20 });
    await renderTile(<ProductCarousel01 {...fixtures.newNumbersTooBig} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 24 });
    await renderTile(<ProductCarousel01 {...fixtures.newNumbersTooSmall} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 4 });
    await renderTile(<ProductCarousel01 {...fixtures.badNewOptions} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 12 });
  });

  test("the card's border in the theme's border colour by default, or the PM's; no room inside by default, the PM's moves the badge and icon", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.row} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ borderColor: "#E2E2E2", backgroundColor: "#FFFFFF" });
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).not.toHaveStyle({ paddingTop: 6 });
    await renderTile(<ProductCarousel01 {...fixtures.ownCardLook} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ borderColor: "#D7CCC8" });
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toHaveStyle({ paddingTop: 6, paddingRight: 4, paddingLeft: 4 });
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })[0]).toHaveStyle({ top: 12, right: 10 });
    expect(screen.getByText("Save $13.01").parent).toHaveStyle({ top: 12, left: 10 });
  });

  test("the photo beside the words: at the card's left, 80 wide by default, the PM's held to 48–160", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.photoBesideWords} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.46) });
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toHaveStyle({ flexDirection: "row", alignItems: "flex-start" });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: 64, aspectRatio: 1 });
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ flex: 1, alignSelf: "center", paddingLeft: 8 });
    await renderTile(<ProductCarousel01 {...fixtures.photoBesideOutlinedAddToCart} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: 80 });
    await renderTile(<ProductCarousel01 {...fixtures.newSlidersTooBig} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: 160 });
    await renderTile(<ProductCarousel01 {...fixtures.newSlidersTooSmall} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: 48 });
  });

  test("beside the photo, the outlined Add to Cart under the words with room kept for it, the filled one a plate across the words' side", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.photoBesideOutlinedAddToCart} />);
    const button = screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" });
    expect(button).toHaveStyle({ position: "absolute", left: 88, right: 8, bottom: 8, borderWidth: 1, borderRadius: 20 });
    expect(insideAnotherControl(button)).toBe(false);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingBottom: 56 });
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })[0]).toHaveStyle({ position: "absolute", top: 6, left: 40 });
    await renderTile(<ProductCarousel01 {...fixtures.photoBesideWithAddToCart} />);
    expect(screen.getByRole("button", { name: "Add to cart, Sage Linen Wrap Top" })).toHaveStyle({
      position: "absolute",
      left: 96,
      right: 8,
      bottom: 8,
      borderRadius: 0,
      backgroundColor: colors.onBackground.light,
    });
  });

  test("round photos: a circle (from a portrait shape too) and an oval with round ends; square corners by default", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.circlePhotos} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1, borderRadius: 9999, overflow: "hidden" });
    expect(screen.queryByText("$42.99")).not.toBeOnTheScreen();
    await renderTile(<ProductCarousel01 {...fixtures.circleFromPortraitShape} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1, borderRadius: 9999 });
    await renderTile(<ProductCarousel01 {...fixtures.ovalPhotos} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 2 / 3, borderRadius: 9999 });
    expect(screen.getByRole("button", { name: "Explore: Dog Beddings" })).toHaveStyle({ borderWidth: 0 });
    await renderTile(<ProductCarousel01 {...fixtures.row} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).not.toHaveStyle({ borderRadius: 9999 });
  });

  test("an arrow inside the card's link, the PM's icon, and the default for a name the set doesn't have", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.unknownArrowIcon} />);
    const arrows = screen.getAllByTestId("icon:arrow-forward");
    expect(arrows).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toContainElement(arrows[0]);
    await renderTile(<ProductCarousel01 {...fixtures.unknownArrowIcon} arrowIcon="chevron-forward" />);
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(4);
  });

  test("values off each list keep the default look: square photos above the words, the price, no arrow, the favourite on the photo", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.badLayoutOptions} />);
    expect(sidewaysLists()).toHaveLength(1);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: "100%", aspectRatio: 1 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).not.toHaveStyle({ borderRadius: 9999 });
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).not.toHaveStyle({ flexDirection: "row" });
    expect(screen.getByText("$34.99")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:arrow-forward")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })[0]).toHaveStyle({ position: "absolute", top: 6, right: 6 });
    expect(screen.getByRole("header", { name: "Featured Products" }).parent).toContainElement(screen.getByRole("button", { name: "View All: Featured Products" }));
  });
});

describe("ProductCarousel01's layouts and its picture", () => {
  test("Over a Picture: the picture under the heading, the section's width, the cards pulled up over its lower part", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.overPicture} />);
    expect(picture()).toHaveStyle({ width: "100%", height: 300 });
    expect(sidewaysLists()[0]?.parent).toHaveStyle({ marginTop: -110 });
    expect(productCards()).toHaveLength(6);
  });

  test("280 high and 120 over by default; held to their ranges, never past the picture's top", async () => {
    const url = "https://cdn.shopify.com/s/files/1/files/summer-campaign_1200x.jpg";
    await renderTile(<ProductCarousel01 {...fixtures.row} layout="overPicture" backgroundImageUrl={url} />);
    expect(picture()).toHaveStyle({ height: 280 });
    expect(sidewaysLists()[0]?.parent).toHaveStyle({ marginTop: -120 });
    await renderTile(<ProductCarousel01 {...fixtures.newSlidersTooBig} />);
    expect(picture()).toHaveStyle({ height: 480 });
    expect(sidewaysLists()[0]?.parent).toHaveStyle({ marginTop: -240 });
    await renderTile(<ProductCarousel01 {...fixtures.newSlidersTooSmall} />);
    expect(picture()).toHaveStyle({ height: 120 });
    // Nothing over the picture: the cards start under it, straight in the section.
    expect(sidewaysLists()[0]?.parent).toBe(drawnByTile()[0]);
    await renderTile(<ProductCarousel01 {...fixtures.row} layout="overPicture" backgroundImageUrl={url} backgroundImageHeight={160} cardsOverlap={200} />);
    expect(sidewaysLists()[0]?.parent).toHaveStyle({ marginTop: -160 });
  });

  test("the spinner sits under the picture, not over it; another layout draws no picture left from Over a Picture", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.pictureWhileLoading} />);
    expect(picture()).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Loading products" }).parent?.parent).not.toHaveStyle({ marginTop: -120 });
    await renderTile(<ProductCarousel01 {...fixtures.pictureWithAnotherLayout} />);
    expect(picture()).toBeUndefined();
    await renderTile(<ProductCarousel01 {...fixtures.badLayoutOptions} />);
    expect(picture()).toBeUndefined();
  });

  test("each layout's look: Bordered, Photo Beside, Round Photos", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.bordered} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.56), borderRadius: 0, borderWidth: 1, backgroundColor: colors.background.light });
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toHaveStyle({ paddingTop: 10, paddingLeft: 10 });
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ marginLeft: 10, marginRight: 10, marginBottom: 10, borderRadius: 0 });
    await renderTile(<ProductCarousel01 {...fixtures.photoBeside} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: 88 });
    await renderTile(<ProductCarousel01 {...fixtures.roundPhotos} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ borderRadius: 9999 });
    expect(screen.getAllByTestId("icon:add")).toHaveLength(6);
  });
});

describe("ProductCarousel01's favourite icon", () => {
  test("off by default", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.row} favoriteIds={[products.onSale.id]} />);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
  });

  test("on each photo's top right, a plain star by default (no circle), saved on a favourite, and a tap passes the product to the screen", async () => {
    const onToggleFavorite = jest.fn();
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductCarousel01 {...fixtures.listingLook} onToggleFavorite={onToggleFavorite} onPressProduct={onPressProduct} />);
    const favorite = screen.getByRole("button", { name: "Remove from wishlist" });
    expect(favorite).toBeSelected();
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })).toHaveLength(2);
    expect(favorite).toHaveStyle({ position: "absolute", top: 6, right: 6, width: 34, height: 34 });
    // "Plain star" (decided 2026-10-22, Head of Engineering; a heart in the D2C base): nothing behind it until a PM gives it a colour.
    expect(StyleSheet.flatten(favorite.props.style).backgroundColor).toBeUndefined();
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", colors.primary.light);
    // On a light photo the heart that isn't saved is its outline, in the brand colour: it still reads.
    for (const outline of screen.getAllByTestId("icon:heart-outline")) expect(outline).toHaveProp("color", colors.primary.light);
    expect(insideAnotherControl(favorite)).toBe(false);
    await user.press(favorite);
    expect(onToggleFavorite).toHaveBeenCalledWith(products.onSale);
    expect(onPressProduct).not.toHaveBeenCalled();
  });

  test("the PM's fill gives the star its 34pt circle again", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.listingLook} favoriteBackgroundColor="#FFFFFF" onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from wishlist" })).toHaveStyle({ width: 34, height: 34, borderRadius: 17, backgroundColor: "#FFFFFF" });
  });

  test("takes the PM's icons, screen-reader words and colours", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ownFavorites} />);
    expect(screen.getByRole("button", { name: "Take off wishlist" })).toHaveStyle({ backgroundColor: "#FCE4EC" });
    expect(screen.getAllByRole("button", { name: "Save to wishlist" })).toHaveLength(2);
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", "#C2185B");
  });

  test("beside the name: in its circle at the name's right, room kept for it, never inside the card's link", async () => {
    const onToggleFavorite = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductCarousel01 {...fixtures.heartBesideName} onToggleFavorite={onToggleFavorite} />);
    const saved = screen.getByRole("button", { name: "Remove from wishlist" });
    expect(saved).toHaveStyle({ alignSelf: "flex-end", width: 34, height: 34, marginRight: 8, backgroundColor: "#F1F1F1" });
    expect(saved.parent).toHaveStyle({ paddingTop: "125%" });
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingRight: 48 });
    expect(insideAnotherControl(saved)).toBe(false);
    await user.press(saved);
    expect(onToggleFavorite).toHaveBeenCalledWith(products.wrapTop);
    await renderTile(<ProductCarousel01 {...fixtures.heartBesideNameBesidePhoto} />);
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })[0]).toHaveStyle({ position: "absolute", top: 0, right: 8 });
    await renderTile(<ProductCarousel01 {...fixtures.heartBesideNameWithArrow} />);
    expect(textOf("Sage Linen Wrap Top")).not.toHaveStyle({ paddingRight: 48 });
  });

  test("beside Add to Cart: a 40pt circle by the outlined button, sharing the card's foot, on a soft panel; a tap passes the product", async () => {
    const onToggleFavorite = jest.fn();
    const onQuickAdd = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductCarousel01 {...fixtures.heartBesideButton} onToggleFavorite={onToggleFavorite} onQuickAdd={onQuickAdd} />);
    const button = screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" });
    const saved = screen.getByRole("button", { name: "Remove from wishlist" });
    expect(button).toHaveStyle({ flex: 1, marginTop: 0, marginHorizontal: 0, marginBottom: 0, borderWidth: 1, borderRadius: 20 });
    expect(saved).toHaveStyle({ width: 40, height: 40, borderRadius: 20, backgroundColor: "#F1F1F1" });
    expect(saved).not.toHaveStyle({ position: "absolute" });
    expect(button.parent).toHaveStyle({ flexDirection: "row", marginTop: "auto", gap: 8, marginHorizontal: 8, marginBottom: 8 });
    expect(button.parent).toContainElement(saved);
    expect(screen.getByTestId("icon:heart")).toBeOnTheScreen();
    // The sold-out card keeps its square beside the disabled button.
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })).toHaveLength(2);
    expect(insideAnotherControl(saved)).toBe(false);
    await user.press(saved);
    expect(onToggleFavorite).toHaveBeenCalledWith(products.wrapTop);
    expect(onQuickAdd).not.toHaveBeenCalled();
    await user.press(button);
    expect(onQuickAdd).toHaveBeenCalledWith(products.wrapTop);
  });

  test("beside the filled button: a square plate, the row inside the card's spacing; beside the photo, at the foot's right", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.heartBesideFilledButton} />);
    const button = screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" });
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })[0]).toHaveStyle({ borderRadius: 0, width: 40 });
    expect(button).toHaveStyle({ borderRadius: 0, backgroundColor: colors.primary.light });
    expect(button.parent).toHaveStyle({ marginLeft: 10, marginRight: 10, marginBottom: 10 });
    await renderTile(<ProductCarousel01 {...fixtures.heartBesideButtonBesidePhoto} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ position: "absolute", left: 88, right: 56, bottom: 8 });
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })[0]).toHaveStyle({ position: "absolute", right: 8, bottom: 8, width: 40 });
  });

  test("beside Add to Cart with no button at the foot (none, or a + on the photo): on the photo", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.heartBesideNoButton} />);
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })[0]).toHaveStyle({ position: "absolute", top: 6, right: 6, width: 34 });
    await renderTile(<ProductCarousel01 {...fixtures.heartBesidePlusOnPhoto} />);
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })[0]).toHaveStyle({ position: "absolute", top: 6, right: 6, width: 34 });
  });
});

describe("ProductCarousel01's badges", () => {
  test("are off by default", async () => {
    // Add to Cart off in the badge tests: its button says Sold out too.
    await renderTile(<ProductCarousel01 products={[products.onSale, products.soldOut, products.lastFew]} showQuickAdd={false} />);
    expect(screen.queryByText("Sold out")).not.toBeOnTheScreen();
    expect(screen.queryByText(/^Save /)).not.toBeOnTheScreen();
    expect(screen.queryByText("Low stock")).not.toBeOnTheScreen();
  });

  test("Sold out on a product that can't be bought and the saving on one on sale, at the photo's top left", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.listingLook} showQuickAdd={false} />);
    const soldOut = screen.getByText("Sold out");
    expect(soldOut).toHaveStyle({ color: colors.onBackground.light });
    expect(soldOut.parent).toHaveStyle({ position: "absolute", top: 6, left: 6, backgroundColor: "#E2E2E2" });
    // $48.00 less $34.99.
    const saving = screen.getByText("Save $13.01");
    expect(saving).toHaveStyle({ color: colors.onPrimary.light });
    expect(saving.parent).toHaveStyle({ backgroundColor: colors.primary.light });
  });

  test("take the PM's words, colours and size; one at most, Sold out first", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ownBadges} showQuickAdd={false} />);
    expect(screen.getByText("$13.01 off")).toHaveStyle({ color: "#F1F8E9", fontSize: 14 });
    expect(screen.getByText("$13.01 off").parent).toHaveStyle({ backgroundColor: "#2E7D32" });
    expect(screen.getByText("Sold out").parent).toHaveStyle({ backgroundColor: "#424242" });
    await renderTile(<ProductCarousel01 {...fixtures.soldOutBeatsSaving} showQuickAdd={false} />);
    expect(screen.getByText("Sold out")).toBeOnTheScreen();
    expect(screen.queryByText(/^Save /)).not.toBeOnTheScreen();
  });

  test("the saving as a whole percent of the old price: {percent}", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.savingAsPercent} />);
    // $13.01 of $48.00, and $13.00 of $52.00.
    expect(screen.getByText("Save 27%")).toBeOnTheScreen();
    expect(screen.getByText("Save 25%")).toBeOnTheScreen();
  });

  test("at the photo's bottom right, on a layer the photo's size; over a + there; on the photo beside the words", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.badgeBottomRight} showQuickAdd={false} />);
    const saving = screen.getByText("Save $13.01").parent;
    expect(saving).toHaveStyle({ position: "absolute", right: 6, bottom: 6 });
    expect(saving?.parent).toHaveStyle({ position: "absolute", top: 0, left: 0, right: 0, aspectRatio: 1 });
    expect(screen.getByText("Sold out").parent).toHaveStyle({ right: 6, bottom: 6 });
    await renderTile(<ProductCarousel01 {...fixtures.badgeBottomRightOverPlus} />);
    expect(screen.getByText("Save $13.01").parent).toHaveStyle({ right: 6, bottom: 46 });
    await renderTile(<ProductCarousel01 {...fixtures.badgeBottomRightBesideWords} />);
    expect(screen.getByText("Save $13.01").parent?.parent).toHaveStyle({ top: 0, left: 0, width: 100, aspectRatio: 1 });
  });

  test("beside the price, on its line after the old price; with the price hidden, on that line alone", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.badgeBesidePrice} showQuickAdd={false} />);
    const saving = screen.getByText("Save $13.01").parent;
    expect(saving).not.toHaveStyle({ position: "absolute" });
    expect(saving).toHaveStyle({ backgroundColor: colors.primary.light, paddingHorizontal: 6 });
    expect(saving?.parent).toContainElement(screen.getByText("$34.99"));
    expect(saving?.parent).toContainElement(screen.getByText("$48.00"));
    expect(screen.getByText("Sold out").parent?.parent).toContainElement(screen.getByText("$42.99"));
    expect(screen.getByRole("button", { name: "Gilded Oval Mirror, $34.99" })).toContainElement(saving ?? null);
    await renderTile(<ProductCarousel01 {...fixtures.badgeBesideHiddenPrice} />);
    expect(screen.queryByText("$34.99")).not.toBeOnTheScreen();
    expect(screen.getByText("Save $13.01").parent?.parent).toHaveStyle({ flexDirection: "row" });
  });

  test("Low stock on a product with 10 or fewer left, none on one with more or none; in white with red words", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.lowStock} />);
    const lowStock = screen.getAllByText("Low stock");
    expect(lowStock).toHaveLength(1);
    expect(lowStock[0]).toHaveStyle({ color: "#B3261E" });
    expect(lowStock[0].parent).toHaveStyle({ position: "absolute", top: 6, left: 6, backgroundColor: "#FFFFFF" });
    expect(screen.getByRole("button", { name: "Linen Bucket Hat, $26.50" }).parent).toContainElement(lowStock[0]);
  });

  test("Low stock takes the PM's words, colours and threshold; it wins over the saving, and Sold out over both", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ownLowStock} />);
    expect(screen.getAllByText("LOW STOCK")).toHaveLength(2);
    expect(screen.getAllByText("LOW STOCK")[0]).toHaveStyle({ color: "#F7B6C2" });
    expect(screen.getAllByText("LOW STOCK")[0].parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
    await renderTile(<ProductCarousel01 {...fixtures.lowStockBeatsSaving} showQuickAdd={false} />);
    expect(screen.getByText("Low stock")).toBeOnTheScreen();
    expect(screen.getByText("Sold out")).toBeOnTheScreen();
    expect(screen.queryByText(/^Save /)).not.toBeOnTheScreen();
  });

  test("a threshold that isn't a number is 10, and one past the slider's ends stops at 1 or 50", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.badLowStockThreshold} />);
    expect(screen.getAllByText("Low stock")).toHaveLength(1);
    await renderTile(<ProductCarousel01 {...fixtures.lowStockThresholdTooBig} />);
    expect(screen.getAllByText("Low stock")).toHaveLength(2);
    await renderTile(<ProductCarousel01 {...fixtures.lowStockThresholdTooSmall} />);
    expect(screen.queryByText("Low stock")).not.toBeOnTheScreen();
  });

  test("a bad publish: an on that isn't true is off, a place off the list is the top left, and cleared words fall back", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.badNewOptions} />);
    // "yes" isn't on: no sold-out badge (the Sold out button stays), no low stock.
    expect(screen.getAllByText("Sold out")).toHaveLength(1);
    expect(screen.getByText("Save $13.01").parent).toHaveStyle({ top: 6, left: 6 });
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
  });
});

describe("ProductCarousel01's star ratings", () => {
  /** Each part-filled star's width: the share of a 12pt star the rating fills. */
  const filledWidths = (rating: ReturnType<typeof screen.getByTestId>) =>
    within(rating)
      .getAllByTestId("icon:star")
      .map((star) => StyleSheet.flatten(star.parent?.props.style).width as number);

  test("off by default, and with the switch sent as words", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ratingsOff} />);
    expect(screen.queryByTestId("product-rating")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cotton Market Bag, $42.99" })).toBeOnTheScreen();
    await renderTile(<ProductCarousel01 {...fixtures.ratingsOnAsWords} />);
    expect(screen.queryByTestId("product-rating")).not.toBeOnTheScreen();
  });

  test("five stars filled to the rating out of five under the price, the review count beside them, and the rating read with the card", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ratings} />);
    const [fourPointSix, threePointFive] = screen.getAllByTestId("product-rating");
    expect(screen.getAllByTestId("product-rating")).toHaveLength(2);
    expect(within(fourPointSix).getAllByTestId("icon:star-outline")).toHaveLength(5);
    expect(filledWidths(fourPointSix)).toEqual([12, 12, 12, 12, expect.closeTo(7.2, 5)]);
    expect(within(fourPointSix).getAllByTestId("icon:star")[0]).toHaveProp("color", colors.onBackground.light);
    expect(within(fourPointSix).getByText("(12)")).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Cotton Market Bag, $42.99, Rated 4.6 out of 5" })).toContainElement(fourPointSix);
    // 7 of 10 is 3.5 stars; with no count the words say nothing.
    expect(filledWidths(threePointFive)).toEqual([12, 12, 12, 6]);
    expect(within(threePointFive).queryByText(/\(/)).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Clay Bud Vase, $42.99, Rated 3.5 out of 5" })).toBeOnTheScreen();
    // No rating: no stars, and the card's name as ever.
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toBeOnTheScreen();
  });

  test("take the PM's words, screen-reader words, colours and size; emptied words leave the stars alone, centred with the card", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ownRatings} />);
    expect(screen.getByText("4.6 | 12 Reviews")).toHaveStyle({ color: "#212121", fontSize: 13 });
    expect(screen.getAllByTestId("icon:star-outline")[0]).toHaveProp("color", "#F5B301");
    expect(screen.getByRole("button", { name: "Cotton Market Bag, $42.99, 4.6 stars from 12 reviews" })).toBeOnTheScreen();
    // Words that count reviews, for a product with no count: the stars alone.
    expect(within(screen.getAllByTestId("product-rating")[1]).queryByText(/Reviews/)).not.toBeOnTheScreen();
    await renderTile(<ProductCarousel01 {...fixtures.ratingsWithoutWords} />);
    expect(screen.queryByText("(12)")).not.toBeOnTheScreen();
    expect(screen.getAllByTestId("product-rating")[0]).toHaveStyle({ justifyContent: "center" });
  });

  test("ratings the store wrote wrong: none for a scale of 0 or words, five for more than the scale; cleared words fall back", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.badRatings} />);
    expect(screen.getAllByTestId("product-rating")).toHaveLength(1);
    expect(filledWidths(screen.getByTestId("product-rating"))).toEqual([12, 12, 12, 12, 12]);
    expect(screen.getByRole("button", { name: "Too Many Stars, $42.99, Rated 5 out of 5" })).toBeOnTheScreen();
    // The count was below 0: none, so the default words say nothing.
    expect(within(screen.getByTestId("product-rating")).queryByText(/\(/)).not.toBeOnTheScreen();
  });
});

describe("ProductCarousel01's Add to Cart button (Quick Add)", () => {
  test("is on by default; with the PM's Show Add to Cart off, no button, and the cards keep their own height", async () => {
    // On every product card (§6.2 rule 15, 2026-10-22); what a tap does is the app's Quick Add setting.
    await renderTile(<ProductCarousel01 {...fixtures.row} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toBeEnabled();
    await renderTile(<ProductCarousel01 {...fixtures.row} showQuickAdd={false} />);
    expect(screen.queryByRole("button", { name: /Add to Cart/ })).not.toBeOnTheScreen();
    expect(cardOf("Sage Linen Wrap Top, $42.99")).not.toHaveStyle({ flexGrow: 1 });
  });

  test("shows under each card's price, named with its product, outside the card's link; a tap passes that product", async () => {
    const onQuickAdd = jest.fn();
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductCarousel01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} onPressProduct={onPressProduct} />);
    expect(screen.getAllByText("Add to Cart")).toHaveLength(2);
    const button = screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" });
    expect(insideAnotherControl(button)).toBe(false);
    await user.press(button);
    expect(onQuickAdd).toHaveBeenCalledWith(products.wrapTop);
    expect(onPressProduct).not.toHaveBeenCalled();
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ flexGrow: 1 });
  });

  test("is disabled with Sold out on a product that can't be bought", async () => {
    const onQuickAdd = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductCarousel01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} />);
    const soldOut = screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" });
    expect(soldOut).toBeDisabled();
    await user.press(soldOut);
    expect(onQuickAdd).not.toHaveBeenCalled();
  });

  test("a spinner, announced to screen readers, while its product is being added, outside any control", async () => {
    const onQuickAdd = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductCarousel01 {...fixtures.quickAddAdding} onQuickAdd={onQuickAdd} />);
    const spinner = screen.getByRole("progressbar", { name: "Adding to cart" });
    expect(insideAnotherControl(spinner)).toBe(false);
    expect(screen.queryByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).not.toBeOnTheScreen();
    await user.press(spinner);
    expect(onQuickAdd).not.toHaveBeenCalled();
  });

  test("the PM's words replace the button's, the spinner's and the screen-reader template's; emptied ones fall back", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.quickAddRelabelled} />);
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top: Grab It" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Velvet Hair Bow: All Gone" })).toBeDisabled();
    expect(screen.getByRole("progressbar", { name: "Putting it in your bag" })).toBeOnTheScreen();
    await renderTile(<ProductCarousel01 {...fixtures.quickAddLabelsCleared} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toBeDisabled();
    expect(screen.getByRole("progressbar", { name: "Adding to cart" })).toBeOnTheScreen();
  });

  test("starts with a cart icon, or the PM's, and falls back to the cart for a name the set doesn't have", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.quickAdd} />);
    expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(3);
    await renderTile(<ProductCarousel01 {...fixtures.ownCartIcon} />);
    expect(screen.getAllByTestId("icon:bag-outline")).toHaveLength(3);
    await renderTile(<ProductCarousel01 {...fixtures.unknownCartIcon} />);
    expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(3);
  });

  test("outlined by default in the brand colour, Sold out in grey; the PM's colours; anything but filled or a + is outlined", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.quickAdd} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({
      borderWidth: 1,
      borderRadius: 20,
      marginHorizontal: 8,
      marginTop: "auto",
      borderColor: colors.primary.light,
      backgroundColor: "#FFFFFF",
    });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#707070" });
    await renderTile(<ProductCarousel01 {...fixtures.ownQuickAddColors} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ borderColor: "#3E2723" });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: "#5D4037" });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ borderColor: "#BDBDBD" });
    await renderTile(<ProductCarousel01 {...fixtures.badNewOptions} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ borderRadius: 20, borderWidth: 1 });
  });

  test("filled: a square plate across the card inside its spacing, words on the brand colour, no icon, the spinner on the plate", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.filledQuickAdd} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ borderWidth: 0, borderRadius: 0, marginLeft: 0, backgroundColor: colors.primary.light });
    expect(screen.getByText("Add to Cart")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Adding to cart" }).parent).toHaveStyle({ borderRadius: 0, backgroundColor: colors.primary.light });
    await renderTile(<ProductCarousel01 {...fixtures.filledQuickAddInsideCardSpacing} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ marginLeft: 10, marginRight: 10, marginBottom: 10 });
  });

  test("+ at Card Corner: a square at the end of the card's foot (the left in Arabic), and every card as tall as its row", async () => {
    const user = userEvent.setup();
    const onQuickAdd = jest.fn();
    await renderTile(<ProductCarousel01 {...fixtures.plusOnPhoto} quickAddButton="plusAtFoot" onQuickAdd={onQuickAdd} />);
    const plus = screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" });
    expect(plus).toHaveStyle({ width: 40, height: 40, borderRadius: 10 });
    expect(plus.parent).toHaveStyle({ position: "absolute", flexDirection: "row", justifyContent: "flex-end" });
    expect(insideAnotherControl(plus)).toBe(false);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ flexGrow: 1 });
    await user.press(plus);
    expect(onQuickAdd).toHaveBeenCalledWith(products.wrapTop);
  });

  test("a + on the photo: a 32pt circle at its bottom right on a layer the photo's size, greyed when sold out, a spinner while adding", async () => {
    const onQuickAdd = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductCarousel01 {...fixtures.plusOnPhoto} onQuickAdd={onQuickAdd} />);
    const plus = screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" });
    expect(plus).toHaveStyle({ position: "absolute", right: 8, bottom: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.onBackground.light });
    expect(plus.parent).toHaveStyle({ position: "absolute", top: 0, left: 0, right: 0, aspectRatio: 4 / 5 });
    expect(insideAnotherControl(plus)).toBe(false);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).not.toHaveStyle({ flexGrow: 1 });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ backgroundColor: "#D4D4D4" });
    await user.press(plus);
    expect(onQuickAdd).toHaveBeenCalledWith(products.wrapTop);
    await renderTile(<ProductCarousel01 {...fixtures.plusOnPhotoAdding} />);
    expect(screen.getByRole("progressbar", { name: "Adding to cart" }).parent).toHaveStyle({ width: 32, height: 32 });
    await renderTile(<ProductCarousel01 {...fixtures.plusOnPhotoBesideWords} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" }).parent).toHaveStyle({ top: 0, left: 0, width: 100, aspectRatio: 1 });
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingBottom: 8 });
  });
});

// Looks drawn with values only (docs/design/product-tiles.md), the old catalog's covers among them.
describe("ProductCarousel01's looks, from values only", () => {
  test("ribbons: borderless 5:7 cards, a saving ribbon and an Out of Stock ribbon, accent hearts, and no Add to Cart", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ribbonRailLook} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.46), borderWidth: 0, backgroundColor: colors.background.light });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 5 / 7 });
    expect(screen.getByText("Save $13.01").parent).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(screen.getByText("Out of Stock").parent).toHaveStyle({ backgroundColor: "#00000014" });
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", colors.accent.light);
    expect(screen.queryByRole("button", { name: /Add to Cart|Out of Stock,/ })).not.toBeOnTheScreen();
  });

  test("Product Carousel With Discount: Save 27% at the photo's foot, the heart in a square beside a filled Add to Cart", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.discountCarousel} />);
    expect(screen.getByText("Save 27%").parent).toHaveStyle({ right: 6, bottom: 6, backgroundColor: colors.background.light });
    const saved = screen.getByRole("button", { name: "Remove from wishlist" });
    expect(saved).toHaveStyle({ width: 40, borderRadius: 0, backgroundColor: "#F1F1F1" });
    expect(saved.parent).toContainElement(screen.getByRole("button", { name: "Add to Cart, Gilded Oval Mirror" }));
  });

  test("Smart Product Carousel 03: a red Save 27% beside the price", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.savingBesidePriceRail} />);
    const saving = screen.getByText("Save 27%");
    expect(saving).toHaveStyle({ color: "#FFFFFF" });
    expect(saving.parent).toHaveStyle({ backgroundColor: "#D9534F" });
    expect(saving.parent?.parent).toContainElement(screen.getByText("$34.99"));
  });

  test("Smart Product Carousel with ratings: stars and 4.6 | 12 Reviews under the price", async () => {
    await renderTile(<ProductCarousel01 {...fixtures.ratingsRail} />);
    expect(screen.getByText("4.6 | 12 Reviews")).toBeOnTheScreen();
    expect(screen.getAllByTestId("product-rating")[0]).toHaveStyle({ justifyContent: "center" });
  });
});

describe("ProductCarousel01's colours", () => {
  /** The colour each part of the section is drawn in. */
  interface Look {
    heading: string;
    viewAllWords: string;
    viewAllOutline: string;
    card: string;
    cardOutline: string;
    photo: string;
    name: string;
    price: string;
    oldPrice: string;
    stars: string;
    ratingWords: string;
    favorite: string;
    /** None: a plain star. */
    favoriteCircle: string | undefined;
    soldOutBadge: string;
    soldOutBadgeWords: string;
    saleBadge: string;
    saleBadgeWords: string;
    lowStockBadge: string;
    lowStockBadgeWords: string;
    addToCart: string;
    addToCartWords: string;
    soldOutButton: string;
    soldOutButtonWords: string;
  }

  /** The tile's own colours: one of the six where that is the role, else the base's colour written out. */
  const tileOwn: Look = {
    heading: colors.onBackground.light,
    viewAllWords: colors.onBackground.light,
    viewAllOutline: colors.onBackground.light,
    card: "#FFFFFF",
    cardOutline: "#E2E2E2",
    photo: "#F1F1F1",
    name: colors.onBackground.light,
    price: colors.onBackground.light,
    oldPrice: "#707070",
    stars: colors.onBackground.light,
    ratingWords: "#707070",
    favorite: colors.primary.light,
    favoriteCircle: undefined,
    soldOutBadge: "#E2E2E2",
    soldOutBadgeWords: colors.onBackground.light,
    saleBadge: colors.primary.light,
    saleBadgeWords: colors.onPrimary.light,
    lowStockBadge: "#FFFFFF",
    lowStockBadgeWords: "#B3261E",
    addToCart: colors.primary.light,
    addToCartWords: colors.primary.light,
    soldOutButton: "#D4D4D4",
    soldOutButtonWords: "#707070",
  };

  async function expectEveryPart(props: (typeof fixtures)["everyColourPart"], look: Look) {
    // The badges with Add to Cart off: its button on a sold-out product says Sold out too.
    await renderTile(<ProductCarousel01 {...props} showQuickAdd={false} />);
    expect(screen.getByRole("header", { name: "New In" })).toHaveStyle({ color: look.heading });
    expect(screen.getByRole("button", { name: "View All: New In" })).toHaveStyle({ borderColor: look.viewAllOutline });
    expect(screen.getByText("View All")).toHaveStyle({ color: look.viewAllWords });
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ backgroundColor: look.card, borderColor: look.cardOutline });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ backgroundColor: look.photo });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveStyle({ color: look.name });
    expect(screen.getAllByText("$42.99")[0]).toHaveStyle({ color: look.price });
    expect(screen.getByText("$48.00")).toHaveStyle({ color: look.oldPrice });
    const rating = screen.getByTestId("product-rating");
    expect(within(rating).getAllByTestId("icon:star")[0]).toHaveProp("color", look.stars);
    expect(within(rating).getByText("(12)")).toHaveStyle({ color: look.ratingWords });
    const favorite = screen.getAllByRole("button", { name: "Add to wishlist" })[0];
    expect(StyleSheet.flatten(favorite.props.style).backgroundColor).toBe(look.favoriteCircle);
    expect(within(favorite).getByTestId("icon:heart-outline")).toHaveProp("color", look.favorite);
    const soldOut = screen.getByText("Sold out");
    expect(soldOut).toHaveStyle({ color: look.soldOutBadgeWords });
    expect(soldOut.parent).toHaveStyle({ backgroundColor: look.soldOutBadge });
    const saving = screen.getByText("Save $13.01");
    expect(saving).toHaveStyle({ color: look.saleBadgeWords });
    expect(saving.parent).toHaveStyle({ backgroundColor: look.saleBadge });
    const lowStock = screen.getByText("Low stock");
    expect(lowStock).toHaveStyle({ color: look.lowStockBadgeWords });
    expect(lowStock.parent).toHaveStyle({ backgroundColor: look.lowStockBadge });
    // Add to Cart, and the disabled button on the sold-out product.
    await renderTile(<ProductCarousel01 {...props} showSoldOutBadge={false} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ borderColor: look.addToCart });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: look.addToCartWords });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ borderColor: look.soldOutButton });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: look.soldOutButtonWords });
  }

  test("by default every part is drawn in the tile's own colours: the theme's onBackground and primary, greys, white and red written out", async () => {
    await expectEveryPart(fixtures.everyColourPart, tileOwn);
  });

  test("the PM's colours can be the theme's six", async () => {
    await expectEveryPart(fixtures.themeColours, {
      heading: colors.background.light,
      viewAllWords: colors.background.light,
      viewAllOutline: colors.onPrimary.light,
      card: colors.primary.light,
      cardOutline: colors.accent.light,
      photo: colors.onBackground.light,
      name: colors.onPrimary.light,
      price: colors.onAccent.light,
      oldPrice: colors.background.light,
      stars: colors.onPrimary.light,
      ratingWords: colors.onPrimary.light,
      favorite: colors.onPrimary.light,
      favoriteCircle: colors.accent.light,
      soldOutBadge: colors.primary.light,
      soldOutBadgeWords: colors.onPrimary.light,
      saleBadge: colors.background.light,
      saleBadgeWords: colors.onBackground.light,
      lowStockBadge: colors.accent.light,
      lowStockBadgeWords: colors.onAccent.light,
      addToCart: colors.background.light,
      addToCartWords: colors.background.light,
      soldOutButton: colors.primary.light,
      soldOutButtonWords: colors.onPrimary.light,
    });
  });

  test("a bad publish of a colour draws the tile's own: hexes cut short or of no colour, words, blanks, a number, a name cut short", async () => {
    await expectEveryPart(fixtures.badColours, tileOwn);
    // The heading on its patch, and the favourite's square beside Add to Cart.
    await renderTile(<ProductCarousel01 {...fixtures.badColours} titleOnPill favoritePlacement="besideButton" />);
    const heading = screen.getByRole("header", { name: "New In" });
    expect(heading).toHaveStyle({ color: colors.onPrimary.light });
    expect(heading.parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })[0]).toHaveStyle({ backgroundColor: "#F1F1F1" });
  });
});
