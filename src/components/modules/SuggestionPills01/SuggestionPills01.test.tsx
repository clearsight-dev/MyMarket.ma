import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { Dimensions } from "react-native";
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
