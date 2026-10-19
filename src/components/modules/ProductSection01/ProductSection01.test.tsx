import { AccessibilityInfo, Dimensions, StyleSheet } from "react-native";
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile } from "@/test/renderTile";
import { fixtures, products } from "./fixtures";
import ProductSection01 from "./index";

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

/** What holds a card: in the row, the card and the gap after it; in the grid, its cell. */
const holderOf = (cardName: string) => cardOf(cardName)?.parent;

/** The product cards on screen (each card's link is named by its title and price). */
const productCards = () => screen.queryAllByRole("button", { name: /, \$\d/ });

/** The sideways list the row is drawn in. */
const sidewaysLists = () => screen.container.queryAll((element) => typeof element.type === "string" && element.props.horizontal === true);

describe("ProductSection01", () => {
  test("shows Featured Products as a heading, View All, and a card per product named by its title and price", async () => {
    await renderTile(<ProductSection01 {...fixtures.fieldsUnset} />);
    expect(screen.getByRole("header", { name: "Featured Products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Gilded Oval Mirror, $34.99" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pearl Drop Earrings, $42.99" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Mystery Gift Box, $42.99" })).toBeOnTheScreen();
    expect(screen.getByText("Sage Linen Wrap Top")).toBeOnTheScreen();
    expect(screen.getAllByText("$42.99")).toHaveLength(3);
  });

  test("a tap on a card opens that product, and View All goes where the screen says", async () => {
    const onPressProduct = jest.fn();
    const onPressViewAll = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.row} onPressProduct={onPressProduct} onPressViewAll={onPressViewAll} />);
    await user.press(screen.getByRole("button", { name: "Gilded Oval Mirror, $34.99" }));
    expect(onPressProduct).toHaveBeenCalledWith(products.onSale);
    await user.press(screen.getByRole("button", { name: "View All: Featured Products" }));
    expect(onPressViewAll).toHaveBeenCalledTimes(1);
  });

  test("strikes the compare-at price through on a product that's on sale, and the PM can hide it", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(screen.getByText("$48.00")).toHaveStyle({ textDecorationLine: "line-through" });
    await renderTile(<ProductSection01 {...fixtures.compareAtHidden} />);
    expect(screen.getByText("$34.99")).toBeOnTheScreen();
    expect(screen.queryByText("$48.00")).not.toBeOnTheScreen();
  });

  test("the compare-at price in the PM's colour; unset, muted as before (§6.2 rule 17)", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} {...fixtures.ownTextColors} />);
    expect(screen.getByText("$48.00")).toHaveStyle({ textDecorationLine: "line-through", color: "#101010" });
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(screen.getByText("$48.00")).toHaveStyle({ color: colors.muted.light });
  });

  test("draws the product's photo, its first image when it has no featured one, and a blank square with neither", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/product-11_660x.jpg" });
    expect(photoOf("Pearl Drop Earrings, $42.99")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/earrings-front_660x.jpg" });
    expect(photoOf("Mystery Gift Box, $42.99")).not.toHaveProp("source");
    expect(photoOf("Mystery Gift Box, $42.99")).toHaveStyle({ aspectRatio: 1, backgroundColor: colors.surface.light });
  });

  test("shows the PM's own heading, none when hidden, and never an empty one", async () => {
    await renderTile(<ProductSection01 {...fixtures.ownHeading} />);
    expect(screen.getByRole("header", { name: "Summer Edit" })).toBeOnTheScreen();
    await renderTile(<ProductSection01 {...fixtures.headingHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(productCards()).toHaveLength(4);
    await renderTile(<ProductSection01 {...fixtures.headingCleared} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(productCards()).toHaveLength(4);
  });

  test("renders nothing when the PM hides the section, even while it fails", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<ProductSection01 {...fixtures.sectionHidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ProductSection01 {...fixtures.sectionHiddenWhileFailing} />);
    expect(drawnByTile()).toHaveLength(0);
    expect(announce).not.toHaveBeenCalled();
  });

  test("renders nothing, so leaves no gap, for an empty collection or none chosen", async () => {
    await renderTile(<ProductSection01 {...fixtures.emptyCollection} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ProductSection01 {...fixtures.noCollection} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("ProductSection01 while loading", () => {
  test("shows the heading, View All and a spinner in the brand colour, announced to screen readers; no cards", async () => {
    await renderTile(<ProductSection01 {...fixtures.loading} />);
    expect(screen.getByRole("header", { name: "Featured Products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toBeOnTheScreen();
    const spinner = screen.getByRole("progressbar", { name: "Loading products" });
    expect(spinner).toHaveProp("color", colors.primary.light);
    expect(productCards()).toHaveLength(0);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("the spinner takes the PM's screen-reader words, and an emptied one falls back", async () => {
    await renderTile(<ProductSection01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Fetching the collection" })).toBeOnTheScreen();
    await renderTile(<ProductSection01 {...fixtures.loadingLabelCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading products" })).toBeOnTheScreen();
  });
});

describe("ProductSection01 on an error", () => {
  test("shows the heading, a line (announced to VoiceOver) and Retry, which asks the screen again", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.error} onRetry={onRetry} />);
    expect(screen.getByRole("header", { name: "Featured Products" })).toBeOnTheScreen();
    const alert = screen.getByRole("alert", { name: "Couldn't load products" });
    expect(alert).toHaveStyle({ color: colors.muted.light, fontSize: 14, textAlign: "center" });
    expect(announce).toHaveBeenCalledWith("Couldn't load products");
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toHaveStyle({ backgroundColor: colors.primary.light, borderRadius: 8 });
    expect(screen.getByText("Retry")).toHaveStyle({ color: colors.onPrimary.light });
    await user.press(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(productCards()).toHaveLength(0);
  });

  test("the PM's words replace the defaults, and emptied ones fall back", async () => {
    await renderTile(<ProductSection01 {...fixtures.errorRelabelled} />);
    expect(screen.getByRole("alert", { name: "These didn't load" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeOnTheScreen();
    await renderTile(<ProductSection01 {...fixtures.errorLabelsCleared} />);
    expect(screen.getByRole("alert", { name: "Couldn't load products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
  });

  test("with nothing for Retry to do, the line alone", async () => {
    await renderTile(<ProductSection01 {...fixtures.errorWithNoRetry} />);
    expect(screen.getByRole("alert", { name: "Couldn't load products" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeOnTheScreen();
  });

  test("a failed refresh keeps the cards already shown, without an error", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<ProductSection01 {...fixtures.errorWithProducts} />);
    expect(productCards()).toHaveLength(4);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeOnTheScreen();
    expect(announce).not.toHaveBeenCalled();
  });
});

describe("ProductSection01's number of products", () => {
  test("8 of a longer page by default, the PM's number, held to 2–12, and 8 for a number that isn't one", async () => {
    await renderTile(<ProductSection01 {...fixtures.manyProducts} />);
    expect(productCards()).toHaveLength(8);
    expect(screen.queryByRole("button", { name: "Cotton Tee No. 9, $42.99" })).not.toBeOnTheScreen();
    await renderTile(<ProductSection01 {...fixtures.fewerProducts} />);
    expect(productCards()).toHaveLength(3);
    await renderTile(<ProductSection01 {...fixtures.mostProducts} />);
    expect(productCards()).toHaveLength(12);
    await renderTile(<ProductSection01 {...fixtures.productCountTooBig} />);
    expect(productCards()).toHaveLength(12);
    await renderTile(<ProductSection01 {...fixtures.productCountTooSmall} />);
    expect(productCards()).toHaveLength(2);
    await renderTile(<ProductSection01 {...fixtures.badProductCount} />);
    expect(productCards()).toHaveLength(8);
  });

  test("the grid draws as many as the row", async () => {
    await renderTile(<ProductSection01 {...fixtures.mostProductsInAGrid} />);
    expect(productCards()).toHaveLength(12);
  });
});

describe("ProductSection01's layouts", () => {
  test("a sideways row by default: cards 42% of the screen wide, 12 apart, none after the last", async () => {
    await renderTile(<ProductSection01 {...fixtures.fieldsUnset} />);
    expect(sidewaysLists()).toHaveLength(1);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.42), borderRadius: 8, borderWidth: 1 });
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 12 });
    expect(holderOf("Mystery Gift Box, $42.99")).not.toHaveStyle({ paddingRight: 12 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 2);
  });

  test("a grid of 2 per row: each card half the row, 12 apart across and down, 16 from the screen's edges", async () => {
    await renderTile(<ProductSection01 {...fixtures.gridOfTwo} />);
    expect(sidewaysLists()).toHaveLength(0);
    expect(productCards()).toHaveLength(4);
    const cell = holderOf("Sage Linen Wrap Top, $42.99");
    expect(cell).toHaveStyle({ width: "50%", paddingHorizontal: 6 });
    expect(cell?.parent).toHaveStyle({ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 10, rowGap: 12 });
    // The card fills its cell: no width of its own.
    expect(StyleSheet.flatten(cardOf("Sage Linen Wrap Top, $42.99")?.props.style).width).toBeUndefined();
  });

  test("a grid of 3 per row, and 3 sent as a number", async () => {
    await renderTile(<ProductSection01 {...fixtures.gridOfThree} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: `${100 / 3}%` });
    await renderTile(<ProductSection01 {...fixtures.columnsAsNumber} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: `${100 / 3}%` });
  });

  test("the PM's gap in the grid, held to 4–24", async () => {
    await renderTile(<ProductSection01 {...fixtures.gridOfTwo} gap={20} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingHorizontal: 10 });
    expect(holderOf("Sage Linen Wrap Top, $42.99")?.parent).toHaveStyle({ paddingHorizontal: 6, rowGap: 20 });
    await renderTile(<ProductSection01 {...fixtures.gridOfTwo} gap={99} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")?.parent).toHaveStyle({ paddingHorizontal: 4, rowGap: 24 });
  });

  test("with Add to Cart, each grid card fills its cell, so the buttons line up", async () => {
    await renderTile(<ProductSection01 {...fixtures.gridWithQuickAdd} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ flexGrow: 1 });
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ marginTop: "auto" });
  });

  test("a layout or column count off the list: the row, and 2 per row", async () => {
    await renderTile(<ProductSection01 {...fixtures.badLayout} />);
    expect(sidewaysLists()).toHaveLength(1);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.42) });
    await renderTile(<ProductSection01 {...fixtures.badColumns} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: "50%" });
  });
});

describe("ProductSection01's cards", () => {
  /** What holds a card's name and price. */
  const textOf = (title: string) => screen.getByText(title).parent;

  test("takes the PM's photo shape, title lines, card width, corners and border", async () => {
    await renderTile(<ProductSection01 {...fixtures.ownCardShape} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.5), borderRadius: 12, borderWidth: 0 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 4 / 5 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 1);
  });

  test("still draws every card, with its own settings, when a bad publish sends words and values off the list", async () => {
    await renderTile(<ProductSection01 {...fixtures.badLiveLayerValues} />);
    expect(productCards()).toHaveLength(4);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.42), borderRadius: 8 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 2);
    const [tileRoot] = drawnByTile();
    expect(tileRoot).toHaveStyle({ marginTop: 24, marginBottom: 8 });
    expect(tileRoot).not.toHaveStyle({ paddingLeft: -4 });
  });

  test("holds numbers past a slider's end at its limit", async () => {
    await renderTile(<ProductSection01 {...fixtures.badNumbersTooBig} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.6), borderRadius: 16 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 3);
  });

  test("photos fill their shape by default; whole when the PM says, and anything else fills", async () => {
    const photoFits = () =>
      screen.container
        .queryAll((element) => typeof element.type === "string" && typeof element.props.resizeMode === "string" && !!element.props.source?.uri)
        .map((element) => element.props.resizeMode as string);
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
    await renderTile(<ProductSection01 {...fixtures.row} imageFit="contain" />);
    expect(new Set(photoFits())).toEqual(new Set(["contain"]));
    await renderTile(<ProductSection01 {...fixtures.row} imageFit={"stretch" as "cover"} />);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
  });

  test("8 round the name and price and 3.5 between them by default; the PM's, side by side over the tile's own", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8, gap: 3.5 });
    await renderTile(<ProductSection01 {...fixtures.ownTextSpacing} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingTop: 10, paddingRight: 8, paddingBottom: 4, paddingLeft: 8, gap: 6 });
  });

  test("a bad publish keeps the tile's own text spacing on the sides it got wrong, and a gap past the slider's end stops at it", async () => {
    await renderTile(<ProductSection01 {...fixtures.badTextSpacing} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingTop: 8, paddingLeft: 8, paddingBottom: 6, gap: 3.5 });
    await renderTile(<ProductSection01 {...fixtures.newNumbersTooBig} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ gap: 12 });
  });

  test("centres the name and the price; left by default, and for anything but centre", async () => {
    await renderTile(<ProductSection01 {...fixtures.listingLook} />);
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("$34.99").parent).toHaveStyle({ justifyContent: "center" });
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(screen.getByText("Sage Linen Wrap Top")).not.toHaveStyle({ textAlign: "center" });
    await renderTile(<ProductSection01 {...fixtures.badNewOptions} />);
    expect(screen.getByText("Sage Linen Wrap Top")).not.toHaveStyle({ textAlign: "center" });
  });

  test("the row's gap: the PM's, held to 4–24, and 12 for a word", async () => {
    await renderTile(<ProductSection01 {...fixtures.ownCardLook} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 20 });
    await renderTile(<ProductSection01 {...fixtures.newNumbersTooBig} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 24 });
    await renderTile(<ProductSection01 {...fixtures.newNumbersTooSmall} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 4 });
    await renderTile(<ProductSection01 {...fixtures.badNewOptions} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 12 });
  });

  test("the card's border in the theme's border colour by default, or the PM's", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ borderColor: colors.border.light, backgroundColor: colors.elevated.light });
    await renderTile(<ProductSection01 {...fixtures.ownCardLook} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ borderColor: "#D7CCC8" });
  });

  test("no room inside the card by default; the PM's goes round the photo and words, and the badge and icon move with the photo", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).not.toHaveStyle({ paddingTop: 6 });
    await renderTile(<ProductSection01 {...fixtures.ownCardLook} />);
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toHaveStyle({ paddingTop: 6, paddingRight: 4, paddingLeft: 4 });
    expect(screen.getAllByRole("button", { name: "Add to favorites" })[0]).toHaveStyle({ top: 12, right: 10 });
    expect(screen.getByText("Save $13.01").parent).toHaveStyle({ top: 12, left: 10 });
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingTop: 8, paddingLeft: 8 });
  });
});

