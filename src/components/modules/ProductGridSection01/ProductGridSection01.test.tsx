import { AccessibilityInfo, StyleSheet } from "react-native";
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures, products } from "./fixtures";
import ProductGridSection01 from "./index";

/**
 * The card (`ProductCard.tsx`) and the heading, View All and messages (`SectionParts.tsx`) are the same
 * files as ProductCarousel01's, whose tests check every card option: these check the grid, the list and
 * the staggered grid round them, and the old catalog's grids.
 */

const { colors } = THEME;

afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

/** The photo at the top of a card, found by the card's label. */
const photoOf = (cardName: string) => screen.getByRole("button", { name: cardName }).children[0];

/** The card's frame, around its link and its Add to Cart button. */
const cardOf = (cardName: string) => screen.getByRole("button", { name: cardName }).parent;

/** What holds a card: its cell in the grid, its column in the staggered grid. */
const holderOf = (cardName: string) => cardOf(cardName)?.parent;

/** The product cards on screen (each card's link is named by its title and price). */
const productCards = () => screen.queryAllByRole("button", { name: /, \$\d/ });

/** A sideways list: the grid has none. */
const sidewaysLists = () => screen.container.queryAll((element) => typeof element.type === "string" && element.props.horizontal === true);

describe("ProductGridSection01", () => {
  test("Featured Products as a heading, View All, and a grid of 2 per row: each card half the row, 12 apart, 16 from the screen's edges", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.fieldsUnset} />);
    expect(screen.getByRole("header", { name: "Featured Products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toBeOnTheScreen();
    expect(sidewaysLists()).toHaveLength(0);
    expect(productCards()).toHaveLength(4);
    const cell = holderOf("Sage Linen Wrap Top, $42.99");
    expect(cell).toHaveStyle({ width: "50%", paddingHorizontal: 6 });
    expect(cell?.parent).toHaveStyle({ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 10, rowGap: 12 });
    // The card fills its cell: no width of its own.
    expect(StyleSheet.flatten(cardOf("Sage Linen Wrap Top, $42.99")?.props.style).width).toBeUndefined();
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ borderRadius: 8, borderWidth: 1 });
  });

  test("a tap on a card opens that product, and View All goes where the screen says", async () => {
    const onPressProduct = jest.fn();
    const onPressViewAll = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductGridSection01 {...fixtures.gridOfTwo} onPressProduct={onPressProduct} onPressViewAll={onPressViewAll} />);
    await user.press(screen.getByRole("button", { name: "Woven Straw Tote, $39.00" }));
    expect(onPressProduct).toHaveBeenCalledWith(products.tote);
    await user.press(screen.getByRole("button", { name: "View All: Featured Products" }));
    expect(onPressViewAll).toHaveBeenCalledTimes(1);
  });

  test("3 per row, also sent as a number; 2 for anything else; Bordered takes the columns too", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.gridOfThree} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: `${100 / 3}%` });
    await renderTile(<ProductGridSection01 {...fixtures.columnsAsNumber} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: `${100 / 3}%` });
    await renderTile(<ProductGridSection01 {...fixtures.badColumns} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: "50%" });
    await renderTile(<ProductGridSection01 {...fixtures.borderedOfThree} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: `${100 / 3}%` });
    await renderTile(<ProductGridSection01 {...fixtures.badLayout} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: "50%" });
  });

  test("the PM's gap, held to 4–24; 12 products at most, as the row", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.gridOfTwo} gap={20} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingHorizontal: 10 });
    expect(holderOf("Sage Linen Wrap Top, $42.99")?.parent).toHaveStyle({ paddingHorizontal: 6, rowGap: 20 });
    await renderTile(<ProductGridSection01 {...fixtures.gapTooBig} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")?.parent).toHaveStyle({ paddingHorizontal: 4, rowGap: 24 });
    await renderTile(<ProductGridSection01 {...fixtures.mostProductsInAGrid} />);
    expect(productCards()).toHaveLength(12);
    await renderTile(<ProductGridSection01 {...fixtures.badProductCount} />);
    expect(productCards()).toHaveLength(8);
  });

  test("with Add to Cart, each card fills its cell, so the buttons line up", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.gridWithQuickAdd} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ flexGrow: 1 });
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ marginTop: "auto" });
  });

  test("the heading and a spinner while loading; a line and Retry on an error; a failed refresh keeps the cards", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<ProductGridSection01 {...fixtures.loading} />);
    expect(screen.getByRole("header", { name: "Featured Products" })).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Loading products" })).toBeOnTheScreen();
    await renderTile(<ProductGridSection01 {...fixtures.error} />);
    expect(screen.getByRole("alert", { name: "Couldn't load products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith("Couldn't load products");
    await renderTile(<ProductGridSection01 {...fixtures.errorWithProducts} />);
    expect(productCards()).toHaveLength(4);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("nothing, so no gap, when hidden or for an empty collection", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.sectionHidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ProductGridSection01 {...fixtures.emptyCollection} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("View All under the cards, in the middle, last in the section", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.viewAllUnderCards} title="Denim" showTitle />);
    const viewAll = screen.getByRole("button", { name: "View All: Denim" });
    expect(viewAll).toHaveStyle({ alignSelf: "center", marginTop: 12, borderWidth: 0 });
    const [tileRoot] = drawnByTile();
    expect(typeof tileRoot !== "string" && tileRoot.children.at(-1)).toBe(viewAll);
  });
});

