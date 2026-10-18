import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CollectionsGrid01 from "./index";

const { colors } = THEME;

/** Every element of a type under `root`, in order. */
function allOfType(type: string, root: HostElement = screen.container): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === type) found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(root);
  return found;
}

const card = (name: string) => screen.getByRole("link", { name });
/** A card's frame: the view round its photo and words. */
const frameOf = (name: string) => card(name).children[0] as HostElement;
const photoOf = (name: string) => allOfType("Image", card(name))[0];
const cardNames = () => screen.getAllByRole("link").map((link) => link.props.accessibilityLabel);

describe("CollectionsGrid01", () => {
  test("draws its cards two to a row under a centred heading, each a whole photo over its name in spaced capitals", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.shopAll} />);
    const heading = screen.getByRole("header", { name: "SHOP ALL:" });
    expect(heading).toHaveStyle({ fontSize: 16, fontWeight: "600", textAlign: "center", color: colors.text.light });
    expect(cardNames()).toEqual(["Dresses", "Tops", "Shoes + Accessories", "Sale"]);
    expect(card("Tops")).toHaveStyle({ width: "50%", padding: 3.5 });
    expect(frameOf("Tops")).toHaveStyle({ borderWidth: StyleSheet.hairlineWidth, borderColor: colors.text.light });
    expect(photoOf("Tops")).toHaveProp("source", { uri: "https://cdn.example.com/collections/tops.jpg" });
    expect(photoOf("Tops")).toHaveProp("resizeMode", "contain");
    expect(photoOf("Tops")).toHaveStyle({ width: "100%", aspectRatio: 1 });
    expect(screen.getByText("Tops")).toHaveStyle({
      fontSize: 11.9,
      letterSpacing: 1,
      textTransform: "uppercase",
      textAlign: "center",
      color: colors.text.light,
    });
    expect(screen.getByText("Shoes + Accessories")).toHaveProp("numberOfLines", 2);
  });

  test("a tap reports the card's collection, for the screen to open", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionsGrid01 {...fixtures.shopAll} onPress={onPress} />);
    await user.press(card("Shoes + Accessories"));
    expect(onPress).toHaveBeenCalledWith("shoes-accessories");
  });

  test("with no heading, or the heading switched off, shows the cards alone", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.noHeading} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("link")).toHaveLength(4);
    await renderTile(<CollectionsGrid01 {...fixtures.headingHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("the PM can set one to three cards per row, sent as a number or as words", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.threePerRow} />);
    expect(card("Tops")).toHaveStyle({ width: `${100 / 3}%` });
    await renderTile(<CollectionsGrid01 {...fixtures.threePerRowInWords} />);
    expect(card("Tops")).toHaveStyle({ width: `${100 / 3}%` });
    await renderTile(<CollectionsGrid01 {...fixtures.onePerRow} />);
    expect(card("Tops")).toHaveStyle({ width: "100%" });
  });

  test("a card with no photo keeps its name, over a plain square", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.noPhoto} />);
    expect(photoOf("New Arrivals")).toBeUndefined();
    const square = frameOf("New Arrivals").children[0] as HostElement;
    expect(square).toHaveStyle({ aspectRatio: 1, backgroundColor: colors.surface.light });
    expect(screen.getByText("New Arrivals")).toBeOnTheScreen();
  });

  test("leaves out cards with no words or nothing to open, and trims a handle's spaces", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionsGrid01 {...fixtures.someUnusable} onPress={onPress} />);
    expect(cardNames()).toEqual(["Dresses"]);
    await user.press(card("Dresses"));
    expect(onPress).toHaveBeenCalledWith("dresses");
  });

  test("draws nothing with no usable cards", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.noCards} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<CollectionsGrid01 {...fixtures.onlyUnusableCards} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<CollectionsGrid01 {...fixtures.itemsNotAList} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("keeps 10 above and 7 below, and a PM's side changes that side only", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.shopAll} />);
    const tile = drawnByTile()[0] as HostElement;
    expect(tile).toHaveStyle({ marginTop: 10, paddingBottom: 7 });
    await renderTile(<CollectionsGrid01 {...fixtures.restyled} />);
    expect(drawnByTile()[0] as HostElement).toHaveStyle({ marginTop: 0, paddingBottom: 24 });
  });

  test("the PM can recolour the heading, words and outlines, and change their fonts", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.restyled} />);
    expect(screen.getByRole("header", { name: "Shop the Edit" })).toHaveStyle({ color: "#C2185B", fontSize: 20, fontWeight: "700" });
    expect(screen.getByText("Tops")).toHaveStyle({ color: "#1B5E20", fontSize: 14, letterSpacing: 0, textTransform: "none" });
    expect(frameOf("Tops")).toHaveStyle({ borderColor: "#D4A373" });
  });

  test("a colour can be one of the theme's", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.themeColours} />);
    expect(screen.getByRole("header", { name: "SHOP ALL:" })).toHaveStyle({ color: colors.primary.light });
    expect(frameOf("Tops")).toHaveStyle({ borderColor: colors.border.light });
  });

  test("still draws every card when a bad publish sends words and out-of-range numbers", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getAllByRole("link")).toHaveLength(4);
    expect(card("Tops")).toHaveStyle({ width: "50%" });
    expect(screen.getByRole("header", { name: "SHOP ALL:" })).toHaveStyle({ fontSize: 16 });
    expect(drawnByTile()[0] as HostElement).toHaveStyle({ marginTop: 10, paddingBottom: 7 });
    await renderTile(<CollectionsGrid01 {...fixtures.columnsOutOfRange} />);
    expect(card("Tops")).toHaveStyle({ width: "50%" });
  });
});

describe("CollectionsGrid01, a long list", () => {
  test("draws the first 15 cards and no more: the Live Layer field's limit", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.tooMany} />);
    expect(cardNames()).toHaveLength(15);
    expect(cardNames()[14]).toMatch(/^Collection 15/);
  });
});

describe("CollectionsGrid01, hidden", () => {
  test("the PM can hide it: neither the heading nor the cards", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("off by default, and words for the switch keep it", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.shopAll} />);
    expect(cardNames()).toHaveLength(4);
    await renderTile(<CollectionsGrid01 {...fixtures.badHide} />);
    expect(screen.getByRole("header", { name: "SHOP ALL:" })).toBeOnTheScreen();
    expect(cardNames()).toHaveLength(4);
  });
});
