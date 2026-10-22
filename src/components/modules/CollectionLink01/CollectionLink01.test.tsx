import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CollectionLink01 from "./index";

const { colors } = THEME;

describe("CollectionLink01", () => {
  test("shows its title as a link, as production's Shop rows: size 18, black, two lines, a hairline divider and no arrow", async () => {
    await renderTile(<CollectionLink01 {...fixtures.newArrivals} />);
    const link = screen.getByRole("link", { name: "New Arrivals" });
    const title = screen.getByText("New Arrivals");
    expect(title).toHaveStyle({ fontSize: 18, color: colors.onBackground.light });
    expect(title).toHaveProp("numberOfLines", 2);
    expect(link).toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E2E2E2" });
    expect(StyleSheet.flatten(link.props.style).backgroundColor).toBeUndefined();
    expect(screen.queryByTestId("icon:chevron-forward")).not.toBeOnTheScreen();
  });

  test("a tap reports the collection's handle, for the screen to open", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionLink01 {...fixtures.newArrivals} onPress={onPress} />);
    await user.press(screen.getByRole("link", { name: "New Arrivals" }));
    expect(onPress).toHaveBeenCalledWith("new-arrivals");
  });

  test("reports the handle without the spaces a PM typed around it", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionLink01 {...fixtures.handleWithSpacesAround} onPress={onPress} />);
    await user.press(screen.getByRole("link", { name: "Dresses" }));
    expect(onPress).toHaveBeenCalledWith("dresses");
  });

  test("the PM can show an arrow, 22 wide and 12 from the title", async () => {
    await renderTile(<CollectionLink01 {...fixtures.withArrow} />);
    const arrow = screen.getByTestId("icon:chevron-forward");
    expect(arrow).toHaveProp("size", 22);
    expect(arrow).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByRole("link", { name: "New Arrivals" })).toHaveStyle({ gap: 12 });
  });

  test("the PM can hide the divider", async () => {
    await renderTile(<CollectionLink01 {...fixtures.noDivider} />);
    expect(screen.getByRole("link", { name: "New Arrivals" })).toHaveStyle({ borderBottomWidth: 0 });
  });

  test("a long title keeps to two lines", async () => {
    await renderTile(<CollectionLink01 {...fixtures.longTitle} />);
    expect(screen.getByText(fixtures.longTitle.title)).toHaveProp("numberOfLines", 2);
  });

  test("the PM can give the title one to three lines, sent as a number or as words", async () => {
    await renderTile(<CollectionLink01 {...fixtures.oneLine} />);
    expect(screen.getByText("New Arrivals")).toHaveProp("numberOfLines", 1);
    await renderTile(<CollectionLink01 {...fixtures.threeLines} />);
    expect(screen.getByText("New Arrivals")).toHaveProp("numberOfLines", 3);
    await renderTile(<CollectionLink01 {...fixtures.threeLinesInWords} />);
    expect(screen.getByText("New Arrivals")).toHaveProp("numberOfLines", 3);
  });

  test("keeps 22 above and below and 16 at the sides, and a PM's side changes that side only", async () => {
    await renderTile(<CollectionLink01 {...fixtures.newArrivals} />);
    expect(screen.getByRole("link", { name: "New Arrivals" })).toHaveStyle({ paddingTop: 22, paddingBottom: 22, paddingLeft: 16, paddingRight: 16 });
    await renderTile(<CollectionLink01 {...fixtures.tighterTop} />);
    expect(screen.getByRole("link", { name: "New Arrivals" })).toHaveStyle({ paddingTop: 8, paddingBottom: 22, paddingLeft: 16, paddingRight: 16 });
  });

  test("the PM can recolour the text, arrow, divider and background, and change the title's font size and weight", async () => {
    await renderTile(<CollectionLink01 {...fixtures.restyled} />);
    expect(screen.getByText("New Arrivals")).toHaveStyle({ color: "#C2185B", fontSize: 22, fontWeight: "700" });
    expect(screen.getByTestId("icon:chevron-forward")).toHaveProp("color", "#1B5E20");
    expect(screen.getByRole("link", { name: "New Arrivals" })).toHaveStyle({ borderBottomColor: "#D4A373", backgroundColor: "#FFF8E1" });
  });

  test("a colour can be one of the theme's", async () => {
    await renderTile(<CollectionLink01 {...fixtures.themeColours} />);
    expect(screen.getByText("New Arrivals")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByTestId("icon:chevron-forward")).toHaveProp("color", "#707070");
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<CollectionLink01 {...fixtures.badColours} />);
    const link = screen.getByRole("link", { name: "New Arrivals" });
    expect(screen.getByText("New Arrivals")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:chevron-forward")).toHaveProp("color", colors.onBackground.light);
    expect(link).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(StyleSheet.flatten(link.props.style).backgroundColor).toBeUndefined();
  });

  test("renders nothing without a title", async () => {
    await renderTile(<CollectionLink01 {...fixtures.noTitle} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing without a collection: no handle, only spaces, or not text at all", async () => {
    await renderTile(<CollectionLink01 {...fixtures.noHandle} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<CollectionLink01 {...fixtures.blankHandle} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<CollectionLink01 {...fixtures.handleNotText} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("CollectionLink01, a bad publish", () => {
  test("a line limit in words, 0 or above 3 gives the title its two lines", async () => {
    await renderTile(<CollectionLink01 {...fixtures.lineLimitInWords} />);
    expect(screen.getByText("New Arrivals")).toHaveProp("numberOfLines", 2);
    await renderTile(<CollectionLink01 {...fixtures.lineLimitZero} />);
    expect(screen.getByText("New Arrivals")).toHaveProp("numberOfLines", 2);
    await renderTile(<CollectionLink01 {...fixtures.lineLimitTooHigh} />);
    expect(screen.getByText("New Arrivals")).toHaveProp("numberOfLines", 2);
  });

  test("still draws the row, with its own size and lines, and its own spacing for sides it got wrong", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionLink01 {...fixtures.badLiveLayerValues} onPress={onPress} />);
    const link = screen.getByRole("link", { name: "Sale" });
    const title = screen.getByText("Sale");
    expect(title).toHaveStyle({ color: colors.onBackground.light, fontSize: 18 });
    expect(title).toHaveProp("numberOfLines", 2);
    expect(screen.getByTestId("icon:chevron-forward")).toHaveProp("color", colors.onBackground.light);
    expect(link).toHaveStyle({ borderBottomColor: "#E2E2E2", paddingTop: 22, paddingLeft: 16, marginBottom: 6 });
    expect(StyleSheet.flatten(link.props.style).backgroundColor).toBeUndefined();
    await user.press(link);
    expect(onPress).toHaveBeenCalledWith("sale");
  });
});
