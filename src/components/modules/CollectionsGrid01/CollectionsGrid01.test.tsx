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
    expect(heading).toHaveStyle({ fontSize: 16, fontWeight: "600", textAlign: "center", color: colors.onBackground.light });
    expect(cardNames()).toEqual(["Dresses", "Tops", "Shoes + Accessories", "Sale"]);
    expect(card("Tops")).toHaveStyle({ width: "50%", padding: 3.5 });
    expect(frameOf("Tops")).toHaveStyle({ borderWidth: StyleSheet.hairlineWidth, borderColor: colors.onBackground.light });
    expect(photoOf("Tops")).toHaveProp("source", { uri: "https://cdn.example.com/collections/tops.jpg" });
    expect(photoOf("Tops")).toHaveProp("resizeMode", "contain");
    expect(photoOf("Tops")).toHaveStyle({ width: "100%", aspectRatio: 1 });
    expect(screen.getByText("Tops")).toHaveStyle({
      fontSize: 11.9,
      letterSpacing: 1,
      textTransform: "uppercase",
      textAlign: "center",
      color: colors.onBackground.light,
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
    expect(square).toHaveStyle({ aspectRatio: 1, backgroundColor: "#F1F1F1" });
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
    expect(frameOf("Tops")).toHaveStyle({ borderColor: "#E2E2E2" });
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
      color: colors.onBackground.light,
    });
    expect(screen.getByRole("header", { name: "Shop by Collections" })).not.toHaveStyle({ textAlign: "center" });
    expect(allOfType("RCTScrollView")[0]).toHaveProp("horizontal", true);
    expect(cardNames()).toEqual(["Tops", "Cardigans", "Dresses", "Matching Sets", "Layers", "Sale"]);
    expect(card("Dresses")).toHaveStyle({ width: 125, height: 125, borderRadius: 62.5, marginRight: 16, backgroundColor: "#F1F1F1" });
    expect(photoOf("Dresses")).toHaveProp("source", { uri: "https://cdn.example.com/collections/dresses.jpg" });
    expect(photoOf("Dresses")).toHaveProp("resizeMode", "cover");
    expect(screen.getByText("Dresses")).toHaveStyle({ fontSize: 12, lineHeight: 18, color: colors.background.light, textAlign: "center" });
    expect(screen.getByText("Dresses")).not.toHaveStyle({ textTransform: "uppercase" });
    expect(screen.getByText("Dresses")).toHaveProp("numberOfLines", 2);
    expect(pillOf("Dresses")).toHaveStyle({ backgroundColor: withAlpha(colors.onBackground.light, 0.29), borderRadius: 50 });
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
    expect(screen.getByText("Fresh picks every week")).toHaveStyle({ marginBottom: 8, fontSize: 13, color: "#707070" });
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
  test("the name on a bar across the photo's foot, in the theme's primary with its words in its onPrimary", async () => {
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
    expect(screen.getByText("Tops")).toHaveStyle({ paddingVertical: 12.6, color: colors.onBackground.light });
  });
});

describe("CollectionsGrid01's names at the left (2026-10-20)", () => {
  test("under the photo: each name at its card's left, 10 in", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.namesAtLeft} />);
    expect(screen.getByText("Tops")).toHaveStyle({ textAlign: "left", paddingHorizontal: 10, textTransform: "uppercase" });
    expect(frameOf("Tops")).toHaveStyle({ backgroundColor: "#F5F5F5" });
  });

  test("across the photo's foot in the bento, on the light strip", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.bentoNamesAtLeft} />);
    const name = screen.getByText("Layers");
    expect(name).toHaveStyle({ textAlign: "left", paddingHorizontal: 10 });
    expect(name.parent as HostElement).toHaveStyle({ position: "absolute", bottom: 0 });
  });

  test("centred by default, and for an alignment off the list", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.shopAll} />);
    expect(screen.getByText("Tops")).toHaveStyle({ textAlign: "center", paddingHorizontal: 7 });
    await renderTile(<CollectionsGrid01 {...fixtures.badLabelAlign} />);
    expect(screen.getByText("Tops")).toHaveStyle({ textAlign: "center", paddingHorizontal: 7 });
  });
});

