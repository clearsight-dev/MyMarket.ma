import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { Dimensions, StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import SuggestionPills01 from "./index";

const { colors } = THEME;

const pill = (name: string) => screen.getByRole("link", { name });
const pillNames = () => screen.getAllByRole("link").map((link) => link.props.accessibilityLabel);

describe("SuggestionPills01", () => {
  test("draws its pills in a sideways row under its heading, each an icon then its words on one line", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.byCategory} />);
    expect(screen.getByRole("header", { name: "Shop by category" })).toHaveStyle({ fontSize: 17.5, fontWeight: "600", color: colors.onBackground.light });
    expect(pillNames()).toEqual(["Tops", "T-Shirts", "Shoes & Accessories"]);
    expect(screen.getAllByTestId("icon:trending-up")).toHaveLength(3);
    expect(screen.getAllByTestId("icon:trending-up")[0]).toHaveProp("size", 16);
    expect(screen.getByText("T-Shirts")).toHaveStyle({ fontSize: 17, color: colors.onBackground.light });
    expect(screen.getByText("T-Shirts")).toHaveProp("numberOfLines", 1);
    expect(pill("T-Shirts")).toHaveStyle({ maxWidth: Math.round(Dimensions.get("window").width * 0.72), gap: 4 });
  });

  test("a tap reports the pill's collection, for the screen to open", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SuggestionPills01 {...fixtures.byCategory} onPress={onPress} />);
    await user.press(pill("Shoes & Accessories"));
    expect(onPress).toHaveBeenCalledWith("shoes-accessories");
  });

  test("searches for the pill's words when the PM chose that, and opens nothing", async () => {
    const onPress = jest.fn();
    const onSearch = jest.fn();
    await renderTile(<SuggestionPills01 {...fixtures.byCategory} pillTap="search" onPress={onPress} onSearch={onSearch} />);
    await userEvent.press(screen.getByRole("button", { name: "Tops" }));
    expect(onSearch).toHaveBeenCalledWith("Tops");
    expect(onPress).not.toHaveBeenCalled();
  });

  test("with no heading, or the heading switched off, shows the pills alone", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.noHeading} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("link")).toHaveLength(3);
    await renderTile(<SuggestionPills01 {...fixtures.headingHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("the PM can switch the icon off or pick another; a blank one keeps the default", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.noIcon} />);
    expect(screen.queryByTestId("icon:trending-up")).not.toBeOnTheScreen();
    await renderTile(<SuggestionPills01 {...fixtures.otherIcon} />);
    expect(screen.getAllByTestId("icon:pricetag-outline")).toHaveLength(3);
    await renderTile(<SuggestionPills01 {...fixtures.blankIcon} />);
    expect(screen.getAllByTestId("icon:trending-up")).toHaveLength(3);
  });

  test("leaves out pills with no words or nothing to open, and trims a handle's spaces", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SuggestionPills01 {...fixtures.someUnusable} onPress={onPress} />);
    expect(pillNames()).toEqual(["Tops"]);
    await user.press(pill("Tops"));
    expect(onPress).toHaveBeenCalledWith("tops");
  });

  test("draws nothing with no usable pills, or when the PM hides it", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.noPills} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<SuggestionPills01 {...fixtures.itemsNotAList} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<SuggestionPills01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM can recolour the heading, words and icons, change their fonts and the spacing", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.restyled} />);
    expect(screen.getByRole("header", { name: "Popular Searches" })).toHaveStyle({ color: "#C2185B", fontSize: 22, fontWeight: "700" });
    expect(screen.getByText("Tops")).toHaveStyle({ color: "#1B5E20", fontSize: 14 });
    expect(screen.getAllByTestId("icon:trending-up")[0]).toHaveProp("color", "#D4A373");
    expect(drawnByTile()[0] as HostElement).toHaveStyle({ marginTop: 0, paddingBottom: 8 });
  });

  test("still draws every pill when a bad publish sends words for numbers", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.getByRole("header", { name: "Shop by category" })).toHaveStyle({ fontSize: 17.5 });
    expect(drawnByTile()[0] as HostElement).toHaveStyle({ marginTop: 16 });
  });
});

describe("SuggestionPills01, a long list", () => {
  test("draws the first 15 pills and no more: the Live Layer field's limit", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.tooMany} />);
    expect(pillNames()).toHaveLength(15);
    expect(pillNames()[14]).toMatch(/^Collection 15/);
  });
});