describe("ProductGridSection01's list", () => {
  test("one card per line, the section's width, the gap between the lines: no sideways list", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.listOfPhotoAboveCards} />);
    expect(sidewaysLists()).toHaveLength(0);
    expect(productCards()).toHaveLength(4);
    const card = cardOf("Sage Linen Wrap Top, $42.99");
    expect(StyleSheet.flatten(card?.props.style).width).toBeUndefined();
    expect(card?.parent).toHaveStyle({ paddingHorizontal: 16, gap: 12 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: "100%", aspectRatio: 1 });
  });

  test("the List layout: the photo at the left, the name in capitals, an arrow inside the card's link, and no price", async () => {
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductGridSection01 {...fixtures.list} onPressProduct={onPressProduct} />);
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
});

describe("ProductGridSection01's staggered grid", () => {
  test("two columns taking turns: the photos by turns a third taller and the Image Shape, so the cards never line up", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.staggered} />);
    expect(sidewaysLists()).toHaveLength(0);
    expect(productCards()).toHaveLength(6);
    const leftColumn = holderOf("Sage Linen Wrap Top, $42.99");
    const rightColumn = holderOf("Ribbed Knit Cardigan, $58.00");
    expect(leftColumn).toHaveStyle({ flex: 1, gap: 12 });
    expect(leftColumn).not.toBe(rightColumn);
    expect(leftColumn?.parent).toHaveStyle({ flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 16, gap: 12 });
    expect(leftColumn).toContainElement(cardOf("Gilded Oval Mirror, $34.99") ?? null);
    // Left: taller, then square, then taller; right: square, then taller, then square.
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 3 / 4 });
    expect(photoOf("Gilded Oval Mirror, $34.99")).toHaveStyle({ aspectRatio: 1 });
    expect(photoOf("Pleated Midi Skirt, $64.50")).toHaveStyle({ aspectRatio: 3 / 4 });
    expect(photoOf("Ribbed Knit Cardigan, $58.00")).toHaveStyle({ aspectRatio: 1 });
    expect(photoOf("Woven Straw Tote, $39.00")).toHaveStyle({ aspectRatio: 3 / 4 });
    expect(photoOf("Velvet Hair Bow, $42.99")).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getAllByTestId("icon:add")).toHaveLength(6);
  });

  test("the taller photo follows the PM's Image Shape", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.staggered} imageAspectRatio="4:5" />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: (4 / 5) * (3 / 4) });
    expect(photoOf("Ribbed Knit Cardigan, $58.00")).toHaveStyle({ aspectRatio: 4 / 5 });
  });
});

describe("ProductGridSection01's layouts and the old catalog's grids", () => {
  test("Bordered: square bordered cards with room inside, centred words, a filled Add to Cart inside that room", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.bordered} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ borderRadius: 0, borderWidth: 1, backgroundColor: colors.background.light });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveStyle({ textAlign: "center" });
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ marginLeft: 10, marginRight: 10, marginBottom: 10 });
  });

  test("Product Grid 01: the heading centred over the cards, no prices", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.centredHeadingGrid} />);
    expect(screen.getByRole("header", { name: "Featured Products" })).toHaveStyle({ textAlign: "center" });
    expect(screen.queryByText("$42.99")).not.toBeOnTheScreen();
  });

  // "Plain star" (decided 2026-10-22, Head of Engineering): no circle behind a card's star until a PM gives it a colour.
  test("a plain star on each photo by default; the PM's fill gives it its circle", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.viewAllUnderCards} onToggleFavorite={jest.fn()} />);
    const stars = screen.getAllByRole("button", { name: "Add to favorites" });
    expect(stars).toHaveLength(4);
    for (const star of stars) expect(StyleSheet.flatten(star.props.style).backgroundColor).toBeUndefined();
    await renderTile(<ProductGridSection01 {...fixtures.lowStockGrid} onToggleFavorite={jest.fn()} />);
    expect(screen.getAllByRole("button", { name: "Add to favorites" })[0]).toHaveStyle({ width: 34, height: 34, borderRadius: 17, backgroundColor: "#FFFFFF" });
  });

  test("Product Grid 01- CS: LOW STOCK at the photo's foot on the two with few left, a favourite on each photo", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.lowStockGrid} />);
    const lowStock = screen.getAllByText("LOW STOCK");
    expect(lowStock).toHaveLength(2);
    expect(lowStock[0]).toHaveStyle({ color: "#F7B6C2" });
    expect(lowStock[0].parent).toHaveStyle({ position: "absolute", right: 6, bottom: 6, backgroundColor: "#FFFFFF" });
    expect(screen.getAllByRole("button", { name: "Add to favorites" })).toHaveLength(4);
    expect(screen.getByText("$52.99")).toHaveStyle({ textDecorationLine: "line-through" });
  });

  test("a bad publish of a colour draws the tile's own round the cards and on them", async () => {
    await renderTile(<ProductGridSection01 {...fixtures.badColours} />);
    expect(screen.getByRole("header", { name: "New In" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "View All: New In" })).toHaveStyle({ borderColor: colors.onBackground.light });
    expect(screen.getByText("View All")).toHaveStyle({ color: colors.onBackground.light });
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ backgroundColor: "#FFFFFF", borderColor: "#E2E2E2" });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ borderColor: colors.primary.light });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ borderColor: "#D4D4D4" });
  });
});