describe("ProductSection01's View All", () => {
  test("sits at the heading's right, outlined in ink, named with the heading", async () => {
    await renderTile(<ProductSection01 {...fixtures.listingLook} />);
    const viewAll = screen.getByRole("button", { name: "View All: Featured Products" });
    const row = screen.getByRole("header", { name: "Featured Products" }).parent;
    expect(row).toHaveStyle({ flexDirection: "row", paddingHorizontal: 16, paddingBottom: 12 });
    expect(row).toContainElement(viewAll);
    expect(viewAll).toHaveStyle({ marginLeft: "auto", borderWidth: 1, borderRadius: 0, borderColor: colors.text.light });
    expect(screen.getByText("View All")).toHaveStyle({ color: colors.text.light });
  });

  test("takes the PM's words, screen-reader words, colours, border, corners and size", async () => {
    await renderTile(<ProductSection01 {...fixtures.ownViewAll} />);
    const viewAll = screen.getByRole("button", { name: "See every product in Featured Products" });
    expect(viewAll).toHaveStyle({ borderWidth: 2, borderRadius: 12, borderColor: "#9AB3D5" });
    expect(screen.getByText("Shop All")).toHaveStyle({ color: "#2B4C7E", fontSize: 14 });
  });

  test("the PM can turn it off: the heading on its own", async () => {
    await renderTile(<ProductSection01 {...fixtures.viewAllOff} />);
    expect(screen.queryByText("View All")).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Featured Products" })).toHaveStyle({ paddingHorizontal: 16, paddingBottom: 12 });
  });

  test("shows alone at the right with the heading hidden, by its words alone with the heading emptied, and not at all with nowhere to go", async () => {
    await renderTile(<ProductSection01 {...fixtures.viewAllWithoutHeading} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toHaveStyle({ marginLeft: "auto" });
    await renderTile(<ProductSection01 {...fixtures.viewAllWithHeadingCleared} />);
    expect(screen.getByRole("button", { name: "View All" })).toBeOnTheScreen();
    await renderTile(<ProductSection01 {...fixtures.viewAllWithNoAction} />);
    expect(screen.queryByText("View All")).not.toBeOnTheScreen();
  });

  test("a bad publish: cleared words fall back, a border or corners that aren't numbers keep the defaults, and numbers stop at the slider's ends", async () => {
    await renderTile(<ProductSection01 {...fixtures.badNewOptions} />);
    // The heading was a number: no heading, and View All is named by its words.
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View All" })).toHaveStyle({ borderWidth: 1, borderRadius: 0 });
    await renderTile(<ProductSection01 {...fixtures.newNumbersTooBig} />);
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toHaveStyle({ borderWidth: 2, borderRadius: 20 });
    await renderTile(<ProductSection01 {...fixtures.newNumbersTooSmall} />);
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toHaveStyle({ borderWidth: 0, borderRadius: 0 });
  });
});

describe("ProductSection01's favourite icon", () => {
  test("is off by default", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} favoriteIds={[products.onSale.id]} />);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:star")).not.toBeOnTheScreen();
  });

  test("on each photo's top right in a 34pt circle, saved on a favourite, and a tap passes the product to the screen", async () => {
    const onToggleFavorite = jest.fn();
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.listingLook} onToggleFavorite={onToggleFavorite} onPressProduct={onPressProduct} />);
    const favorite = screen.getByRole("button", { name: "Remove from favorites" });
    expect(favorite).toBeSelected();
    expect(screen.getAllByRole("button", { name: "Add to favorites" })).toHaveLength(2);
    expect(favorite).toHaveStyle({ position: "absolute", top: 6, right: 6, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.elevated.light });
    expect(screen.getByTestId("icon:star")).toHaveProp("color", colors.primary.light);
    expect(screen.getAllByTestId("icon:star-outline")).toHaveLength(2);
    expect(insideAnotherControl(favorite)).toBe(false);
    await user.press(favorite);
    expect(onToggleFavorite).toHaveBeenCalledWith(products.onSale);
    expect(onPressProduct).not.toHaveBeenCalled();
  });

  test("takes the PM's icons, screen-reader words and colours", async () => {
    await renderTile(<ProductSection01 {...fixtures.ownFavorites} />);
    expect(screen.getByRole("button", { name: "Take off wishlist" })).toHaveStyle({ backgroundColor: "#FCE4EC" });
    expect(screen.getAllByRole("button", { name: "Save to wishlist" })).toHaveLength(2);
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", "#C2185B");
    expect(screen.getAllByTestId("icon:heart-outline")).toHaveLength(2);
  });
});