/** A pill's own style, flattened: what it is drawn with. */
const styleOf = (element: HostElement) => StyleSheet.flatten(element.props.style) ?? {};
/** The row the pills sit in: the sideways scroller's content style (its content view, then the scroller). */
const rowStyle = () => StyleSheet.flatten(pill("Tops").parent?.parent?.props.contentContainerStyle) ?? {};

describe("SuggestionPills01, the pills' look and the chosen pill", () => {
  test("off by default: today's padding, no fill, no outline, square corners, no gap, every pill a link", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.byCategory} />);
    const tops = pill("Tops");
    expect(tops).toHaveStyle({ paddingTop: 6, paddingRight: 8, paddingBottom: 6, paddingLeft: 8, borderWidth: 0, borderRadius: 0 });
    expect(styleOf(tops)).not.toHaveProperty("backgroundColor");
    expect(styleOf(tops)).not.toHaveProperty("marginLeft");
    expect(rowStyle()).toMatchObject({ gap: 0, paddingHorizontal: 12, paddingVertical: 6 });
    expect(pillNames()).toEqual(["Tops", "T-Shirts", "Shoes & Accessories"]);
    expect(screen.queryByRole("link", { selected: true })).not.toBeOnTheScreen();
  });

  test("the PM's rounded, outlined, filled pills a gap apart", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.outlinedRail} />);
    const tops = pill("Tops");
    expect(tops).toHaveStyle({
      backgroundColor: colors.background.light,
      borderColor: "#E2E2E2",
      borderWidth: 1,
      borderRadius: 24,
      paddingTop: 6,
      paddingRight: 12,
      paddingBottom: 6,
      paddingLeft: 12,
    });
    // Level with the heading, which starts 16 in.
    expect(rowStyle()).toMatchObject({ gap: 8, paddingHorizontal: 16 });
    expect(screen.queryByTestId("icon:trending-up")).not.toBeOnTheScreen();
  });

  test("a hairline outline is one pixel wide", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.hairlineOutline} />);
    expect(pill("Tops")).toHaveStyle({ borderWidth: StyleSheet.hairlineWidth, borderColor: "#9E9E9E" });
  });

  test("the collection on screen is filled in the chosen colours, marked selected, and isn't a link", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SuggestionPills01 {...fixtures.outlinedRail} onPress={onPress} />);
    expect(pillNames()).toEqual(["Tops", "Shoes & Accessories"]);
    const chosen = screen.getByLabelText("T-Shirts");
    expect(chosen).toBeSelected();
    // Its outline is the fill's colour, so it is the size of the others.
    expect(chosen).toHaveStyle({ backgroundColor: colors.primary.light, borderColor: colors.primary.light, borderWidth: 1, borderRadius: 24 });
    expect(screen.getByText("T-Shirts")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.onBackground.light });
    await user.press(screen.getByText("T-Shirts"));
    expect(onPress).not.toHaveBeenCalled();
  });

  test("by default the chosen pill is filled in the theme's onBackground with words and icon in its background", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.chosenByDefault} />);
    const chosen = screen.getByLabelText("Tops");
    expect(chosen).toBeSelected();
    expect(chosen).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.background.light });
    expect(screen.getAllByTestId("icon:trending-up")[0]).toHaveProp("color", colors.background.light);
    expect(screen.getAllByTestId("icon:trending-up")[1]).toHaveProp("color", colors.onBackground.light);
    expect(pillNames()).toEqual(["T-Shirts", "Shoes & Accessories"]);
  });

  test("a handle no pill has chooses none", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.chosenNotInList} />);
    expect(pillNames()).toEqual(["Tops", "T-Shirts", "Shoes & Accessories"]);
  });

  test("a bad publish: an unknown outline is none, words for numbers are the defaults, a number for the handle chooses none", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.badPillLook} />);
    const tops = pill("Tops");
    expect(tops).toHaveStyle({ borderWidth: 0, borderRadius: 0, paddingTop: 6, paddingLeft: 8 });
    expect(styleOf(tops).backgroundColor).toBeUndefined();
    expect(rowStyle()).toMatchObject({ gap: 0 });
    expect(pillNames()).toEqual(["Tops", "T-Shirts", "Shoes & Accessories"]);
  });
});

