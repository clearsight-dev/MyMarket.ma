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
    expect(screen.getByRole("header", { name: "Shop by category" })).toHaveStyle({ fontSize: 17.5, fontWeight: "600", color: colors.text.light });
    expect(pillNames()).toEqual(["Tops", "T-Shirts", "Shoes & Accessories"]);
    expect(screen.getAllByTestId("icon:trending-up")).toHaveLength(3);
    expect(screen.getAllByTestId("icon:trending-up")[0]).toHaveProp("size", 16);
    expect(screen.getByText("T-Shirts")).toHaveStyle({ fontSize: 17, color: colors.text.light });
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
      borderColor: colors.border.light,
      borderWidth: 1,
      borderRadius: 24,
      paddingTop: 6,
      paddingRight: 12,
      paddingBottom: 6,
      paddingLeft: 12,
    });
    expect(rowStyle()).toMatchObject({ gap: 8 });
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
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.text.light });
    await user.press(screen.getByText("T-Shirts"));
    expect(onPress).not.toHaveBeenCalled();
  });

  test("by default the chosen pill is filled in the text colour with words and icon in the background colour", async () => {
    await renderTile(<SuggestionPills01 {...fixtures.chosenByDefault} />);
    const chosen = screen.getByLabelText("Tops");
    expect(chosen).toBeSelected();
    expect(chosen).toHaveStyle({ backgroundColor: colors.text.light });
    expect(screen.getByText("Tops")).toHaveStyle({ color: colors.background.light });
    expect(screen.getAllByTestId("icon:trending-up")[0]).toHaveProp("color", colors.background.light);
    expect(screen.getAllByTestId("icon:trending-up")[1]).toHaveProp("color", colors.text.light);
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