describe("ProductSection01's badges", () => {
  test("are off by default", async () => {
    await renderTile(<ProductSection01 products={[products.onSale, products.soldOut]} />);
    expect(screen.queryByText("Sold out")).not.toBeOnTheScreen();
    expect(screen.queryByText(/^Save /)).not.toBeOnTheScreen();
  });

  test("Sold out on a product that can't be bought and the saving on one on sale, at the photo's top left", async () => {
    await renderTile(<ProductSection01 {...fixtures.listingLook} />);
    const soldOut = screen.getByText("Sold out");
    expect(soldOut).toHaveStyle({ color: colors.text.light });
    expect(soldOut.parent).toHaveStyle({ position: "absolute", top: 6, left: 6, backgroundColor: colors.border.light });
    // $48.00 less $34.99.
    const saving = screen.getByText("Save $13.01");
    expect(saving).toHaveStyle({ color: colors.onPrimary.light });
    expect(saving.parent).toHaveStyle({ backgroundColor: colors.primary.light });
  });

  test("take the PM's words, colours and size", async () => {
    await renderTile(<ProductSection01 {...fixtures.ownBadges} />);
    expect(screen.getByText("$13.01 off")).toHaveStyle({ color: "#F1F8E9", fontSize: 14 });
    expect(screen.getByText("$13.01 off").parent).toHaveStyle({ backgroundColor: "#2E7D32" });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#FAFAFA", fontSize: 14 });
    expect(screen.getByText("Sold out").parent).toHaveStyle({ backgroundColor: "#424242" });
  });

  test("one at most: Sold out wins over the saving", async () => {
    await renderTile(<ProductSection01 {...fixtures.soldOutBeatsSaving} />);
    expect(screen.getByText("Sold out")).toBeOnTheScreen();
    expect(screen.queryByText(/^Save /)).not.toBeOnTheScreen();
  });

  test("a bad publish: an on that isn't true is off, and cleared words fall back", async () => {
    await renderTile(<ProductSection01 {...fixtures.badNewOptions} />);
    // "yes" isn't on: no sold-out badge (the Sold out button stays).
    expect(screen.getAllByText("Sold out")).toHaveLength(1);
    expect(screen.getByText("Save $13.01")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
  });
});

describe("ProductSection01's Add to Cart button (Quick Add)", () => {
  test("is off by default: no button, and the cards keep their own height", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(screen.queryByRole("button", { name: /Add to Cart/ })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
    expect(cardOf("Sage Linen Wrap Top, $42.99")).not.toHaveStyle({ flexGrow: 1 });
  });

  test("shows under each card's price, named with its product, and a tap passes that product to the screen", async () => {
    const onQuickAdd = jest.fn();
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} onPressProduct={onPressProduct} />);
    expect(screen.getAllByText("Add to Cart")).toHaveLength(2);
    await user.press(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" }));
    expect(onQuickAdd).toHaveBeenCalledTimes(1);
    expect(onQuickAdd).toHaveBeenCalledWith(products.wrapTop);
    expect(onPressProduct).not.toHaveBeenCalled();
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ flexGrow: 1 });
  });

  test("isn't inside the card's link or any other control", async () => {
    await renderTile(<ProductSection01 {...fixtures.quickAddAdding} />);
    for (const button of screen.getAllByRole("button", { name: /^(Add to Cart|Sold out), / })) {
      expect(insideAnotherControl(button)).toBe(false);
    }
    expect(insideAnotherControl(screen.getByRole("progressbar", { name: "Adding to cart" }))).toBe(false);
  });

  test("is disabled with Sold out on a product that can't be bought", async () => {
    const onQuickAdd = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} />);
    const soldOut = screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" });
    expect(soldOut).toBeDisabled();
    await user.press(soldOut);
    expect(onQuickAdd).not.toHaveBeenCalled();
  });

  test("shows a spinner, announced to screen readers, while its product is being added, and takes no second tap", async () => {
    const onQuickAdd = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.quickAddAdding} onQuickAdd={onQuickAdd} />);
    const spinner = screen.getByRole("progressbar", { name: "Adding to cart" });
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Cart, Gilded Oval Mirror" })).toBeEnabled();
    await user.press(spinner);
    expect(onQuickAdd).not.toHaveBeenCalled();
  });

  test("the PM's words replace the button's, the spinner's and the screen-reader template's; emptied ones fall back", async () => {
    await renderTile(<ProductSection01 {...fixtures.quickAddRelabelled} />);
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top: Grab It" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Velvet Hair Bow: All Gone" })).toBeDisabled();
    expect(screen.getByRole("progressbar", { name: "Putting it in your bag" })).toBeOnTheScreen();
    expect(screen.queryByText("Add to Cart")).not.toBeOnTheScreen();
    await renderTile(<ProductSection01 {...fixtures.quickAddLabelsCleared} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toBeDisabled();
    expect(screen.getByRole("progressbar", { name: "Adding to cart" })).toBeOnTheScreen();
  });

  test("starts with a cart icon, or the PM's, and falls back to the cart for a name the set doesn't have", async () => {
    await renderTile(<ProductSection01 {...fixtures.quickAdd} />);
    expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(3);
    await renderTile(<ProductSection01 {...fixtures.ownCartIcon} />);
    expect(screen.getAllByTestId("icon:bag-outline")).toHaveLength(3);
    await renderTile(<ProductSection01 {...fixtures.unknownCartIcon} />);
    expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(3);
  });

  test("outlined by default: a rounded outline in the brand colour with the cart icon; Sold out in grey", async () => {
    await renderTile(<ProductSection01 {...fixtures.quickAdd} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({
      borderWidth: 1,
      borderRadius: 20,
      marginHorizontal: 8,
      borderColor: colors.primary.light,
      backgroundColor: colors.elevated.light,
    });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ borderColor: colors.control.light });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: colors.muted.light });
  });

  test("filled: a square plate across the card, words on the brand colour, no icon, and the spinner on the plate", async () => {
    await renderTile(<ProductSection01 {...fixtures.filledQuickAdd} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({
      borderWidth: 0,
      borderRadius: 0,
      marginLeft: 0,
      marginRight: 0,
      marginBottom: 0,
      backgroundColor: colors.primary.light,
    });
    expect(screen.getByText("Add to Cart")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ backgroundColor: colors.control.light });
    expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
    const spinner = screen.getByRole("progressbar", { name: "Adding to cart" });
    expect(spinner).toHaveProp("color", colors.onPrimary.light);
    expect(spinner.parent).toHaveStyle({ borderRadius: 0, backgroundColor: colors.primary.light });
  });

  test("filled inside the card's spacing: the plate lines up with the photo", async () => {
    await renderTile(<ProductSection01 {...fixtures.filledQuickAddInsideCardSpacing} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ marginLeft: 10, marginRight: 10, marginBottom: 10 });
  });

  test("takes the PM's colours for the button and the sold-out button; anything but filled is outlined", async () => {
    await renderTile(<ProductSection01 {...fixtures.ownQuickAddColors} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ borderColor: "#3E2723" });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: "#5D4037" });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ borderColor: "#BDBDBD" });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#9E9E9E" });
    await renderTile(<ProductSection01 {...fixtures.badNewOptions} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ borderRadius: 20, borderWidth: 1 });
  });
});