// Products in the pills (2026-10-18): the list holds collections and products.
describe("SuggestionPills01's product pills", () => {
  test("a product pill opens its product, not a collection; no Add to Cart (rule 15's word pills)", async () => {
    const onOpenProduct = jest.fn();
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SuggestionPills01 {...fixtures.productPills} onOpenProduct={onOpenProduct} onPress={onPress} />);
    expect(screen.getByRole("header", { name: "YOU MIGHT BE INTERESTED IN" })).toBeOnTheScreen();
    expect(screen.getAllByRole("link").map((link) => link.props.accessibilityLabel)).toEqual([
      "Long Sleeve Hooded Cardigan",
      "Turtleneck Dress",
      "Pleated Midi Skirt",
    ]);
    expect(screen.getByRole("link", { name: "Turtleneck Dress" })).toHaveStyle({ borderWidth: 1, borderRadius: 24, borderColor: colors.onBackground.light });
    expect(screen.queryByTestId("icon:trending-up")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "Turtleneck Dress" }));
    expect(onOpenProduct).toHaveBeenCalledWith("turtleneck-dress");
    expect(onPress).not.toHaveBeenCalled();
  });

  test("collections and products in one row: each opens its own kind, and only a collection's pill is chosen", async () => {
    const onOpenProduct = jest.fn();
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SuggestionPills01 {...fixtures.mixedPills} onOpenProduct={onOpenProduct} onPress={onPress} />);
    // The open collection's pill isn't a link; the product with the same handle still is.
    expect(screen.getAllByRole("link").map((link) => link.props.accessibilityLabel)).toEqual(["Turtleneck Dress", "The Tops Bundle", "Sale"]);
    expect(screen.getByLabelText("Tops")).toBeSelected();
    await user.press(screen.getByRole("link", { name: "The Tops Bundle" }));
    expect(onOpenProduct).toHaveBeenCalledWith("tops");
    await user.press(screen.getByRole("link", { name: "Sale" }));
    expect(onPress).toHaveBeenCalledWith("sale");
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onOpenProduct).toHaveBeenCalledTimes(1);
  });

  test("collection pills saved before products could be picked still draw and open their collections", async () => {
    const onPress = jest.fn();
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SuggestionPills01 {...fixtures.savedCollectionPills} onPress={onPress} onOpenProduct={onOpenProduct} />);
    expect(screen.getByRole("header", { name: "Shop by category" })).toBeOnTheScreen();
    expect(screen.getByLabelText("T-Shirts")).toBeSelected();
    await user.press(screen.getByRole("link", { name: "Tops" }));
    expect(onPress).toHaveBeenCalledWith("tops");
    expect(onOpenProduct).not.toHaveBeenCalled();
  });

  test("with nothing to open a product, a product pill's tap does nothing", async () => {
    const user = userEvent.setup();
    await renderTile(<SuggestionPills01 {...fixtures.productPills} />);
    await user.press(screen.getByRole("link", { name: "Turtleneck Dress" }));
    expect(screen.getByRole("link", { name: "Turtleneck Dress" })).toBeOnTheScreen();
  });
});

// Columns, added 2026-10-18 (the old Text Collection Grid): the pills wrap onto lines.
describe("SuggestionPills01 in columns", () => {
  /** The scrollers on screen: none in columns. */
  const scrollers = () => {
    const found: HostElement[] = [];
    const visit = (element: HostElement) => {
      if (element.type === "RCTScrollView") found.push(element);
      for (const child of element.children) if (typeof child !== "string") visit(child);
    };
    visit(screen.container);
    return found;
  };

  test("two to a line by default, each pill as wide as its words in its half, with no sideways scroll", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SuggestionPills01 {...fixtures.textLinksInColumns} onPress={onPress} />);
    expect(scrollers()).toHaveLength(0);
    expect(pillNames()).toEqual(["Skin Care", "Hair Care", "Lip Care", "Bath Care"]);
    const cell = pill("Hair Care").parent as HostElement;
    expect(cell).toHaveStyle({ width: "50%", paddingRight: 16, alignItems: "flex-start" });
    expect(cell.parent as HostElement).toHaveStyle({ flexDirection: "row", flexWrap: "wrap", rowGap: 16, paddingHorizontal: 12 });
    expect(pill("Hair Care")).toHaveStyle({ maxWidth: "100%" });
    expect(screen.getAllByTestId("icon:trending-up")).toHaveLength(4);
    expect(screen.getByRole("header", { name: "Trending Now" })).toBeOnTheScreen();
    await user.press(pill("Bath Care"));
    expect(onPress).toHaveBeenCalledWith("bath-care");
  });

  test("the PM's count and pill look; the open collection's pill is chosen, not a link", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.outlinedPillsInColumns} />);
    expect(pill("Tops").parent as HostElement).toHaveStyle({ width: `${100 / 3}%`, paddingRight: 8 });
    expect(pill("Tops")).toHaveStyle({ borderWidth: 1, borderRadius: 16 });
    expect(screen.queryByRole("link", { name: "Cardigans" })).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Cardigans")).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect((screen.getByLabelText("Cardigans").parent as HostElement)).toHaveStyle({ width: `${100 / 3}%` });
  });

  test("a count in words is read, one out of 1–4 is two, and a layout off the list is the row", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.columnsInWords} />);
    expect(pill("Tops").parent as HostElement).toHaveStyle({ width: "25%" });
    await renderTile(<SuggestionPills01 {...fixtures.columnsOutOfRange} />);
    expect(pill("Tops").parent as HostElement).toHaveStyle({ width: "50%" });
    await renderTile(<SuggestionPills01 {...fixtures.badLayout} />);
    expect(scrollers()[0]).toHaveProp("horizontal", true);
    expect(pill("Tops")).toHaveStyle({ maxWidth: Math.round(Dimensions.get("window").width * 0.72) });
  });

  test("the row by default, as before", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.byCategory} />);
    expect(scrollers()[0]).toHaveProp("horizontal", true);
    expect(scrollers()[0]).toHaveProp("keyboardShouldPersistTaps", "handled");
  });

  test("the layouts that draw as one of these (2026-10-20): Columns on a Block wraps; Row on a Block and Outlined Pills scroll", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.trendingBlockInColumns} />);
    expect(scrollers()).toHaveLength(0);
    expect(pill("Skin Care").parent as HostElement).toHaveStyle({ width: "50%" });
    await renderTile(<SuggestionPills01 {...fixtures.trendingBlockInRow} />);
    expect(scrollers()[0]).toHaveProp("horizontal", true);
    await renderTile(<SuggestionPills01 {...fixtures.productPills} />);
    expect(scrollers()[0]).toHaveProp("horizontal", true);
  });
});

