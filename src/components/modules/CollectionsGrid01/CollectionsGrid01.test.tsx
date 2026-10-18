import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME, withAlpha } from "@/core/providers";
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

// Layouts and options added 2026-10-18: it takes over CollectionsCarousel01's row in the Tile Store.
describe("CollectionsGrid01's row of circles (CollectionsCarousel01's look)", () => {
  /** The pill behind a circle's words. */
  const pillOf = (name: string) => screen.getByText(name).parent as HostElement;

  test("round photos in a sideways row under a heading at the left, each name in a see-through pill, as CollectionsCarousel01 draws them", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.rowOfCircles} />);
    expect(screen.getByRole("header", { name: "Shop by Collections" })).toHaveStyle({
      fontSize: 18,
      fontWeight: "600",
      lineHeight: 27,
      marginBottom: 8,
      color: colors.text.light,
    });
    expect(screen.getByRole("header", { name: "Shop by Collections" })).not.toHaveStyle({ textAlign: "center" });
    expect(allOfType("RCTScrollView")[0]).toHaveProp("horizontal", true);
    expect(cardNames()).toEqual(["Tops", "Cardigans", "Dresses", "Matching Sets", "Layers", "Sale"]);
    expect(card("Dresses")).toHaveStyle({ width: 125, height: 125, borderRadius: 62.5, marginRight: 16, backgroundColor: colors.surface.light });
    expect(photoOf("Dresses")).toHaveProp("source", { uri: "https://cdn.example.com/collections/dresses.jpg" });
    expect(photoOf("Dresses")).toHaveProp("resizeMode", "cover");
    expect(screen.getByText("Dresses")).toHaveStyle({ fontSize: 12, lineHeight: 18, color: colors.background.light, textAlign: "center" });
    expect(screen.getByText("Dresses")).not.toHaveStyle({ textTransform: "uppercase" });
    expect(screen.getByText("Dresses")).toHaveProp("numberOfLines", 2);
    expect(pillOf("Dresses")).toHaveStyle({ backgroundColor: withAlpha(colors.text.light, 0.29), borderRadius: 50 });
    expect(drawnByTile()[0] as HostElement).toHaveStyle({ paddingTop: 16, paddingBottom: 16, paddingLeft: 16 });
  });

  test("a tap reports the circle's collection", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionsGrid01 {...fixtures.rowOfCircles} onPress={onPress} />);
    await user.press(card("Matching Sets"));
    expect(onPress).toHaveBeenCalledWith("matching-sets");
  });

  test("takes CollectionsCarousel01's fields: circle size, colours, fonts, pill and spacing", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.rowRestyled} />);
    expect(screen.getByRole("header", { name: "Our Edits" })).toHaveStyle({ color: "#C2185B", fontSize: 22, fontWeight: "700" });
    expect(card("Tops")).toHaveStyle({ width: 100, height: 100, borderRadius: 50 });
    expect(screen.getByText("Tops")).toHaveStyle({ color: "#FFF8E1", fontSize: 14 });
    expect(pillOf("Tops")).toHaveStyle({ backgroundColor: "#1B5E20" });
    expect(drawnByTile()[0] as HostElement).toHaveStyle({ paddingTop: 4, paddingBottom: 16, paddingLeft: 24 });
  });

  test("a circle's size held to 80–160, as a number in words too, and 125 for a word", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.rowCircleSizeInWords} />);
    expect(card("Tops")).toHaveStyle({ width: 140 });
    await renderTile(<CollectionsGrid01 {...fixtures.rowCircleTooSmall} />);
    expect(card("Tops")).toHaveStyle({ width: 80 });
    await renderTile(<CollectionsGrid01 {...fixtures.rowCircleTooBig} />);
    expect(card("Tops")).toHaveStyle({ width: 160 });
  });

  test("a line under its heading at the left; the circles keep their pill with a bar asked for; a circle with no photo is plain", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.rowWithSubtitleAndBar} />);
    expect(screen.getByRole("header", { name: "Shop by Collections" })).toHaveStyle({ marginBottom: 2 });
    expect(screen.getByText("Fresh picks every week")).toHaveStyle({ marginBottom: 8, fontSize: 13, color: colors.muted.light });
    expect(screen.getByText("Fresh picks every week")).not.toHaveStyle({ textAlign: "center" });
    expect(pillOf("Dresses")).toHaveStyle({ borderRadius: 50 });
    expect(screen.getByText("Dresses")).toHaveStyle({ color: colors.background.light });
    expect(photoOf("New Arrivals")).toBeUndefined();
    expect(screen.getByText("New Arrivals")).toBeOnTheScreen();
  });
});