// Three looks drawn with values only (docs/design/product-section-tile.md).
describe("ProductSection01's looks, from values only", () => {
  test("bordered cards: square photos, centred words, an ink heart, View All, and an ink Add to Cart bar inside the card's spacing that turns grey when sold out", async () => {
    await renderTile(<ProductSection01 {...fixtures.borderedRailLook} />);
    expect(screen.getByRole("header", { name: "New Arrivals" })).toHaveStyle({ fontSize: 18, letterSpacing: 1 });
    expect(screen.getByRole("button", { name: "View All: New Arrivals" })).toHaveStyle({ borderWidth: 1, borderRadius: 0, borderColor: colors.text.light });
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({
      width: cardWidthAt(0.56),
      borderWidth: 1,
      borderRadius: 0,
      borderColor: "#D6D4D4",
      backgroundColor: colors.background.light,
    });
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toHaveStyle({ paddingTop: 10, paddingLeft: 10 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveStyle({ textAlign: "center", fontSize: 14 });
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 14 });
    // The heart, 6 in from the photo's corner, in ink on the page's colour.
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toHaveStyle({ top: 16, right: 16, backgroundColor: colors.background.light });
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", colors.text.light);
    expect(screen.queryByText(/^Save /)).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({
      backgroundColor: colors.text.light,
      borderRadius: 0,
      marginLeft: 10,
      marginRight: 10,
      marginBottom: 10,
    });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByRole("button", { name: "Out of Stock, Velvet Hair Bow" })).toHaveStyle({ backgroundColor: "#D6D4D4" });
    expect(screen.getByText("Out of Stock")).toHaveStyle({ color: colors.text.light });
  });

  test("ribbons: borderless 5:7 cards, a saving ribbon and an Out of Stock ribbon, accent hearts, and no Add to Cart", async () => {
    await renderTile(<ProductSection01 {...fixtures.ribbonRailLook} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.46), borderWidth: 0, backgroundColor: colors.background.light });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 5 / 7 });
    const saving = screen.getByText("Save $13.01");
    expect(saving).toHaveStyle({ color: colors.background.light, fontSize: 12 });
    expect(saving.parent).toHaveStyle({ top: 6, left: 6, backgroundColor: colors.text.light });
    expect(screen.getByText("Out of Stock").parent).toHaveStyle({ backgroundColor: "#00000014" });
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", colors.accent.light);
    expect(screen.getAllByTestId("icon:heart-outline")[0]).toHaveProp("color", colors.accent.light);
    expect(screen.queryByRole("button", { name: /Add to Cart|Out of Stock,/ })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View All: JUST IN" })).toHaveStyle({ borderWidth: 0.75 });
    expect(screen.getByText("View All")).toHaveStyle({ fontSize: 12 });
  });

  test("a sale rail: square photos, both ribbons, an ink Add to Cart bar across the card, and SHOP ALL", async () => {
    await renderTile(<ProductSection01 {...fixtures.saleRailLook} />);
    expect(screen.getByRole("button", { name: "SHOP ALL: WEEKEND SALE" })).toBeOnTheScreen();
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.46), borderWidth: 0 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getByText("Save $13.01")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({
      backgroundColor: colors.text.light,
      marginLeft: 0,
      marginRight: 0,
      marginBottom: 0,
    });
    expect(screen.getByRole("button", { name: "Out of Stock, Velvet Hair Bow" })).toHaveStyle({ backgroundColor: "#D6D4D4" });
    // The ribbon and the disabled button.
    expect(screen.getAllByText("Out of Stock")).toHaveLength(2);
  });
});