describe("CollectionsGrid01's line under the heading", () => {
  test("centred under the heading in grey, the heading's room below moved under it", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.subtitle} />);
    expect(screen.getByRole("header", { name: "Beauty, Your Way" })).toHaveStyle({ paddingBottom: 4, textAlign: "center" });
    expect(screen.getByText("Discover handpicked products for every skin, style, and self-care ritual")).toHaveStyle({
      textAlign: "center",
      paddingHorizontal: 14,
      paddingBottom: 10.5,
      fontSize: 13,
      color: "#707070",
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

// More looks added 2026-10-18: the old catalog's collection tiles as options.
/** The view a card's photo sits in (the row's cards). */
const photoBoxOf = (name: string) => photoOf(name).parent as HostElement;
/** The views under `root` across a photo's foot (a bar or a strip): pinned to the bottom, not the top. */
const footBars = (root: HostElement) =>
  allOfType("View", root).filter((view) => {
    const style = StyleSheet.flatten(view.props.style);
    return style?.position === "absolute" && style.bottom === 0 && style.top === undefined;
  });

describe("CollectionsGrid01's list", () => {
  test("a line per collection in a hairline frame: a square photo at the left, the name in spaced capitals, an arrow at the end, under a centred heading", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionsGrid01 {...fixtures.list} onPress={onPress} />);
    expect(screen.getByRole("header", { name: "SHOP BY COLLECTION" })).toHaveStyle({ textAlign: "center" });
    expect(cardNames()).toEqual(["Tops", "Dresses", "Cardigans", "Neutrals"]);
    expect(card("Tops")).toHaveStyle({ flexDirection: "row", alignItems: "center", borderWidth: StyleSheet.hairlineWidth, borderColor: "#E2E2E2" });
    expect(card("Tops").parent as HostElement).toHaveStyle({ gap: 10, paddingHorizontal: 10.5 });
    expect(photoOf("Tops")).toHaveStyle({ width: 120, aspectRatio: 1 });
    expect(photoOf("Tops")).toHaveProp("resizeMode", "cover");
    expect(screen.getByText("Tops")).toHaveStyle({ flex: 1, fontSize: 14, textTransform: "uppercase", letterSpacing: 1, color: colors.onBackground.light });
    const arrows = screen.getAllByTestId("icon:arrow-forward");
    expect(arrows).toHaveLength(4);
    expect(card("Neutrals")).toContainElement(arrows[3]);
    expect(arrows[0]).toHaveProp("color", colors.onBackground.light);
    await user.press(card("Cardigans"));
    expect(onPress).toHaveBeenCalledWith("cardigans");
  });

  test("the PM can take the arrow away, change it and the photo's width, and give the lines a colour and corners", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.listWithoutArrow} />);
    expect(screen.queryByTestId("icon:arrow-forward")).not.toBeOnTheScreen();
    expect(cardNames()).toEqual(["Tops", "Dresses"]);
    await renderTile(<CollectionsGrid01 {...fixtures.listRestyled} />);
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(2);
    expect(screen.getAllByTestId("icon:chevron-forward")[0]).toHaveProp("color", "#6D4C41");
    expect(photoOf("Tops")).toHaveStyle({ width: 80 });
    expect(card("Tops")).toHaveStyle({ backgroundColor: "#FAFAFA", borderRadius: 8 });
    expect(screen.getByText("Tops")).toHaveStyle({ color: "#6D4C41" });
    // A collection with no photo: a plain square of the same width.
    expect(photoOf("New Arrivals")).toBeUndefined();
    expect(card("New Arrivals").children[0] as HostElement).toHaveStyle({ width: 80, aspectRatio: 1, backgroundColor: "#F1F1F1" });
  });

  test("a list where no collection has a photo has no photo column: no empty squares, the name at the line's left", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.listWithoutPhotos} />);
    expect(cardNames()).toEqual(["New Arrivals", "Kids"]);
    expect(card("Kids").children[0] as HostElement).toHaveTextContent("Kids");
    expect(card("Kids")).toHaveStyle({ paddingLeft: 16, paddingVertical: 22 });
    expect(screen.getAllByTestId("icon:arrow-forward")).toHaveLength(2);
  });

  test("a bad publish keeps the arrow and the photo's width, and holds the corners to 24", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.listBadValues} />);
    expect(screen.getByTestId("icon:arrow-forward")).toBeOnTheScreen();
    expect(photoOf("Tops")).toHaveStyle({ width: 120 });
    expect(card("Tops")).toHaveStyle({ borderRadius: 24 });
    await renderTile(<CollectionsGrid01 {...fixtures.listPhotoTooWide} />);
    expect(photoOf("Tops")).toHaveStyle({ width: 160 });
  });

  test("ignores the older bar switch: the name stays beside the photo, in ink", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.oldBarSwitchInList} />);
    expect(footBars(screen.container)).toHaveLength(0);
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.onBackground.light });
  });
});