describe("SuggestionPills01's section colour (2026-10-19)", () => {
  test("a block of colour behind the heading and the pills, inside the section's margins, in columns or the row", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.trendingBlockInColumns} />);
    const section = drawnByTile()[0] as HostElement;
    expect(section).toHaveStyle({ backgroundColor: "#F1F1F1", marginLeft: 16, marginRight: 16, paddingTop: 16 });
    expect(screen.getByRole("header", { name: "Trending Now" }).parent).toBe(section);
    expect(screen.getAllByRole("link")).toHaveLength(4);

    await renderTile(<SuggestionPills01 {...fixtures.trendingBlockInRow} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByRole("header", { name: "Trending Now" }).parent).toBe(drawnByTile()[0] as HostElement);
  });

  test("none by default, and an emptied colour or \"transparent\" (a layout's none) is none", async () => {
    const fillOf = (view: HostElement) => StyleSheet.flatten(view.props.style)?.backgroundColor;
    await renderTile(<SuggestionPills01 {...fixtures.byCategory} />);
    expect(fillOf(drawnByTile()[0] as HostElement)).toBeUndefined();
    await renderTile(<SuggestionPills01 {...fixtures.sectionColourEmptied} />);
    expect(fillOf(drawnByTile()[0] as HostElement)).toBeUndefined();
    await renderTile(<SuggestionPills01 {...fixtures.byCategory} backgroundColor="transparent" />);
    expect(fillOf(drawnByTile()[0] as HostElement)).toBeUndefined();
  });
});

describe("SuggestionPills01's colours", () => {
  test("the PM's colours: the six theme colours, or colours written out", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.ownColours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByRole("header", { name: "Shop by category" })).toHaveStyle({ color: colors.primary.light });
    expect(pill("T-Shirts")).toHaveStyle({ backgroundColor: "#FFF8E1", borderColor: "rgba(0,0,0,0.3)" });
    expect(screen.getByText("T-Shirts")).toHaveStyle({ color: "#37474F" });
    expect(screen.getAllByTestId("icon:trending-up")[1]).toHaveProp("color", colors.accent.light);
    expect(screen.getByLabelText("Tops")).toHaveStyle({ backgroundColor: colors.primary.light, borderColor: colors.primary.light });
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.badColours} />);
    expect(StyleSheet.flatten((drawnByTile()[0] as HostElement).props.style)?.backgroundColor).toBeUndefined();
    expect(screen.getByRole("header", { name: "Shop by category" })).toHaveStyle({ color: colors.onBackground.light });
    expect(styleOf(pill("T-Shirts")).backgroundColor).toBeUndefined();
    expect(pill("T-Shirts")).toHaveStyle({ borderWidth: 1, borderColor: "#E2E2E2" });
    expect(screen.getByText("T-Shirts")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getAllByTestId("icon:trending-up")[1]).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByLabelText("Tops")).toHaveStyle({ backgroundColor: colors.onBackground.light, borderColor: colors.onBackground.light });
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.background.light });
  });
});