describe("CollectionsGrid01's staggered grid", () => {
  test("two columns taking turns, the photos by turns 3:4 and square and filling their shape, so the cards never line up", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.staggered} />);
    expect(cardNames()).toEqual(["Tops", "Dresses", "Cardigans", "Layers"]);
    const leftColumn = card("Tops").parent as HostElement;
    expect(leftColumn).toHaveStyle({ flex: 1, gap: 7 });
    expect(leftColumn).toContainElement(card("Dresses"));
    expect(leftColumn).not.toContainElement(card("Cardigans"));
    expect(leftColumn.parent as HostElement).toHaveStyle({ flexDirection: "row", alignItems: "flex-start", gap: 7, paddingHorizontal: 10.5 });
    expect(photoOf("Tops")).toHaveStyle({ width: "100%", aspectRatio: 3 / 4 });
    expect(photoOf("Dresses")).toHaveStyle({ aspectRatio: 1 });
    expect(photoOf("Cardigans")).toHaveStyle({ aspectRatio: 1 });
    expect(photoOf("Layers")).toHaveStyle({ aspectRatio: 3 / 4 });
    expect(photoOf("Tops")).toHaveProp("resizeMode", "cover");
    // The grid's card: a hairline frame, the name under the photo.
    expect(frameOf("Tops")).toHaveStyle({ borderWidth: StyleSheet.hairlineWidth });
    expect(screen.getByText("Tops")).toHaveStyle({ textTransform: "uppercase" });
  });
});

describe("CollectionsGrid01's bento", () => {
  test("two short cards stacked beside a tall one as high as both, at the right", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionsGrid01 {...fixtures.bento} onPress={onPress} />);
    expect(cardNames()).toEqual(["Tops", "Dresses", "Layers"]);
    const stacked = card("Tops").parent as HostElement;
    expect(stacked).toHaveStyle({ flex: 1, gap: 7 });
    expect(stacked).toContainElement(card("Dresses"));
    const block = stacked.parent as HostElement;
    expect(block).toHaveStyle({ flexDirection: "row", gap: 7 });
    expect(block.children.at(-1)).toBe(card("Layers"));
    expect(card("Layers")).toHaveStyle({ flex: 1 });
    expect(frameOf("Layers")).toHaveStyle({ flex: 1 });
    expect(photoOf("Layers")).toHaveStyle({ width: "100%", flex: 1 });
    expect(photoOf("Layers")).toHaveProp("resizeMode", "cover");
    expect(photoOf("Tops")).toHaveStyle({ aspectRatio: 1 });
    expect(block.parent as HostElement).toHaveStyle({ gap: 7, paddingHorizontal: 10.5 });
    await user.press(card("Layers"));
    expect(onPress).toHaveBeenCalledWith("layers");
  });

  test("blocks take turns: the tall card at the right, then at the left", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.bentoSix} />);
    expect(cardNames()).toEqual(["Tops", "Cardigans", "Dresses", "Matching Sets", "Layers", "Sale"]);
    const secondBlock = card("Matching Sets").parent as HostElement;
    expect(secondBlock).toHaveStyle({ flexDirection: "row" });
    expect(secondBlock.children[0]).toBe(card("Matching Sets"));
    expect(card("Matching Sets")).toHaveStyle({ flex: 1 });
    expect(photoOf("Matching Sets")).toHaveStyle({ flex: 1 });
    expect((card("Layers").parent as HostElement)).toContainElement(card("Sale"));
  });

  test("two left over sit side by side, one left over is wide", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.bentoFive} />);
    const pair = card("Matching Sets").parent as HostElement;
    expect(pair).toHaveStyle({ flexDirection: "row", gap: 7 });
    expect(pair).toContainElement(card("Layers"));
    expect(card("Layers")).toHaveStyle({ flex: 1 });
    expect(photoOf("Layers")).toHaveStyle({ aspectRatio: 1 });
    await renderTile(<CollectionsGrid01 {...fixtures.bentoFour} />);
    expect(photoOf("Matching Sets")).toHaveStyle({ width: "100%", aspectRatio: 2 });
  });
});