describe("CollectionsGrid01's row in other shapes", () => {
  test("square cards a share of the screen wide, rounded, each name under its photo at the left", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.rowOfSquares} />);
    expect(allOfType("RCTScrollView")[0]).toHaveProp("horizontal", true);
    expect(card("Dresses")).toHaveStyle({ width: Math.round(390 * 0.4), marginRight: 12 });
    expect(photoBoxOf("Dresses")).toHaveStyle({ width: "100%", aspectRatio: 1, borderRadius: 12, overflow: "hidden" });
    expect(photoOf("Dresses")).toHaveProp("resizeMode", "cover");
    expect(screen.getByText("Dresses")).toHaveStyle({ paddingTop: 8, fontSize: 14, color: colors.onBackground.light });
    expect(screen.getByText("Dresses")).not.toHaveStyle({ textTransform: "uppercase" });
    expect(screen.getByText("Dresses")).not.toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("Dresses").parent).toBe(card("Dresses"));
  });

  test("landscape and portrait cards, each name over its photo's foot on a light strip", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.rowOfLandscapeCards} />);
    expect(photoBoxOf("Layers")).toHaveStyle({ aspectRatio: 3 / 2 });
    const strip = screen.getByText("Layers").parent as HostElement;
    expect(strip).toHaveStyle({ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: withAlpha(colors.background.light, 0.7) });
    expect(photoBoxOf("Layers")).toContainElement(strip);
    expect(screen.getByText("Layers")).toHaveProp("numberOfLines", 1);
    expect(screen.getByText("Layers")).toHaveStyle({ color: colors.onBackground.light, fontSize: 14 });
    await renderTile(<CollectionsGrid01 {...fixtures.rowOfPortraitCards} />);
    expect(photoBoxOf("Dresses")).toHaveStyle({ aspectRatio: 2 / 3 });
  });

  test("large cards with the next one peeking in, under a heading on a pill at the left", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.rowOfLargeCards} />);
    expect(card("Furniture")).toHaveStyle({ width: Math.round(390 * 0.85) });
    expect(photoBoxOf("Furniture")).toHaveStyle({ borderRadius: 20 });
    const heading = screen.getByRole("header", { name: "SHOP BY CATEGORY" });
    expect(heading).toHaveStyle({ color: colors.onPrimary.light });
    expect(heading.parent as HostElement).toHaveStyle({ backgroundColor: "#8D7461", borderRadius: 9999 });
    expect(heading.parent?.parent as HostElement).toHaveStyle({ alignItems: "flex-start", marginBottom: 8 });
    expect(screen.getByText("Furniture")).toHaveStyle({ fontSize: 18 });
  });

  test("on a dark section: the section's colour inside its spacing, the PM's words colours", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.rowOnDark} />);
    expect(drawnByTile()[0] as HostElement).toHaveStyle({ backgroundColor: "#121212", paddingTop: 16, paddingLeft: 16 });
    expect(screen.getByRole("header", { name: "Showcase" })).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByText("Tops")).toHaveStyle({ color: "#E0E0E0" });
    expect(photoBoxOf("Tops")).toHaveStyle({ aspectRatio: 2 / 3, borderRadius: 8 });
  });

  test("the circles with their names under them or over their foot; a circle with no photo is plain", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.rowCirclesNamesUnder} />);
    expect(card("Dresses")).toHaveStyle({ width: 125, marginRight: 16 });
    expect(photoBoxOf("Dresses")).toHaveStyle({ aspectRatio: 1, borderRadius: 62.5, backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Dresses")).toHaveStyle({ textAlign: "center", paddingTop: 6, fontSize: 12, color: colors.onBackground.light });
    expect(photoOf("New Arrivals")).toBeUndefined();
    expect(screen.getByText("New Arrivals")).toBeOnTheScreen();
    await renderTile(<CollectionsGrid01 {...fixtures.rowCirclesNamesOver} />);
    expect(card("Dresses")).toHaveStyle({ width: 100 });
    expect(screen.getByText("Dresses").parent as HostElement).toHaveStyle({ position: "absolute", bottom: 0 });
    expect(screen.getByText("Dresses")).toHaveStyle({ textAlign: "center" });
  });

  test("another shape keeps the row's own name place, a pill; a card can have a colour behind its name", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionsGrid01 {...fixtures.rowSquaresOnPills} onPress={onPress} />);
    const pill = screen.getByText("Dresses").parent as HostElement;
    expect(pill).toHaveStyle({ backgroundColor: withAlpha(colors.onBackground.light, 0.29), borderRadius: 50 });
    expect(screen.getByText("Dresses")).toHaveStyle({ color: colors.background.light });
    expect(photoBoxOf("Dresses")).toContainElement(pill);
    expect(card("New Arrivals").children[0] as HostElement).toHaveStyle({ aspectRatio: 1, backgroundColor: "#F1F1F1" });
    await user.press(card("New Arrivals"));
    expect(onPress).toHaveBeenCalledWith("new-arrivals");
    await renderTile(<CollectionsGrid01 {...fixtures.rowSquaresOnCards} />);
    expect(card("Dresses")).toHaveStyle({ backgroundColor: "#F5F5F5", borderRadius: 10, overflow: "hidden" });
    expect(screen.getByText("Dresses")).toHaveStyle({ paddingHorizontal: 8, paddingBottom: 8 });
  });

  test("a card's width held to 0.25–0.9 of the screen, as a number in words too", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.rowCardWidthInWords} />);
    expect(card("Dresses")).toHaveStyle({ width: Math.round(390 * 0.6) });
    await renderTile(<CollectionsGrid01 {...fixtures.rowCardWidthTooSmall} />);
    expect(card("Dresses")).toHaveStyle({ width: Math.round(390 * 0.25) });
    await renderTile(<CollectionsGrid01 {...fixtures.rowCardWidthTooBig} />);
    expect(card("Dresses")).toHaveStyle({ width: Math.round(390 * 0.9) });
  });

  test("ignores the older bar switch, and a shape or place off its list is the circle with its pill", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.oldBarSwitchInRow} />);
    expect(footBars(screen.container)).toHaveLength(0);
    expect(screen.getByText("Tops")).toHaveStyle({ paddingTop: 8, color: colors.onBackground.light });
    await renderTile(<CollectionsGrid01 {...fixtures.badRowShapeAndPlace} />);
    expect(card("Dresses")).toHaveStyle({ width: 125, height: 125, borderRadius: 62.5 });
    expect(screen.getByText("Dresses").parent as HostElement).toHaveStyle({ borderRadius: 50 });
  });
});

