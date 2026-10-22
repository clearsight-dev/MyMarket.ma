import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ReplayNowCard01 from "./index";

const card = () => drawnByTile()[0] as HostElement;
const buyButton = (name = "Buy Brushed Knit Cardigan, $58.00") => screen.getByRole("button", { name });
const images = () => {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
};

describe("ReplayNowCard01", () => {
  test("shows the product on screen: its photo with the Buy strip, its title and its price", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.showing} />);
    expect(screen.getByText("Buy")).toBeOnTheScreen();
    expect(screen.getByText("Brushed Knit Cardigan")).toBeOnTheScreen();
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(images()[0]).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/cardigan.jpg" });
  });

  test("the photo and words are one Buy button; the star and share sit beside it, not inside it", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.showing} />);
    expect(screen.getAllByRole("button")).toHaveLength(3);
    for (const button of screen.getAllByRole("button")) expect(insideAnotherControl(button)).toBe(false);
  });

  test("each control calls the screen", async () => {
    const onOpen = jest.fn();
    const onToggleFavorite = jest.fn();
    const onShare = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ReplayNowCard01 {...fixtures.showing} onOpen={onOpen} onToggleFavorite={onToggleFavorite} onShare={onShare} />);
    await user.press(buyButton());
    await user.press(screen.getByRole("button", { name: "Add to favorites" }));
    await user.press(screen.getByRole("button", { name: "Share Brushed Knit Cardigan" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  test("a favourite: the filled star, selected, offering to remove it", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.favourite} />);
    const star = screen.getByRole("button", { name: "Remove from favorites" });
    expect(star).toHaveProp("accessibilityState", { selected: true });
    expect(screen.getByTestId("icon:star")).toHaveProp("color", THEME.colors.accent.light);
    await renderTile(<ReplayNowCard01 {...fixtures.showing} />);
    expect(screen.getByRole("button", { name: "Add to favorites" })).toHaveProp("accessibilityState", { selected: false });
    expect(screen.getByTestId("icon:star-outline")).toBeOnTheScreen();
  });

  test("a product with no photo keeps its place and its Buy strip", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.noPhoto} />);
    expect(images()).toHaveLength(0);
    expect(screen.getByText("Buy")).toBeOnTheScreen();
  });

  test("nothing shown at this point, or hidden by the screen: no card", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.nothingShown} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ReplayNowCard01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the Buy strip, the star and share can each be turned off", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.extrasHidden} />);
    expect(screen.queryByText("Buy")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    // The card still says what it does.
    expect(buyButton()).toBeOnTheScreen();
  });

  test("takes its words and star icons from the Live Layer", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.relabelled} />);
    expect(screen.getByText("Shop")).toBeOnTheScreen();
    expect(buyButton("Brushed Knit Cardigan at $58.00: Shop")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Send Brushed Knit Cardigan" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:heart-outline")).toBeOnTheScreen();
    await renderTile(<ReplayNowCard01 {...fixtures.relabelled} favorite />);
    expect(screen.getByRole("button", { name: "Unsave" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:heart")).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so every button keeps a name", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.wordsCleared} />);
    expect(screen.getByText("Buy")).toBeOnTheScreen();
    expect(buyButton()).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to favorites" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Share Brushed Knit Cardigan" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:star-outline")).toBeOnTheScreen();
    await renderTile(<ReplayNowCard01 {...fixtures.wordsCleared} favorite />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:star")).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.restyled} />);
    expect(card()).toHaveStyle({ backgroundColor: "#00000099", borderRadius: 4, marginLeft: 20, marginRight: 12, marginBottom: 8 });
    expect(screen.getByText("Brushed Knit Cardigan")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByText("Buy")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByText("Buy").parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByTestId("icon:star")).toHaveProp("color", "#F599B3");
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.badLiveLayerValues} />);
    expect(card()).toHaveStyle({ borderRadius: 14, marginLeft: 12, marginBottom: 6, backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByTestId("icon:star-outline")).toBeOnTheScreen();
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number, a name cut short", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.badColours} />);
    expect(card()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByText("Brushed Knit Cardigan")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByText("Buy").parent).toHaveStyle({ backgroundColor: "rgba(255,255,255,0.9)" });
    expect(screen.getByText("Buy")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByTestId("icon:star")).toHaveProp("color", THEME.colors.accent.light);
  });

  test("a corner radius out of range is held to the largest", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.radiusOutOfRange} />);
    expect(card()).toHaveStyle({ borderRadius: 24 });
  });
});

// Every product card's photo follows the app's Product Photos unless its own field says otherwise (2026-10-08):
// the tile takes the fit.
describe("ReplayNowCard01's product photos", () => {
  /** How each product photo on screen fills its frame. */
  const photoFits = () =>
    screen.container
      .queryAll((element) => typeof element.type === "string" && typeof element.props.resizeMode === "string" && !!element.props.source?.uri)
      .map((element) => element.props.resizeMode as string);

  test("cover by default; the fit it's given, and anything else as the default", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.showing} />);
    expect(photoFits().length).toBeGreaterThan(0);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
    await renderTile(<ReplayNowCard01 {...fixtures.showing} imageFit="contain" />);
    expect(photoFits()).toContain("contain");
    await renderTile(<ReplayNowCard01 {...fixtures.showing} imageFit={"stretch" as "cover"} />);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
  });
});

// 2026-10-19: a link the host added (a lot that is a web address) can be the lot on screen.
describe("ReplayNowCard01: a link the host added", () => {
  test("Open on the strip, its title and price, share and no star; the card's button opens it", async () => {
    const onOpen = jest.fn();
    const onShare = jest.fn();
    await renderTile(<ReplayNowCard01 {...fixtures.link} onOpen={onOpen} onShare={onShare} />);
    expect(screen.getByText("Open")).toBeOnTheScreen();
    expect(screen.queryByText("Buy")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add to favorites" })).not.toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Open Gold Hoops, $45.00" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    await userEvent.press(screen.getByRole("button", { name: "Share Gold Hoops" }));
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  test("a link the app can't open is words, not a button, with no strip and no share", async () => {
    const onOpen = jest.fn();
    await renderTile(<ReplayNowCard01 {...fixtures.linkThatCantOpen} onOpen={onOpen} />);
    expect(screen.queryByRole("button", { name: /Gold Hoops/ })).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Gold Hoops, $45.00")).toBeOnTheScreen();
    expect(screen.queryByText("Open")).not.toBeOnTheScreen();
    await userEvent.press(screen.getByText("Gold Hoops"));
    expect(onOpen).not.toHaveBeenCalled();
  });

  test("the Live Layer's word for the strip, and its default when cleared", async () => {
    await renderTile(<ReplayNowCard01 {...fixtures.linkRelabelled} />);
    expect(screen.getByText("Shop it")).toBeOnTheScreen();
    await renderTile(<ReplayNowCard01 {...fixtures.link} openLabel="" />);
    expect(screen.getByText("Open")).toBeOnTheScreen();
  });
});