// Layouts and card options added 2026-10-18 (docs/design/product-section-tile.md, "Options added").
describe("ProductSection01's list", () => {
  test("one card per line, the section's width, the gap between the lines: no sideways list", async () => {
    await renderTile(<ProductSection01 {...fixtures.listOfPhotoAboveCards} />);
    expect(sidewaysLists()).toHaveLength(0);
    expect(productCards()).toHaveLength(4);
    const card = cardOf("Sage Linen Wrap Top, $42.99");
    expect(StyleSheet.flatten(card?.props.style).width).toBeUndefined();
    expect(card?.parent).toHaveStyle({ paddingHorizontal: 16, gap: 12 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: "100%", aspectRatio: 1 });
  });

  test("the list's look: the photo at the left, the name, an arrow at the right inside the card's link, and no price", async () => {
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.listLayout} onPressProduct={onPressProduct} />);
    expect(screen.getByRole("header", { name: "SUMMER COLLECTION" })).toBeOnTheScreen();
    const link = screen.getByRole("button", { name: "Ribbed Knit Cardigan, $58.00" });
    expect(link).toHaveStyle({ flexDirection: "row" });
    expect(photoOf("Ribbed Knit Cardigan, $58.00")).toHaveStyle({ width: 104, aspectRatio: 1 });
    expect(screen.queryByText("$58.00")).not.toBeOnTheScreen();
    expect(screen.getByText("Ribbed Knit Cardigan")).toHaveStyle({ textTransform: "uppercase" });
    const arrows = screen.getAllByTestId("icon:arrow-forward");
    expect(arrows).toHaveLength(4);
    expect(link).toContainElement(arrows[1]);
    await user.press(link);
    expect(onPressProduct).toHaveBeenCalledWith(products.cardigan);
  });

  test("the PM's arrow icon, and the default for a name the set doesn't have", async () => {
    await renderTile(<ProductSection01 {...fixtures.listLayout} arrowIcon="chevron-forward" />);
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(4);
    await renderTile(<ProductSection01 {...fixtures.unknownArrowIcon} />);
    expect(screen.getAllByTestId("icon:arrow-forward")).toHaveLength(4);
  });
});

describe("ProductSection01's photo beside the words", () => {
  test("the photo at the card's left, the words beside it in the rest of the card, level with its middle", async () => {
    await renderTile(<ProductSection01 {...fixtures.photoBesideWords} />);
    expect(sidewaysLists()).toHaveLength(1);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.46) });
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toHaveStyle({ flexDirection: "row", alignItems: "flex-start" });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: 64, aspectRatio: 1 });
    expect(screen.getByText("Sage Linen Wrap Top").parent).toHaveStyle({ flex: 1, alignSelf: "center", paddingLeft: 8 });
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
  });

  test("80 wide by default; the PM's width held to 48–160, and 80 for a word", async () => {
    await renderTile(<ProductSection01 {...fixtures.photoBesideOutlinedAddToCart} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: 80 });
    await renderTile(<ProductSection01 {...fixtures.newSlidersTooBig} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: 160 });
    await renderTile(<ProductSection01 {...fixtures.newSlidersTooSmall} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: 48 });
  });

  test("the outlined Add to Cart under the words, at the card's foot, with room kept for it; the favourite on the photo's corner", async () => {
    await renderTile(<ProductSection01 {...fixtures.photoBesideOutlinedAddToCart} />);
    const button = screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" });
    expect(button).toHaveStyle({ position: "absolute", left: 88, right: 8, bottom: 8, borderWidth: 1, borderRadius: 20 });
    expect(insideAnotherControl(button)).toBe(false);
    expect(screen.getByText("Sage Linen Wrap Top").parent).toHaveStyle({ paddingBottom: 56 });
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ flexGrow: 1 });
    expect(screen.getAllByRole("button", { name: "Add to favorites" })[0]).toHaveStyle({ position: "absolute", top: 6, left: 40 });
  });

  test("the filled Add to Cart: a plate across the words' side, at the card's foot inside its spacing", async () => {
    await renderTile(<ProductSection01 {...fixtures.photoBesideWithAddToCart} />);
    expect(screen.getByRole("button", { name: "Add to cart, Sage Linen Wrap Top" })).toHaveStyle({
      position: "absolute",
      left: 96,
      right: 8,
      bottom: 8,
      borderRadius: 0,
      backgroundColor: colors.text.light,
    });
    expect(screen.getAllByText("Add to cart")[0]).toHaveStyle({ color: colors.onPrimary.light });
  });
});

describe("ProductSection01's round photos", () => {
  test("a circle: a square photo, fully round, and the name alone under it", async () => {
    await renderTile(<ProductSection01 {...fixtures.circlePhotos} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1, borderRadius: 9999, overflow: "hidden" });
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.3), borderWidth: 0 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveStyle({ textAlign: "center" });
    expect(screen.queryByText("$42.99")).not.toBeOnTheScreen();
  });

  test("a circle from a portrait Image Shape is still a circle", async () => {
    await renderTile(<ProductSection01 {...fixtures.circleFromPortraitShape} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1, borderRadius: 9999 });
  });

  test("an oval: the Image Shape with fully round ends", async () => {
    await renderTile(<ProductSection01 {...fixtures.ovalPhotos} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 2 / 3, borderRadius: 9999 });
    expect(screen.getByRole("button", { name: "Explore: Dog Beddings" })).toHaveStyle({ borderWidth: 0 });
    expect(screen.getByText("$58.00")).toHaveStyle({ fontSize: 15, fontWeight: "700" });
  });

  test("square corners by default: the photo has no rounding of its own", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).not.toHaveStyle({ borderRadius: 9999 });
  });
});