describe("CollectionsGrid01's photo shapes and name places in the grid", () => {
  test("round photos with the names on pills: no frame, the photo filling its circle", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.gridOfCirclesOnPills} />);
    expect(card("Bath Care")).toHaveStyle({ width: `${100 / 3}%` });
    expect(frameOf("Bath Care")).toHaveStyle({ borderWidth: 0, borderRadius: 9999, overflow: "hidden" });
    expect(photoOf("Bath Care")).toHaveProp("resizeMode", "cover");
    const pill = screen.getByText("Bath Care").parent as HostElement;
    expect(pill).toHaveStyle({ backgroundColor: withAlpha(colors.onBackground.light, 0.29), borderRadius: 50 });
    expect(pill.parent?.parent as HostElement).toHaveStyle({ position: "absolute", alignItems: "center", justifyContent: "center" });
    expect(screen.getByText("Bath Care")).toHaveStyle({ color: colors.background.light, fontSize: 12 });
    expect(frameOf("Bath Care")).toContainElement(pill);
  });

  test("round photos four to a row with the names under them; four to a row as words too", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.gridOfCircles} />);
    expect(card("Lip Care")).toHaveStyle({ width: "25%" });
    expect(frameOf("Lip Care")).toHaveStyle({ borderWidth: 0 });
    expect(frameOf("Lip Care")).not.toHaveStyle({ borderRadius: 9999 });
    expect(photoOf("Lip Care")).toHaveStyle({ width: "100%", aspectRatio: 1, borderRadius: 9999 });
    expect(screen.getByText("Lip Care").parent).toBe(frameOf("Lip Care"));
    expect(screen.getByText("Lip Care")).toHaveStyle({ fontSize: 13, textTransform: "none" });
    await renderTile(<CollectionsGrid01 {...fixtures.fourPerRow} />);
    expect(card("Tops")).toHaveStyle({ width: "25%" });
    await renderTile(<CollectionsGrid01 {...fixtures.fourPerRowInWords} />);
    expect(card("Tops")).toHaveStyle({ width: "25%" });
  });

  test("a bar on a round photo sits in the circle", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.gridCirclesOnBars} />);
    expect(frameOf("Tops")).toHaveStyle({ borderRadius: 9999 });
    expect(screen.getByText("Tops").parent as HostElement).toHaveStyle({ position: "absolute", bottom: 0, backgroundColor: colors.primary.light });
  });

  test("an arch: the card's top a half circle as wide as the card, from the screen's width less the section's sides", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.arch} />);
    // (390 − 14 for the grid's sides) ÷ 2 − 7 for the card's own.
    expect(frameOf("Tops")).toHaveStyle({ borderTopLeftRadius: 90.5, borderTopRightRadius: 90.5, borderWidth: StyleSheet.hairlineWidth });
    expect(photoOf("Tops")).toHaveProp("resizeMode", "cover");
    await renderTile(<CollectionsGrid01 {...fixtures.archWithSideSpacing} />);
    expect(frameOf("Tops")).toHaveStyle({ borderTopLeftRadius: 80.5 });
    await renderTile(<CollectionsGrid01 {...fixtures.gridOfArches} />);
    expect(frameOf("Pets Toys")).toHaveStyle({ borderRadius: 24, borderTopLeftRadius: 90.5, backgroundColor: "#FFFBEA", borderColor: "#F2D16B" });
  });

  test("the photo shape is the grid's: the staggered grid keeps its own", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.archInStaggered} />);
    expect(frameOf("Tops")).not.toHaveStyle({ borderTopLeftRadius: 90.5 });
    expect(photoOf("Tops")).toHaveStyle({ aspectRatio: 3 / 4 });
  });

  test("a card colour behind the names, on a grey section", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.gridOnGrey} />);
    expect(frameOf("Tops")).toHaveStyle({ backgroundColor: "#F7F7F7", borderColor: "#DDDDDD" });
    expect(drawnByTile()[0] as HostElement).toHaveStyle({ backgroundColor: "#F2F2F2", marginTop: 10, paddingBottom: 7 });
  });

  test("rounded cards with the names over their foot on a light strip", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.gridNamesOverPhotos} />);
    expect(frameOf("Hair Care")).toHaveStyle({ borderRadius: 14, overflow: "hidden" });
    const strip = screen.getByText("Hair Care").parent as HostElement;
    expect(strip).toHaveStyle({ position: "absolute", bottom: 0, backgroundColor: withAlpha(colors.background.light, 0.7) });
    expect(screen.getByText("Hair Care")).toHaveStyle({ color: colors.onBackground.light, paddingVertical: 6 });
    expect(photoOf("Hair Care")).toHaveProp("resizeMode", "contain");
  });

  test("the staggered grid and the bento take the name places too", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.staggeredOnPills} />);
    expect(screen.getByText("Tops").parent as HostElement).toHaveStyle({ borderRadius: 50 });
    expect(photoOf("Tops")).toHaveStyle({ aspectRatio: 3 / 4 });
    await renderTile(<CollectionsGrid01 {...fixtures.bentoNamesOverPhotos} />);
    expect(frameOf("Layers")).toHaveStyle({ flex: 1, borderRadius: 12 });
    expect(frameOf("Layers")).toContainElement(screen.getByText("Layers").parent as HostElement);
    expect(screen.getByText("Layers").parent as HostElement).toHaveStyle({ position: "absolute", bottom: 0 });
  });

  test("the older bar switch is the bar with the name placed under the photo; another place wins over it", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.oldBarSwitchUnder} />);
    expect(screen.getByText("Tops").parent as HostElement).toHaveStyle({ position: "absolute", backgroundColor: colors.primary.light });
    await renderTile(<CollectionsGrid01 {...fixtures.oldBarSwitchWithPill} />);
    expect(screen.getByText("Tops").parent as HostElement).toHaveStyle({ borderRadius: 50 });
    expect(footBars(screen.container)).toHaveLength(0);
  });

  test("a bad publish: a shape or place off its list, words for the corners or the pill switch, are the default grid", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.badShapesAndPlaces} />);
    expect(frameOf("Tops")).toHaveStyle({ borderWidth: StyleSheet.hairlineWidth });
    expect(frameOf("Tops")).not.toHaveStyle({ borderRadius: 9999 });
    expect(frameOf("Tops")).not.toHaveStyle({ borderTopLeftRadius: 90.5 });
    expect(photoOf("Tops")).toHaveProp("resizeMode", "contain");
    expect(screen.getByText("Tops").parent).toBe(frameOf("Tops"));
    expect(screen.getByRole("header", { name: "SHOP ALL:" })).toHaveStyle({ paddingHorizontal: 14, color: colors.onBackground.light });
  });

  test("off by default: no fill behind the cards or the section, and an emptied colour is none", async () => {
    const fillOf = (view: HostElement) => StyleSheet.flatten(view.props.style)?.backgroundColor;
    await renderTile(<CollectionsGrid01 {...fixtures.shopAll} />);
    expect(fillOf(frameOf("Tops"))).toBeUndefined();
    expect(fillOf(drawnByTile()[0] as HostElement)).toBeUndefined();
    await renderTile(<CollectionsGrid01 {...fixtures.coloursEmptied} />);
    expect(fillOf(frameOf("Tops"))).toBeUndefined();
    expect(fillOf(drawnByTile()[0] as HostElement)).toBeUndefined();
  });
});