describe("CollectionsGrid01's name on a bar", () => {
  test("the name on a bar across the photo's foot, in the brand colour with its words in the colour on it", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.nameOnBar} />);
    const name = screen.getByText("Matching Sets");
    expect(name).toHaveStyle({ color: colors.onPrimary.light, paddingVertical: 6, textAlign: "center" });
    expect(name).toHaveProp("numberOfLines", 1);
    const bar = name.parent as HostElement;
    expect(bar).toHaveStyle({ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.primary.light });
    expect(frameOf("Matching Sets")).toContainElement(bar);
    // Still the grid's whole photo, two to a row.
    expect(card("Matching Sets")).toHaveStyle({ width: "50%" });
    expect(photoOf("Matching Sets")).toHaveProp("resizeMode", "contain");
  });

  test("the PM's bar and words colours; on the bento's tall card too", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.ownBar} />);
    expect(screen.getByText("Tops")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByText("Tops").parent as HostElement).toHaveStyle({ backgroundColor: "#D81B60" });
    await renderTile(<CollectionsGrid01 {...fixtures.bentoOnBars} />);
    expect(screen.getByText("Layers").parent as HostElement).toHaveStyle({ position: "absolute", bottom: 0 });
    expect(frameOf("Layers")).toContainElement(screen.getByText("Layers"));
  });

  test("off by default: the name under the photo, in ink", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.shopAll} />);
    expect(screen.getByText("Tops").parent).toBe(frameOf("Tops"));
    expect(screen.getByText("Tops")).toHaveStyle({ paddingVertical: 12.6, color: colors.text.light });
  });
});

describe("CollectionsGrid01's line under the heading", () => {
  test("centred under the heading in a muted colour, the heading's room below moved under it", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.subtitle} />);
    expect(screen.getByRole("header", { name: "Beauty, Your Way" })).toHaveStyle({ paddingBottom: 4, textAlign: "center" });
    expect(screen.getByText("Discover handpicked products for every skin, style, and self-care ritual")).toHaveStyle({
      textAlign: "center",
      paddingHorizontal: 14,
      paddingBottom: 10.5,
      fontSize: 13,
      color: colors.muted.light,
    });
    expect(card("Tops")).toHaveStyle({ width: `${100 / 3}%` });
  });

  test("shown without a heading; none when emptied, the heading as before", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.subtitleWithoutHeading} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByText("Shop the edit")).toBeOnTheScreen();
    await renderTile(<CollectionsGrid01 {...fixtures.subtitleCleared} />);
    expect(screen.getByRole("header", { name: "SHOP ALL:" })).toHaveStyle({ paddingBottom: 10.5 });
    expect((drawnByTile()[0] as HostElement).children).toHaveLength(2);
  });

  test("the PM's colour and size", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.ownSubtitleLook} />);
    expect(screen.getByText("Shop the edit")).toHaveStyle({ color: "#6D4C41", fontSize: 15 });
  });
});

describe("CollectionsGrid01's new options on a bad publish", () => {
  test("a layout off the list is the grid, words for the bar keep the name under the photo, and a line that isn't words is none", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.badLayoutOptions} />);
    expect(card("Tops")).toHaveStyle({ width: "50%", padding: 3.5 });
    expect(screen.getByText("Tops").parent).toBe(frameOf("Tops"));
    expect(screen.getByRole("header", { name: "SHOP ALL:" })).toHaveStyle({ paddingBottom: 10.5 });
    expect((drawnByTile()[0] as HostElement).children).toHaveLength(2);
  });
});