describe("ProductSection01's staggered grid", () => {
  test("two columns taking turns: the photos by turns a third taller and the Image Shape, so the cards never line up", async () => {
    await renderTile(<ProductSection01 {...fixtures.staggeredGrid} />);
    expect(sidewaysLists()).toHaveLength(0);
    expect(productCards()).toHaveLength(6);
    const leftColumn = cardOf("Sage Linen Wrap Top, $42.99")?.parent;
    const rightColumn = cardOf("Ribbed Knit Cardigan, $58.00")?.parent;
    expect(leftColumn).toHaveStyle({ flex: 1, gap: 12 });
    expect(leftColumn).not.toBe(rightColumn);
    expect(leftColumn?.parent).toHaveStyle({ flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 16, gap: 12 });
    expect(leftColumn).toContainElement(cardOf("Gilded Oval Mirror, $34.99") ?? null);
    expect(rightColumn).toContainElement(cardOf("Woven Straw Tote, $39.00") ?? null);
    // Left: taller, then square, then taller; right: square, then taller, then square.
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 3 / 4 });
    expect(photoOf("Gilded Oval Mirror, $34.99")).toHaveStyle({ aspectRatio: 1 });
    expect(photoOf("Pleated Midi Skirt, $64.50")).toHaveStyle({ aspectRatio: 3 / 4 });
    expect(photoOf("Ribbed Knit Cardigan, $58.00")).toHaveStyle({ aspectRatio: 1 });
    expect(photoOf("Woven Straw Tote, $39.00")).toHaveStyle({ aspectRatio: 3 / 4 });
    expect(photoOf("Velvet Hair Bow, $42.99")).toHaveStyle({ aspectRatio: 1 });
  });

  test("the taller photo follows the PM's Image Shape", async () => {
    await renderTile(<ProductSection01 {...fixtures.staggeredGrid} imageAspectRatio="4:5" />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: (4 / 5) * (3 / 4) });
    expect(photoOf("Ribbed Knit Cardigan, $58.00")).toHaveStyle({ aspectRatio: 4 / 5 });
  });
});

describe("ProductSection01's + on the photo (Quick Add)", () => {
  test("a 32pt circle at the photo's bottom right, a + in it, named with its product; a tap passes the product to the screen", async () => {
    const onQuickAdd = jest.fn();
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.plusOnPhoto} onQuickAdd={onQuickAdd} onPressProduct={onPressProduct} />);
    const plus = screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" });
    expect(plus).toHaveStyle({ position: "absolute", right: 8, bottom: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.text.light });
    expect(screen.getAllByTestId("icon:add")[0]).toHaveProp("color", colors.onPrimary.light);
    // The layer it sits on is the photo's size and place.
    expect(plus.parent).toHaveStyle({ position: "absolute", top: 0, left: 0, right: 0, aspectRatio: 4 / 5 });
    expect(insideAnotherControl(plus)).toBe(false);
    expect(screen.queryByText("Add to Cart")).not.toBeOnTheScreen();
    // No button at the foot: the cards keep their own height.
    expect(cardOf("Sage Linen Wrap Top, $42.99")).not.toHaveStyle({ flexGrow: 1 });
    await user.press(plus);
    expect(onQuickAdd).toHaveBeenCalledWith(products.wrapTop);
    expect(onPressProduct).not.toHaveBeenCalled();
  });

  test("greyed and disabled on a product that can't be bought", async () => {
    const onQuickAdd = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.plusOnPhoto} onQuickAdd={onQuickAdd} />);
    const soldOut = screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" });
    expect(soldOut).toBeDisabled();
    expect(soldOut).toHaveStyle({ backgroundColor: colors.control.light });
    await user.press(soldOut);
    expect(onQuickAdd).not.toHaveBeenCalled();
  });

  test("a spinner in the circle while its product is being added", async () => {
    await renderTile(<ProductSection01 {...fixtures.plusOnPhotoAdding} />);
    const spinner = screen.getByRole("progressbar", { name: "Adding to cart" });
    expect(spinner.parent).toHaveStyle({ width: 32, height: 32, backgroundColor: colors.primary.light });
    expect(screen.queryByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).not.toBeOnTheScreen();
  });

  test("with the photo beside the words, on that photo", async () => {
    await renderTile(<ProductSection01 {...fixtures.plusOnPhotoBesideWords} />);
    const plus = screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" });
    expect(plus.parent).toHaveStyle({ top: 0, left: 0, width: 100, aspectRatio: 1 });
    // No room kept under the words: the + is on the photo.
    expect(screen.getByText("Sage Linen Wrap Top").parent).toHaveStyle({ paddingBottom: 8 });
  });
});

describe("ProductSection01's View All under the cards", () => {
  test("centred under the cards, not beside the heading", async () => {
    const onPressViewAll = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.viewAllUnderCards} title="Denim" showTitle onPressViewAll={onPressViewAll} />);
    const viewAll = screen.getByRole("button", { name: "View All: Denim" });
    expect(viewAll).toHaveStyle({ alignSelf: "center", marginTop: 12, borderWidth: 0 });
    const [tileRoot] = drawnByTile();
    expect(typeof tileRoot !== "string" && tileRoot.children.at(-1)).toBe(viewAll);
    expect(screen.getByRole("header", { name: "Denim" })).toHaveStyle({ paddingHorizontal: 16, paddingBottom: 12 });
    await user.press(viewAll);
    expect(onPressViewAll).toHaveBeenCalledTimes(1);
  });

  test("still needs somewhere to go, and the PM can turn it off", async () => {
    await renderTile(<ProductSection01 {...fixtures.viewAllUnderCards} onPressViewAll={undefined} />);
    expect(screen.queryByText("View All")).not.toBeOnTheScreen();
    await renderTile(<ProductSection01 {...fixtures.viewAllUnderCards} showViewAll={false} />);
    expect(screen.queryByText("View All")).not.toBeOnTheScreen();
  });
});