describe("CollectionsGrid01's heading on a pill", () => {
  test("centred over the grid on a pill in the theme's primary, its words in its onPrimary, the line under it as before", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.headingOnPill} />);
    const heading = screen.getByRole("header", { name: "SHOP ALL:" });
    expect(heading).toHaveStyle({ color: colors.onPrimary.light, fontSize: 16 });
    expect(heading).not.toHaveStyle({ paddingHorizontal: 14 });
    expect(heading.parent as HostElement).toHaveStyle({ backgroundColor: colors.primary.light, borderRadius: 9999, paddingHorizontal: 14, paddingVertical: 5 });
    expect(heading.parent?.parent as HostElement).toHaveStyle({ alignItems: "center", paddingBottom: 4 });
    expect(screen.getByText("Shop the edit")).toHaveStyle({ textAlign: "center" });
  });

  test("the PM's pill and words colours", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.headingOnOwnPill} />);
    const heading = screen.getByRole("header", { name: "SALE" });
    expect(heading).toHaveStyle({ color: "#FFF8E1" });
    expect(heading.parent as HostElement).toHaveStyle({ backgroundColor: "#C62828" });
  });
});

describe("CollectionsGrid01 without names (2026-10-19)", () => {
  /** Every word the tile drew, the heading's included. */
  const wordsDrawn = () => allOfType("Text").map((element) => element.children.join(""));

  test("the old dark showcase: portrait photos alone on the section's colour, the heading at the left; screen readers still say each name", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionsGrid01 {...fixtures.rowOnDarkNoNames} onPress={onPress} />);
    expect(wordsDrawn()).toEqual(["Showcase"]);
    expect(screen.getByRole("header", { name: "Showcase" })).toHaveStyle({ color: colors.background.light });
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(cardNames()).toEqual(["Cardigans", "Tops", "Dresses", "Layers"]);
    expect(photoOf("Tops").parent).toHaveStyle({ aspectRatio: 2 / 3, borderRadius: 8 });
    await user.press(card("Dresses"));
    expect(onPress).toHaveBeenCalledWith("dresses");
  });

  test("the grid, the staggered grid and the bento: the photos alone in their frames, wherever the name was placed", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.gridNoNames} />);
    expect(wordsDrawn()).toEqual([]);
    expect(cardNames()).toEqual(["Dresses", "Tops", "Shoes + Accessories", "Sale"]);
    expect(frameOf("Tops")).toHaveStyle({ borderWidth: StyleSheet.hairlineWidth });
    expect(photoOf("Tops")).toHaveStyle({ width: "100%", aspectRatio: 1 });

    await renderTile(<CollectionsGrid01 {...fixtures.staggeredNoNames} />);
    expect(wordsDrawn()).toEqual([]);
    // The left column, then the right.
    expect(cardNames()).toEqual(["Tops", "Dresses", "Cardigans"]);

    await renderTile(<CollectionsGrid01 {...fixtures.bentoNoNames} />);
    expect(wordsDrawn()).toEqual([]);
    // The two short cards stacked at the left, the tall one at the right.
    expect(cardNames()).toEqual(["Tops", "Dresses", "Layers"]);
  });

  test("the row: no pill on the circles, no name under a square", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.rowCirclesNoNames} />);
    expect(wordsDrawn()).toEqual([]);
    expect(card("Dresses")).toHaveStyle({ width: 125, height: 125, borderRadius: 62.5 });
    expect(photoOf("Dresses")).toBeTruthy();

    await renderTile(<CollectionsGrid01 {...fixtures.rowSquaresNoNames} />);
    expect(wordsDrawn()).toEqual([]);
    expect(cardNames()).toEqual(["Dresses"]);
  });

  test("the list: each line its photo and, at its end, the arrow", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.listNoNames} />);
    expect(wordsDrawn()).toEqual([]);
    expect(cardNames()).toEqual(["Tops", "Dresses"]);
    expect(card("Tops")).toHaveStyle({ flexDirection: "row", justifyContent: "space-between" });
    expect(screen.getAllByTestId("icon:arrow-forward")).toHaveLength(2);
  });

  test("off by default, and words for the switch keep the names", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.badHideNames} />);
    expect(screen.getByText("Tops")).toBeOnTheScreen();
    await renderTile(<CollectionsGrid01 {...fixtures.list} />);
    expect(card("Tops")).not.toHaveStyle({ justifyContent: "space-between" });
  });
});

