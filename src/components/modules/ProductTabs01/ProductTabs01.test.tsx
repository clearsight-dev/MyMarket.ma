import { Dimensions, StyleSheet } from "react-native";
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures, products } from "./fixtures";
import ProductTabs01 from "./index";

/**
 * The card (`ProductCard.tsx`) and the heading, View All and messages (`SectionParts.tsx`) are the same
 * files as ProductCarousel01's, whose tests check every card option: these check the tabs and the row and
 * grid under them.
 */

const { colors } = THEME;

afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

const tabNames = () => screen.queryAllByRole("tab").map((tab) => tab.props.accessibilityLabel as string);
const chosenTabs = () => screen.queryAllByRole("tab", { selected: true }).map((tab) => tab.props.accessibilityLabel as string);
/** The sideways row holding the tabs: the tab's holder's scroller. */
const tabRowOf = (name: string) => screen.getByRole("tab", { name }).parent?.parent;
/** The sideways lists of cards: not the tabs' row. */
const cardRows = () =>
  screen.container.queryAll((element) => typeof element.type === "string" && element.props.horizontal === true && element.props.accessibilityRole !== "tablist");
/** The product cards on screen (each card's link is named by its title and price). */
const productCards = () => screen.queryAllByRole("button", { name: /, \$\d/ });
/** The card's frame, and what holds it (its cell in the grid). */
const cardOf = (cardName: string) => screen.getByRole("button", { name: cardName }).parent;
const holderOf = (cardName: string) => cardOf(cardName)?.parent;