describe("ProductSection01's picture behind the cards", () => {
  /** The picture: the one image with the campaign's address. */
  const picture = () =>
    screen.container.queryAll((element) => typeof element.type === "string" && element.props.source?.uri === "https://cdn.shopify.com/s/files/1/files/summer-campaign_1200x.jpg")[0];

  test("the picture under the heading, the section's width, and the cards pulled up over its lower part", async () => {
    await renderTile(<ProductSection01 {...fixtures.pictureBehindCards} />);
    expect(picture()).toHaveStyle({ width: "100%", height: 300 });
    expect(sidewaysLists()[0]?.parent).toHaveStyle({ marginTop: -110 });
    expect(productCards()).toHaveLength(6);
  });

  test("280 high and 120 over by default; held to their ranges, never past the picture's top, and the defaults for words", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} backgroundImageUrl="https://cdn.shopify.com/s/files/1/files/summer-campaign_1200x.jpg" />);
    expect(picture()).toHaveStyle({ height: 280 });
    expect(sidewaysLists()[0]?.parent).toHaveStyle({ marginTop: -120 });
    await renderTile(<ProductSection01 {...fixtures.newSlidersTooBig} />);
    expect(picture()).toHaveStyle({ height: 480 });
    expect(sidewaysLists()[0]?.parent).toHaveStyle({ marginTop: -240 });
    await renderTile(<ProductSection01 {...fixtures.newSlidersTooSmall} />);
    expect(picture()).toHaveStyle({ height: 120 });
    // Nothing over the picture: the cards start under it, straight in the section, with no layer round them.
    expect(sidewaysLists()[0]?.parent).toBe(drawnByTile()[0]);
    await renderTile(<ProductSection01 {...fixtures.row} backgroundImageUrl="https://cdn.shopify.com/s/files/1/files/summer-campaign_1200x.jpg" backgroundImageHeight={160} cardsOverlap={200} />);
    expect(sidewaysLists()[0]?.parent).toHaveStyle({ marginTop: -160 });
  });

  test("while the products load, the spinner sits under the picture, not over it", async () => {
    await renderTile(<ProductSection01 {...fixtures.pictureWhileLoading} />);
    expect(picture()).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Loading products" }).parent).toHaveStyle({ paddingVertical: 24 });
    expect(screen.getByRole("progressbar", { name: "Loading products" }).parent?.parent).not.toHaveStyle({ marginTop: -120 });
  });

  test("none by default", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(screen.container.queryAll((element) => typeof element.type === "string" && element.props.source?.uri?.includes("summer-campaign"))).toHaveLength(0);
  });
});

describe("ProductSection01's favourite beside the name", () => {
  test("in its circle at the right of the name, room kept for it, never inside the card's link; a tap passes the product", async () => {
    const onToggleFavorite = jest.fn();
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.heartBesideName} onToggleFavorite={onToggleFavorite} onPressProduct={onPressProduct} />);
    const saved = screen.getByRole("button", { name: "Remove from favorites" });
    expect(saved).toBeSelected();
    expect(saved).toHaveStyle({ alignSelf: "flex-end", width: 34, height: 34, borderRadius: 17, marginTop: 0, marginRight: 8, backgroundColor: colors.surface.light });
    expect(saved).not.toHaveStyle({ position: "absolute" });
    // Pushed down by the photo's height: a padding of the photo's width over its 4:5 shape.
    expect(saved.parent).toHaveStyle({ paddingTop: "125%" });
    expect(saved.parent?.parent).toHaveStyle({ position: "absolute", top: 0, left: 0, right: 0 });
    expect(screen.getByText("Sage Linen Wrap Top").parent).toHaveStyle({ paddingRight: 48 });
    expect(insideAnotherControl(saved)).toBe(false);
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", colors.text.light);
    await user.press(saved);
    expect(onToggleFavorite).toHaveBeenCalledWith(products.wrapTop);
    expect(onPressProduct).not.toHaveBeenCalled();
  });

  test("with the photo beside the words: at the words' top right; and with an arrow, at the arrow's right", async () => {
    await renderTile(<ProductSection01 {...fixtures.heartBesideNameBesidePhoto} />);
    expect(screen.getAllByRole("button", { name: "Add to favorites" })[0]).toHaveStyle({ position: "absolute", top: 0, right: 8 });
    // From the top: the words aren't moved to the photo's middle.
    expect(screen.getByText("Sage Linen Wrap Top").parent).not.toHaveStyle({ alignSelf: "center" });
    await renderTile(<ProductSection01 {...fixtures.heartBesideNameWithArrow} />);
    expect(screen.getAllByRole("button", { name: "Add to favorites" })[0].parent).toHaveStyle({ paddingTop: "125%" });
    expect(screen.getByText("Sage Linen Wrap Top").parent).not.toHaveStyle({ paddingRight: 48 });
  });
});

describe("ProductSection01's heading on a pill", () => {
  test("the heading's words on a rounded patch in the brand colour, beside View All", async () => {
    await renderTile(<ProductSection01 {...fixtures.headingOnPill} />);
    const heading = screen.getByRole("header", { name: "SALE" });
    expect(heading).toHaveStyle({ color: colors.onPrimary.light });
    expect(heading.parent).toHaveStyle({ alignSelf: "flex-start", borderRadius: 9999, paddingHorizontal: 14, backgroundColor: "#8D6E63" });
    expect(heading.parent?.parent).toHaveStyle({ flexShrink: 1 });
    expect(heading.parent?.parent?.parent).toContainElement(screen.getByRole("button", { name: "View All: SALE" }));
  });

  test("alone, in the heading's place; the brand colour by default, and the PM's words colour", async () => {
    await renderTile(<ProductSection01 {...fixtures.headingOnPillAlone} />);
    const heading = screen.getByRole("header", { name: "SALE" });
    expect(heading.parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(heading.parent?.parent).toHaveStyle({ paddingHorizontal: 16, paddingBottom: 12 });
    await renderTile(<ProductSection01 {...fixtures.headingOnPillAlone} titleColor="#FFFDE7" />);
    expect(screen.getByRole("header", { name: "SALE" })).toHaveStyle({ color: "#FFFDE7" });
  });

  test("off by default: the heading in ink, on nothing", async () => {
    await renderTile(<ProductSection01 {...fixtures.ownHeading} />);
    const heading = screen.getByRole("header", { name: "Summer Edit" });
    expect(heading).toHaveStyle({ color: colors.text.light, paddingHorizontal: 16 });
    expect(heading.parent).not.toHaveStyle({ borderRadius: 9999 });
  });
});

describe("ProductSection01's new options on a bad publish", () => {
  test("values off each list keep today's look: the row, square photos above the words, the price, no arrow, the favourite on the photo, View All at the heading", async () => {
    await renderTile(<ProductSection01 {...fixtures.badLayoutOptions} />);
    expect(sidewaysLists()).toHaveLength(1);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.42) });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: "100%", aspectRatio: 1 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).not.toHaveStyle({ borderRadius: 9999 });
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).not.toHaveStyle({ flexDirection: "row" });
    expect(screen.getByText("$34.99")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:arrow-forward")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Add to favorites" })[0]).toHaveStyle({ position: "absolute", top: 6, right: 6 });
    const header = screen.getByRole("header", { name: "Featured Products" });
    expect(header).toHaveStyle({ color: colors.text.light });
    expect(header.parent).toContainElement(screen.getByRole("button", { name: "View All: Featured Products" }));
    // An address that isn't words: no picture, and the cards where they always are.
    expect(sidewaysLists()[0]?.parent).not.toHaveStyle({ marginTop: -120 });
  });
});