describe("CollectionsGrid01's colours, a bad publish", () => {
  test("every colour draws the tile's own: a hex cut short, words, a blank, a number, a name cut short", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.badColours} />);
    expect(screen.getByRole("header", { name: "SHOP ALL:" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Shop the edit")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.onBackground.light });
    expect(frameOf("Tops")).toHaveStyle({ borderColor: colors.onBackground.light });
    expect(StyleSheet.flatten(frameOf("Tops").props.style).backgroundColor).toBeUndefined();
    expect(StyleSheet.flatten((drawnByTile()[0] as HostElement).props.style).backgroundColor).toBeUndefined();
  });

  test("on a heading pill and name bars: the theme's primary behind, its onPrimary on it", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.badColoursOnPillAndBar} />);
    const heading = screen.getByRole("header", { name: "SHOP ALL:" });
    expect(heading).toHaveStyle({ color: colors.onPrimary.light });
    expect(heading.parent as HostElement).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Matching Sets")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("Matching Sets").parent as HostElement).toHaveStyle({ backgroundColor: colors.primary.light });
  });

  test("on name pills: the theme's onBackground at 29%, its background on it", async () => {
    await renderTile(<CollectionsGrid01 {...fixtures.badColoursOnNamePills} />);
    expect(screen.getByText("Tops").parent as HostElement).toHaveStyle({ backgroundColor: withAlpha(colors.onBackground.light, 0.29) });
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.background.light });
  });
});