describe("ProductTabs01", () => {
  test("a row of tabs under the heading, the chosen one filled, above a row of cards; a tap reports its collection", async () => {
    const onSelectTab = jest.fn();
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductTabs01 {...fixtures.row} onSelectTab={onSelectTab} onPressProduct={onPressProduct} />);
    expect(tabNames()).toEqual(["Denim", "Tops", "Dresses", "Jewelry"]);
    expect(chosenTabs()).toEqual(["Denim"]);
    expect(screen.getByRole("tab", { name: "Denim" })).toHaveStyle({ backgroundColor: "#D6457F", borderRadius: 16, paddingVertical: 6, paddingHorizontal: 14 });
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
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: Math.round(Dimensions.get("window").width * 0.42) });
    await user.press(screen.getByRole("tab", { name: "Tops" }));
    expect(onSelectTab).toHaveBeenCalledWith("tops");
    expect(onPressProduct).not.toHaveBeenCalled();
  });

  test("over a grid: the chosen tab in ink, the others outlined, the cards 2 per row", async () => {
    await renderTile(<ProductTabs01 {...fixtures.grid} />);
    expect(cardRows()).toHaveLength(0);
    expect(chosenTabs()).toEqual(["Dresses"]);
    expect(screen.getByRole("tab", { name: "Dresses" })).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(screen.getByRole("tab", { name: "Dresses" })).not.toHaveStyle({ borderWidth: 1 });
    expect(screen.getByRole("tab", { name: "Tops" })).toHaveStyle({ borderWidth: 1, borderColor: "#E2E2E2", backgroundColor: colors.background.light });
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: "50%" });
    expect(StyleSheet.flatten(cardOf("Sage Linen Wrap Top, $42.99")?.props.style).width).toBeUndefined();
    await renderTile(<ProductTabs01 {...fixtures.gridOfThree} />);
    expect(holderOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: `${100 / 3}%` });
  });

  test("Square Tabs: the old Multi-collection Product Carousel, Save 27% at the photo's foot and the heart beside Add to Cart", async () => {
    await renderTile(<ProductTabs01 {...fixtures.squareTabs} />);
    expect(screen.getByRole("tab", { name: "Skin Care" })).toHaveStyle({ borderRadius: 4, backgroundColor: "#B87459" });
    expect(screen.getByText("Save 27%").parent).toHaveStyle({ right: 6, bottom: 6 });
    const saved = screen.getByRole("button", { name: "Remove from favorites" });
    expect(saved).toHaveStyle({ width: 40, height: 40 });
    expect(saved.parent).toContainElement(screen.getByRole("button", { name: "Add to Cart, Gilded Oval Mirror" }));
  });

  // "Plain star" (decided 2026-10-22, Head of Engineering): no circle behind a card's star until a PM gives it a colour.
  test("a plain star on the photo by default; the PM's fill gives it its circle; beside Add to Cart it keeps its soft grey square", async () => {
    await renderTile(<ProductTabs01 {...fixtures.row} onToggleFavorite={jest.fn()} />);
    const onPhoto = screen.getByRole("button", { name: "Remove from favorites" });
    expect(onPhoto).toHaveStyle({ position: "absolute", width: 34, height: 34 });
    expect(StyleSheet.flatten(onPhoto.props.style).backgroundColor).toBeUndefined();
    await renderTile(<ProductTabs01 {...fixtures.row} favoriteBackgroundColor="#FFFFFF" onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toHaveStyle({ borderRadius: 17, backgroundColor: "#FFFFFF" });
    await renderTile(<ProductTabs01 {...fixtures.squareTabs} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toHaveStyle({ width: 40, height: 40, backgroundColor: "#F1F1F1" });
  });

  test("the first tab is chosen until the screen says another, and when it names one not in the list; the theme's colours by default", async () => {
    await renderTile(<ProductTabs01 {...fixtures.noneChosen} />);
    expect(chosenTabs()).toEqual(["Denim"]);
    expect(screen.getByRole("tab", { name: "Denim" })).toHaveStyle({ backgroundColor: colors.primary.light, borderRadius: 16 });
    expect(screen.getByText("Denim")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByRole("tab", { name: "Tops" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByRole("tab", { name: "Tops" })).not.toHaveStyle({ borderWidth: 1 });
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.onBackground.light });
    await renderTile(<ProductTabs01 {...fixtures.chosenNotInList} />);
    expect(chosenTabs()).toEqual(["Denim"]);
  });

  test("View All opens the chosen tab's collection: where the screen says", async () => {
    const onPressViewAll = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductTabs01 {...fixtures.fieldsUnset} onPressViewAll={onPressViewAll} />);
    await user.press(screen.getByRole("button", { name: "View All: Featured Products" }));
    expect(onPressViewAll).toHaveBeenCalledTimes(1);
  });

  test("while the chosen collection loads, or fails, the tabs stay above the spinner or the error", async () => {
    await renderTile(<ProductTabs01 {...fixtures.loading} />);
    expect(chosenTabs()).toEqual(["Tops"]);
    expect(screen.getByRole("progressbar", { name: "Loading products" })).toBeOnTheScreen();
    await renderTile(<ProductTabs01 {...fixtures.error} />);
    expect(tabNames()).toHaveLength(4);
    expect(screen.getByRole("alert", { name: "Couldn't load products" })).toBeOnTheScreen();
  });

  test("a chosen collection with no products keeps the section: the tabs, View All and a line", async () => {
    await renderTile(<ProductTabs01 {...fixtures.emptyCollection} />);
    expect(chosenTabs()).toEqual(["Jewelry"]);
    expect(screen.getByText("No products here yet")).toHaveStyle({ color: "#707070", textAlign: "center" });
    expect(screen.getByRole("button", { name: "View All: Featured Products" })).toBeOnTheScreen();
    expect(productCards()).toHaveLength(0);
    await renderTile(<ProductTabs01 {...fixtures.emptyRelabelled} />);
    expect(screen.getByText("Jewellery is coming soon")).toBeOnTheScreen();
    await renderTile(<ProductTabs01 {...fixtures.emptyLabelCleared} />);
    expect(screen.getByText("No products here yet")).toBeOnTheScreen();
  });

  test("no tabs: a placeholder on dev, nothing on prod; hidden: nothing, tabs and all", async () => {
    await renderTile(<ProductTabs01 {...fixtures.noTabs} />, { liveLayerEnvironment: "dev" });
    expect(screen.getByLabelText("ProductTabs01: Add items in the dashboard")).toBeOnTheScreen();
    await renderTile(<ProductTabs01 {...fixtures.noTabs} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ProductTabs01 {...fixtures.tabsNotAList} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ProductTabs01 {...fixtures.hidden} />, { liveLayerEnvironment: "dev" });
    expect(drawnByTile()).toHaveLength(0);
  });

  test("leaves out tabs with no words or no collection, and draws 10 at most", async () => {
    await renderTile(<ProductTabs01 {...fixtures.someUnusable} />);
    expect(tabNames()).toEqual(["Denim"]);
    await renderTile(<ProductTabs01 {...fixtures.tooMany} />);
    expect(tabNames()).toHaveLength(10);
    expect(tabNames()[9]).toBe("Edit 10");
  });

  test("the tabs' colours can be the theme's six", async () => {
    await renderTile(<ProductTabs01 {...fixtures.tabsInThemeColours} />);
    expect(screen.getByRole("tab", { name: "Denim" })).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByText("Denim")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("tab", { name: "Tops" })).toHaveStyle({ backgroundColor: colors.primary.light, borderWidth: 1, borderColor: colors.accent.light });
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("a bad publish of a tab's colour draws the tile's own; an outline that is no colour draws none", async () => {
    await renderTile(<ProductTabs01 {...fixtures.badColours} />);
    expect(screen.getByRole("tab", { name: "Denim" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Denim")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByRole("tab", { name: "Tops" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByRole("tab", { name: "Tops" })).not.toHaveStyle({ borderWidth: 1 });
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.onBackground.light });
  });

  test("a bad publish: corners held to 0–24, 16 for a word; a layout off the list is the row; the PM's card width", async () => {
    await renderTile(<ProductTabs01 {...fixtures.badCorners} />);
    expect(screen.getByRole("tab", { name: "Denim" })).toHaveStyle({ borderRadius: 16 });
    await renderTile(<ProductTabs01 {...fixtures.cornersTooBig} />);
    expect(screen.getByRole("tab", { name: "Denim" })).toHaveStyle({ borderRadius: 24 });
    await renderTile(<ProductTabs01 {...fixtures.badLayout} />);
    expect(cardRows()).toHaveLength(1);
    await renderTile(<ProductTabs01 {...fixtures.ownCardWidth} />);
    expect(cardOf(`${products.wrapTop.title}, $42.99`)).toHaveStyle({ width: Math.round(Dimensions.get("window").width * 0.5) });
  });
});
