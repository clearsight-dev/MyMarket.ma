import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME, withAlpha } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CollectionsCarousel01 from "./index";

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

const circle = (name: string) => screen.getByRole("link", { name });
const photoOf = (name: string) => allOfType("Image", circle(name))[0];
/** The pill behind a circle's words. */
const pillOf = (name: string) => screen.getByText(name).parent as HostElement;
const circleNames = () => screen.getAllByRole("link").map((link) => link.props.accessibilityLabel);

describe("CollectionsCarousel01", () => {
  test("draws round photos in a sideways row under its heading, each name in a see-through pill", async () => {
    await renderTile(<CollectionsCarousel01 {...fixtures.byCollections} />);
    expect(screen.getByRole("header", { name: "Shop by Collections" })).toHaveStyle({
      fontSize: 18,
      fontWeight: "600",
      lineHeight: 27,
      color: colors.onBackground.light,
    });
    expect(allOfType("RCTScrollView")[0]).toHaveProp("horizontal", true);
    expect(circleNames()).toEqual(["Featured", "Most Popular", "Active Sets"]);
    expect(circle("Most Popular")).toHaveStyle({ width: 125, height: 125, borderRadius: 62.5, marginRight: 16 });
    expect(photoOf("Most Popular")).toHaveProp("source", { uri: "https://cdn.example.com/collections/popular.jpg" });
    expect(photoOf("Most Popular")).toHaveProp("resizeMode", "cover");
    expect(screen.getByText("Most Popular")).toHaveStyle({ fontSize: 12, lineHeight: 18, color: colors.background.light, textAlign: "center" });
    expect(screen.getByText("Most Popular")).toHaveProp("numberOfLines", 2);
    expect(pillOf("Most Popular")).toHaveStyle({ backgroundColor: withAlpha(colors.onBackground.light, 0.29), borderRadius: 50 });
  });

  test("a tap reports the circle's collection, for the screen to open", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionsCarousel01 {...fixtures.byCollections} onPress={onPress} />);
    await user.press(circle("Active Sets"));
    expect(onPress).toHaveBeenCalledWith("active-sets");
  });

  test("with no heading, or the heading switched off, shows the circles alone", async () => {
    await renderTile(<CollectionsCarousel01 {...fixtures.noHeading} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("link")).toHaveLength(3);
    await renderTile(<CollectionsCarousel01 {...fixtures.headingHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("a circle with no photo keeps its name on a plain circle", async () => {
    await renderTile(<CollectionsCarousel01 {...fixtures.noPhoto} />);
    expect(photoOf("New Arrivals")).toBeUndefined();
    expect(circle("New Arrivals")).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("New Arrivals")).toBeOnTheScreen();
  });

  test("leaves out circles with no words or nothing to open, and trims a handle's spaces", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionsCarousel01 {...fixtures.someUnusable} onPress={onPress} />);
    expect(circleNames()).toEqual(["Featured"]);
    await user.press(circle("Featured"));
    expect(onPress).toHaveBeenCalledWith("all");
  });

  test("draws nothing with no usable circles", async () => {
    await renderTile(<CollectionsCarousel01 {...fixtures.noCircles} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<CollectionsCarousel01 {...fixtures.itemsNotAList} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("keeps 16 above, below and at the left, and a PM's side changes that side only", async () => {
    await renderTile(<CollectionsCarousel01 {...fixtures.byCollections} />);
    expect(drawnByTile()[0] as HostElement).toHaveStyle({ paddingTop: 16, paddingBottom: 16, paddingLeft: 16 });
    await renderTile(<CollectionsCarousel01 {...fixtures.restyled} />);
    expect(drawnByTile()[0] as HostElement).toHaveStyle({ paddingTop: 4, paddingBottom: 16, paddingLeft: 24 });
  });

  test("the PM can resize the circles, recolour the heading, names and pill, and change their fonts", async () => {
    await renderTile(<CollectionsCarousel01 {...fixtures.restyled} />);
    expect(circle("Featured")).toHaveStyle({ width: 100, height: 100, borderRadius: 50 });
    expect(screen.getByRole("header", { name: "Our Edits" })).toHaveStyle({ color: "#C2185B", fontSize: 22, fontWeight: "700" });
    expect(screen.getByText("Featured")).toHaveStyle({ color: "#FFF8E1", fontSize: 14 });
    expect(pillOf("Featured")).toHaveStyle({ backgroundColor: "#1B5E20" });
    await renderTile(<CollectionsCarousel01 {...fixtures.sizeInWords} />);
    expect(circle("Featured")).toHaveStyle({ width: 140 });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<CollectionsCarousel01 {...fixtures.themeColours} />);
    expect(screen.getByRole("header", { name: "Our Edits" })).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("Featured")).toHaveStyle({ color: colors.onAccent.light });
    expect(pillOf("Featured")).toHaveStyle({ backgroundColor: colors.accent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a number", async () => {
    await renderTile(<CollectionsCarousel01 {...fixtures.badColours} />);
    expect(screen.getByRole("header", { name: "Our Edits" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Featured")).toHaveStyle({ color: colors.background.light });
    expect(pillOf("Featured")).toHaveStyle({ backgroundColor: withAlpha(colors.onBackground.light, 0.29) });
  });

  test("keeps the circles 80–160 wide, and the default when a bad publish sends words", async () => {
    await renderTile(<CollectionsCarousel01 {...fixtures.sizeTooSmall} />);
    expect(circle("Featured")).toHaveStyle({ width: 80 });
    await renderTile(<CollectionsCarousel01 {...fixtures.sizeTooBig} />);
    expect(circle("Featured")).toHaveStyle({ width: 160 });
    await renderTile(<CollectionsCarousel01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(circle("Featured")).toHaveStyle({ width: 125 });
    expect(screen.getByRole("header", { name: "Shop by Collections" })).toHaveStyle({ fontSize: 18 });
    expect(drawnByTile()[0] as HostElement).toHaveStyle({ paddingTop: 16, paddingLeft: 16 });
  });
});

describe("CollectionsCarousel01, a long list", () => {
  test("draws the first 15 circles and no more: the Live Layer field's limit", async () => {
    await renderTile(<CollectionsCarousel01 {...fixtures.tooMany} />);
    expect(circleNames()).toHaveLength(15);
    expect(circleNames()[14]).toMatch(/^Collection 15/);
  });
});