describe("ProductSection01's collection tabs", () => {
  const tabNames = () => screen.queryAllByRole("tab").map((tab) => tab.props.accessibilityLabel as string);
  const chosenTabs = () => screen.queryAllByRole("tab", { selected: true }).map((tab) => tab.props.accessibilityLabel as string);
  /** The sideways row holding the tabs: the tab's holder's scroller. */
  const tabRowOf = (name: string) => screen.getByRole("tab", { name }).parent?.parent;
  /** The sideways lists of cards: not the tabs' row. */
  const cardRows = () => sidewaysLists().filter((list) => list.props.accessibilityRole !== "tablist");

  test("a row of tabs under the heading, the chosen one filled, above the cards; a tap reports its collection", async () => {
    const onSelectTab = jest.fn();
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductSection01 {...fixtures.tabsOverRow} onSelectTab={onSelectTab} onPressProduct={onPressProduct} />);
    expect(tabNames()).toEqual(["Denim", "Tops", "Dresses", "Jewelry"]);
    expect(chosenTabs()).toEqual(["Denim"]);
    expect(screen.getByRole("tab", { name: "Denim" })).toHaveStyle({ backgroundColor: "#D6457F", borderRadius: 4, paddingVertical: 6, paddingHorizontal: 14 });
    expect(screen.getByText("Denim")).toHaveStyle({ color: "#FFFFFF", fontSize: 13, fontWeight: "500" });
    expect(screen.getByRole("tab", { name: "Tops" })).toHaveStyle({ backgroundColor: "#F2F2F2" });
    expect(screen.getByText("Tops")).toHaveStyle({ color: "#8A8A8A" });
    const tabRow = tabRowOf("Denim");
    expect(tabRow).toHaveProp("horizontal", true);
    expect(tabRow).toHaveProp("accessibilityRole", "tablist");
    expect(StyleSheet.flatten(tabRow?.props.contentContainerStyle)).toMatchObject({ flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingBottom: 12 });
    // Heading, tabs, cards: in that order.
    const [tileRoot] = drawnByTile();
    const parts = typeof tileRoot === "string" ? [] : tileRoot.children;
    expect(parts[1]).toBe(tabRow);
    expect(parts[2]).toBe(cardRows()[0]);
    expect(productCards()).toHaveLength(6);
    await user.press(screen.getByRole("tab", { name: "Tops" }));
    expect(onSelectTab).toHaveBeenCalledWith("tops");
    expect(onPressProduct).not.toHaveBeenCalled();
  });

  test("over a grid: the chosen tab in ink, the others outlined", async () => {
    await renderTile(<ProductSection01 {...fixtures.tabsOverGrid} />);
    expect(cardRows()).toHaveLength(0);
    expect(chosenTabs()).toEqual(["Dresses"]);
    expect(screen.getByRole("tab", { name: "Dresses" })).toHaveStyle({ backgroundColor: colors.text.light });
    expect(screen.getByRole("tab", { name: "Dresses" })).not.toHaveStyle({ borderWidth: 1 });
    expect(screen.getByRole("tab", { name: "Tops" })).toHaveStyle({ borderWidth: 1, borderColor: colors.border.light, backgroundColor: colors.background.light });
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: "50%" });
  });

  test("the first tab is chosen until the screen says another, and when it names one not in the list; the theme's colours by default", async () => {
    await renderTile(<ProductSection01 {...fixtures.tabsNoneChosen} />);
    expect(chosenTabs()).toEqual(["Denim"]);
    expect(screen.getByRole("tab", { name: "Denim" })).toHaveStyle({ backgroundColor: colors.primary.light, borderRadius: 16 });
    expect(screen.getByText("Denim")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByRole("tab", { name: "Tops" })).toHaveStyle({ backgroundColor: colors.surface.light });
    expect(screen.getByRole("tab", { name: "Tops" })).not.toHaveStyle({ borderWidth: 1 });
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.text.light });
    await renderTile(<ProductSection01 {...fixtures.tabsChosenNotInList} />);
    expect(chosenTabs()).toEqual(["Denim"]);
  });

  test("off by default, off with the list filled, and none with the switch on and no tabs: the section as before", async () => {
    await renderTile(<ProductSection01 {...fixtures.row} />);
    expect(tabNames()).toEqual([]);
    await renderTile(<ProductSection01 {...fixtures.tabsSwitchedOff} />);
    expect(tabNames()).toEqual([]);
    expect(productCards()).toHaveLength(4);
    await renderTile(<ProductSection01 {...fixtures.tabsOnWithNoTabs} />);
    expect(tabNames()).toEqual([]);
    expect(productCards()).toHaveLength(4);
  });

  test("while the chosen collection loads, or fails, the tabs stay above the spinner or the error", async () => {
    await renderTile(<ProductSection01 {...fixtures.tabsLoading} />);
    expect(chosenTabs()).toEqual(["Tops"]);
    expect(screen.getByRole("progressbar", { name: "Loading products" })).toBeOnTheScreen();
    await renderTile(<ProductSection01 {...fixtures.tabsError} />);
    expect(tabNames()).toHaveLength(4);
    expect(screen.getByRole("alert", { name: "Couldn't load products" })).toBeOnTheScreen();
  });

  test("a chosen collection with no products keeps the section: the tabs, View All and a line", async () => {
    await renderTile(<ProductSection01 {...fixtures.tabsEmptyCollection} />);
    expect(chosenTabs()).toEqual(["Jewelry"]);
    expect(screen.getByText("No products here yet")).toHaveStyle({ color: colors.muted.light, textAlign: "center" });
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toBeOnTheScreen();
    expect(productCards()).toHaveLength(0);
    await renderTile(<ProductSection01 {...fixtures.tabsEmptyRelabelled} />);
    expect(screen.getByText("Jewellery is coming soon")).toBeOnTheScreen();
    await renderTile(<ProductSection01 {...fixtures.tabsEmptyLabelCleared} />);
    expect(screen.getByText("No products here yet")).toBeOnTheScreen();
  });

  test("hidden: nothing, tabs and all", async () => {
    await renderTile(<ProductSection01 {...fixtures.tabsHidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("leaves out tabs with no words or no collection, and draws 10 at most", async () => {
    await renderTile(<ProductSection01 {...fixtures.tabsSomeUnusable} />);
    expect(tabNames()).toEqual(["Denim"]);
    await renderTile(<ProductSection01 {...fixtures.tabsTooMany} />);
    expect(tabNames()).toHaveLength(10);
    expect(tabNames()[9]).toBe("Edit 10");
  });

  test("a bad publish: words for the switch, or a list that isn't one, show no tabs; corners held to 0–24, 16 for a word", async () => {
    await renderTile(<ProductSection01 {...fixtures.tabsBadValues} />);
    expect(tabNames()).toEqual([]);
    await renderTile(<ProductSection01 {...fixtures.tabsBadLook} />);
    expect(tabNames()).toEqual([]);
    expect(productCards()).toHaveLength(4);
    await renderTile(<ProductSection01 {...fixtures.tabsBadCorners} />);
    expect(screen.getByRole("tab", { name: "Denim" })).toHaveStyle({ borderRadius: 16 });
    await renderTile(<ProductSection01 {...fixtures.tabsCornersTooBig} />);
    expect(screen.getByRole("tab", { name: "Denim" })).toHaveStyle({ borderRadius: 24 });
  });
});
