import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures, products } from "./fixtures";
import UpcomingLiveProducts01 from "./index";

/** Every host element of a type on screen. */
function allOfType(type: string): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === type) found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** A product's card: the button named for its name and price. */
const cardButton = (name: string) => screen.getByRole("button", { name });
/** The card's photo box: the first thing in its button. */
const photoBox = (name: string) => cardButton(name).children[0] as HostElement;
/** A card's place in the grid: the card's box, which also holds the star. */
const placeOf = (name: string) => cardButton(name).parent?.parent as HostElement;
/** The card buttons' names, in order. */
const cardNames = () => screen.queryAllByRole("button").map((button) => button.props.accessibilityLabel as string).filter((name) => !name.includes("favorites"));

describe("UpcomingLiveProducts01", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("shows the heading and a card per product: its photo, name and price", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.several} />);
    expect(screen.getByRole("header", { name: "Sneak peek" })).toBeOnTheScreen();
    expect(cardNames()).toEqual(["Gold Hoop Earrings, $42.99", "Pearl Drop Necklace, $68.00", "Emerald Cocktail Ring, $42.99"]);
    expect(screen.getByText("Pearl Drop Necklace")).toBeOnTheScreen();
    expect(screen.getByText("$68.00")).toBeOnTheScreen();
    expect(allOfType("Image").map((image) => image.props.source)).toEqual([
      { uri: "https://cdn.shopify.com/s/files/1/product-21_660x.jpg" },
      { uri: "https://cdn.shopify.com/s/files/1/product-22_660x.jpg" },
      // No featured image: the product's first.
      { uri: "https://cdn.shopify.com/s/files/1/ring-front_660x.jpg" },
    ]);
    expect(screen.queryByText("Prices revealed live")).not.toBeOnTheScreen();
  });

  test("each card opens its product; the star beside it, never inside, adds or removes a favourite", async () => {
    const onOpenProduct = jest.fn();
    const onToggleFavorite = jest.fn();
    await renderTile(<UpcomingLiveProducts01 {...fixtures.everything} onOpenProduct={onOpenProduct} onToggleFavorite={onToggleFavorite} />);
    await userEvent.press(cardButton("Gold Hoop Earrings, $42.99"));
    expect(onOpenProduct).toHaveBeenCalledWith(products.hoops);
    const saved = screen.getByRole("button", { name: "Remove from favorites: Pearl Drop Necklace" });
    expect(saved).toHaveProp("accessibilityState", { selected: true });
    const notSaved = screen.getByRole("button", { name: "Add to favorites: Gold Hoop Earrings" });
    expect(notSaved).toHaveProp("accessibilityState", { selected: false });
    expect(insideAnotherControl(notSaved)).toBe(false);
    await userEvent.press(saved);
    expect(onToggleFavorite).toHaveBeenCalledWith(products.necklace);
    expect(onOpenProduct).toHaveBeenCalledTimes(1);
    // No Add to Cart on these cards (§6.2 rule 15's exception for a sneak peek).
    expect(screen.queryByRole("button", { name: /add to cart/i })).not.toBeOnTheScreen();
  });

  test("no stars without somewhere to send them", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.several} />);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
  });

  test("up to 4 products show; with more, 3 and a card saying how many more the show has", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.four} />);
    expect(cardNames()).toHaveLength(4);
    expect(screen.queryByText(/more on the show/)).not.toBeOnTheScreen();
    await renderTile(<UpcomingLiveProducts01 {...fixtures.moreThanFour} />);
    expect(cardNames()).toEqual(["Gold Hoop Earrings, $42.99", "Pearl Drop Necklace, $68.00", "Emerald Cocktail Ring, $42.99"]);
    const more = screen.getByText("+ 4 more on the show");
    expect(more.parent).toHaveStyle({ height: 200, borderRadius: 12, backgroundColor: "#F1F1F1" });
  });

  test("prices kept for the live: a chip by the heading, and Revealed live in place of each price", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.hiddenPrices} />);
    const chipWords = screen.getByText("Prices revealed live");
    expect(chipWords).toHaveStyle({ color: "#B0285A", fontSize: 12 });
    expect(chipWords.parent).toHaveStyle({ backgroundColor: "#FDE8EF" });
    expect(chipWords.parent?.parent).toBe(screen.getByRole("header").parent);
    expect(screen.queryByText("$42.99")).not.toBeOnTheScreen();
    expect(screen.getAllByText("Revealed live")).toHaveLength(3);
    expect(screen.getAllByText("Revealed live")[0]).toHaveStyle({ color: "#B0285A", fontSize: 12 });
    expect(cardButton("Gold Hoop Earrings, Revealed live")).toBeOnTheScreen();
  });

  test("placeholder cards under the heading while the products are read; products already read show instead", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.loading} />);
    expect(screen.getByRole("header", { name: "Sneak peek" })).toBeOnTheScreen();
    const placeholders = screen.getByRole("progressbar", { name: "Loading the show's products" });
    expect(placeholders.children).toHaveLength(2);
    await renderTile(<UpcomingLiveProducts01 {...fixtures.relabelledLoading} />);
    expect(screen.getByRole("progressbar", { name: "Reading the products" })).toBeOnTheScreen();
    await renderTile(<UpcomingLiveProducts01 {...fixtures.loadingWithProducts} />);
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
    expect(screen.getByText("Gold Hoop Earrings")).toBeOnTheScreen();
  });

  test("renders nothing with no products, no data, products that aren't a list, or when hidden", async () => {
    for (const props of [fixtures.none, fixtures.noData, fixtures.notAList, fixtures.hidden]) {
      await renderTile(<UpcomingLiveProducts01 {...props} />);
      expect(drawnByTile()).toHaveLength(0);
    }
  });

  test("a product with no picture: the plain photo", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.four} />);
    expect(photoBox("Mystery Charm, $42.99").children).toHaveLength(0);
    expect(photoBox("Mystery Charm, $42.99")).toHaveStyle({ backgroundColor: "#F1F1F1", height: 200 });
  });

  test("two to a row, 14 apart, lined up with the heading", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.several} />);
    const place = placeOf("Gold Hoop Earrings, $42.99");
    expect(place).toHaveStyle({ width: "50%", paddingHorizontal: 7 });
    expect(place.parent).toHaveStyle({ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -7, rowGap: 14 });
  });

  test("the PM can hide the heading, the stars, or the whole grid", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.extrasHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    // The chip stays: it says why there are no prices.
    expect(screen.getByText("Prices revealed live")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
  });

  test("the PM's words, and their defaults when cleared", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.relabelled} />);
    expect(screen.getByRole("header", { name: "In the show" })).toBeOnTheScreen();
    expect(screen.getByText("Live prices")).toBeOnTheScreen();
    expect(screen.getAllByText("See it live")).toHaveLength(3);
    expect(screen.getByText("4 more to see")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Unsave: Pearl Drop Necklace" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save: Gold Hoop Earrings" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:heart")).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:heart-outline")).toHaveLength(2);
    await renderTile(<UpcomingLiveProducts01 {...fixtures.wordsCleared} />);
    expect(screen.getByRole("header", { name: "Sneak peek" })).toBeOnTheScreen();
    expect(screen.getByText("Prices revealed live")).toBeOnTheScreen();
    expect(screen.getAllByText("Revealed live")).toHaveLength(3);
    expect(screen.getByText("+ 4 more on the show")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to favorites: Gold Hoop Earrings" })).toBeOnTheScreen();
  });

  test("draws in its default look", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.everything} />);
    const heading = screen.getByRole("header");
    expect(heading).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 18, fontWeight: "700" });
    expect(heading.parent?.parent).toHaveStyle({ paddingTop: 24, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 });
    expect(photoBox("Gold Hoop Earrings, $42.99")).toHaveStyle({ height: 200, borderRadius: 12 });
    expect(screen.getByText("Gold Hoop Earrings")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 13 });
    expect(screen.getByText("$68.00")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 12 });
    const star = screen.getByRole("button", { name: "Add to favorites: Gold Hoop Earrings" });
    expect(star).toHaveStyle({ top: 8, right: 8, width: 36, height: 36, borderRadius: 18, backgroundColor: "#FFFFFF" });
    expect(star.parent).toBe(cardButton("Gold Hoop Earrings, $42.99").parent);
    expect(screen.getAllByTestId("icon:star-outline")[0]).toHaveProp("color", THEME.colors.primary.light);
    expect(screen.getByTestId("icon:star")).toBeOnTheScreen();
  });

  test("the PM's look", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.restyled} />);
    const heading = screen.getByRole("header");
    expect(heading).toHaveStyle({ color: "#222222" });
    expect(heading.parent?.parent).toHaveStyle({ paddingTop: 8, paddingLeft: 20, paddingRight: 16 });
    expect(screen.getByText("Prices revealed live")).toHaveStyle({ color: "#1B5E20" });
    expect(screen.getByText("Prices revealed live").parent).toHaveStyle({ backgroundColor: "#E8F5E9" });
    expect(photoBox("Gold Hoop Earrings, Revealed live")).toHaveStyle({ height: 160, borderRadius: 4 });
    expect(placeOf("Gold Hoop Earrings, Revealed live")).toHaveStyle({ paddingHorizontal: 5 });
    expect(screen.getByText("Gold Hoop Earrings")).toHaveStyle({ color: "#333333" });
    expect(screen.getAllByText("Revealed live")[0]).toHaveStyle({ color: "#2E7D32" });
    const star = screen.getByRole("button", { name: "Add to favorites: Gold Hoop Earrings" });
    expect(star).toHaveStyle({ backgroundColor: "#FAFAFA" });
    expect(screen.getAllByTestId("icon:star-outline")[0]).toHaveProp("color", "#E91E63");
    const more = screen.getByText("+ 4 more on the show");
    expect(more).toHaveStyle({ color: "#444444" });
    expect(more.parent).toHaveStyle({ backgroundColor: "#EEEEEE", height: 160, borderRadius: 4 });
    await renderTile(<UpcomingLiveProducts01 {...fixtures.restyledPrices} />);
    expect(screen.getByText("$68.00")).toHaveStyle({ color: "#555555" });
  });

  test("Revealed live takes the chip's words' colour until the PM gives it one", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.hiddenPrices} chipTextColor="#1B5E20" />);
    expect(screen.getAllByText("Revealed live")[0]).toHaveStyle({ color: "#1B5E20" });
  });

  test("a bad publish draws the defaults", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.badColours} />);
    expect(screen.getByRole("header")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("Prices revealed live")).toHaveStyle({ color: "#B0285A" });
    expect(screen.getByText("Prices revealed live").parent).toHaveStyle({ backgroundColor: "#FDE8EF" });
    expect(screen.getByText("Gold Hoop Earrings")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getAllByText("Revealed live")[0]).toHaveStyle({ color: "#B0285A" });
    const star = screen.getByRole("button", { name: "Add to favorites: Gold Hoop Earrings" });
    expect(StyleSheet.flatten(star.props.style).backgroundColor).toBe("#FFFFFF");
    expect(screen.getAllByTestId("icon:star-outline")[0]).toHaveProp("color", THEME.colors.primary.light);
    expect(screen.getByText("+ 4 more on the show").parent).toHaveStyle({ backgroundColor: "#F1F1F1" });

    await renderTile(<UpcomingLiveProducts01 {...fixtures.badLiveLayerValues} />);
    expect(photoBox("Gold Hoop Earrings, $42.99")).toHaveStyle({ height: 200, borderRadius: 20 });
    expect(placeOf("Gold Hoop Earrings, $42.99")).toHaveStyle({ paddingHorizontal: 4 });
    // "no" isn't off: the stars stay, with the default icon for one Ionicons doesn't have.
    expect(screen.getAllByTestId("icon:star-outline")).toHaveLength(3);
    expect(screen.getByRole("header").parent?.parent).toHaveStyle({ paddingTop: 24, paddingLeft: 16, marginBottom: 6 });
  });

  test("products that aren't products are skipped, and a product listed twice shows once", async () => {
    await renderTile(<UpcomingLiveProducts01 {...fixtures.badProducts} />);
    expect(cardNames()).toEqual(["Gold Hoop Earrings, $42.99"]);
    expect(screen.getByRole("button", { name: "Add to favorites: Gold Hoop Earrings" })).toBeOnTheScreen();
  });
});
