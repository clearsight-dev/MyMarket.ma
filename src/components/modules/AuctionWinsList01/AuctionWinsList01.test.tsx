import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent, within } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { AccessibilityInfo, type RefreshControlProps } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { drawnByTile, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures, wins } from "./fixtures";
import AuctionWinsList01 from "./index";

const { colors } = THEME;

/** What a screen reader says for each row: the row read as one element. */
const SANTA = "Vintage Santa Figurine, Large, Your Bid: $25.00";
const CANDLE = "Cinnamon Candle, Your Bid: $12.00";
const EARRINGS = "Pearl Drop Earrings, Gold, Won in a giveaway, FREE";
const MUG = "Holiday Mug, Won in a giveaway, FREE";

/** Every host element of a type under `root` (the whole screen by default). */
function allOfType(type: string, root: HostElement = screen.container): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === type) found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(root);
  return found;
}

const row = (name: string) => screen.getByRole("button", { name });
const photoOf = (name: string) => allOfType("Image", row(name))[0];
const scroller = () => allOfType("RCTScrollView")[0];
/** The pull-to-refresh the list's scroller carries; undefined when it can't be pulled. */
const pullToRefresh = () => scroller().props.refreshControl as ReactElement<RefreshControlProps> | undefined;

describe("AuctionWinsList01", () => {
  afterEach(() => {
    // React Native's own stand-in for AccessibilityInfo is a mock already, so a spy on it keeps its calls.
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  test("production's banner: the heading and the line under it, centred", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.won} />);
    const heading = screen.getByRole("header", { name: "🏆 ITEMS YOU WON 🏆" });
    expect(heading).toHaveStyle({ fontSize: 15.75, fontWeight: "700", color: colors.onBackground.light, textAlign: "center" });
    expect(screen.getByText("Claim it before they're gone")).toHaveStyle({ fontSize: 14, fontWeight: "500", color: "#707070", marginTop: 8 });
    expect(heading.parent).toHaveStyle({ alignItems: "center", paddingTop: 24, paddingBottom: 16 });
    // Above the first item.
    const texts = allOfType("Text");
    expect(texts.indexOf(heading)).toBeLessThan(texts.indexOf(screen.getByText("Vintage Santa Figurine")));
  });

  test("each item as a cart row: photo, title, variant and the winning bid, with a divider", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.won} />);
    expect(row(SANTA)).toHaveStyle({ flexDirection: "row", gap: 12, paddingTop: 16, paddingLeft: 16, borderBottomWidth: 1, borderBottomColor: "#E2E2E2" });
    expect(photoOf(SANTA)).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/0688/products/santa.jpg?width=288" });
    expect(photoOf(SANTA).parent).toHaveStyle({ width: 96, height: 96, borderRadius: 8, backgroundColor: "#F1F1F1" });
    const title = screen.getByText("Vintage Santa Figurine");
    expect(title).toHaveStyle({ fontSize: 12.25, lineHeight: 17.5, fontWeight: "600", color: colors.onBackground.light });
    expect(title).toHaveProp("numberOfLines", 2);
    expect(screen.getByText("Large")).toHaveStyle({ fontSize: 10.5, color: "#707070" });
    expect(screen.getByText("Your Bid: $25.00")).toHaveStyle({ fontSize: 12.25, fontWeight: "700", color: colors.onBackground.light });
    expect(row(SANTA)).toHaveTextContent("Vintage Santa FigurineLargeYour Bid: $25.00");
  });

  test("leaves out Shopify's Default Title, and draws the grey square for an item with no photo", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.won} />);
    expect(row(CANDLE)).toHaveTextContent("Cinnamon CandleYour Bid: $12.00");
    expect(photoOf(CANDLE)).toBeUndefined();
    expect(photoOf(EARRINGS)).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/0688/products/pearl-drop_660x.jpg" });
  });

  test("a giveaway is the cart's prize card: soft fill, rose border, Price: with its struck usual price and FREE, the gift", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.won} />);
    expect(row(EARRINGS)).toHaveStyle({ backgroundColor: "#F7F3F1", borderColor: "#D9BBAF", borderWidth: 1, borderRadius: 8 });
    expect(row(SANTA)).not.toHaveStyle({ backgroundColor: "#F7F3F1" });
    expect(row(EARRINGS)).toHaveTextContent("Pearl Drop EarringsGoldPrice:$32.99FREE");
    expect(within(row(EARRINGS)).getByText("Pearl Drop Earrings")).toHaveStyle({ fontWeight: "700" });
    expect(within(row(EARRINGS)).getByText("Price:")).toHaveStyle({ fontSize: 12.25, fontWeight: "700" });
    expect(within(row(EARRINGS)).getByText("$32.99")).toHaveStyle({ textDecorationLine: "line-through", color: "#B6B3B2" });
    expect(within(row(EARRINGS)).getByText("FREE")).toHaveStyle({ fontSize: 12.25, fontWeight: "700" });
    const gift = within(row(EARRINGS)).getByTestId("icon:gift-outline");
    expect(gift).toHaveProp("size", 28);
    expect(gift).toHaveProp("color", "#E0BEB0");
    expect(screen.queryByText("Your Bid: $0.00")).not.toBeOnTheScreen();
    expect(within(row(SANTA)).queryByTestId("icon:gift-outline")).not.toBeOnTheScreen();
  });

  test("a giveaway whose usual price isn't known reads Price: FREE", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.won} />);
    expect(row(MUG)).toHaveTextContent("Holiday MugPrice:FREE");
  });

  test("a tap on an item asks the screen to open it, with the SDK's row as it was given", async () => {
    const onPressRow = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AuctionWinsList01 {...fixtures.won} onPressRow={onPressRow} />);
    await user.press(row(SANTA));
    await user.press(row(EARRINGS));
    expect(onPressRow).toHaveBeenNthCalledWith(1, wins.santa);
    expect(onPressRow).toHaveBeenNthCalledWith(2, wins.earrings);
  });

  test("writes each bid and usual price in the win's own currency, and in dollars when the product names none", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.otherCurrencies} />);
    expect(row("Silk Scarf, Rose, Your Bid: €1,500.00")).toHaveTextContent("Silk ScarfRoseYour Bid: €1,500.00");
    expect(row("Wool Beret, Won in a giveaway, FREE")).toHaveTextContent("Wool BeretPrice:£1,234.50FREE");
    expect(row("Linen Tote, Your Bid: $8.50")).toBeOnTheScreen();
  });

  test("a bad feed still draws: a win with no id or product is skipped, and a bid or usual price that isn't a number is left out", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.badRows} />);
    expect(screen.getAllByRole("button").map((drawn) => drawn.props.accessibilityLabel)).toEqual([
      "Vintage Santa Figurine, Large",
      EARRINGS,
      CANDLE,
    ]);
    expect(row("Vintage Santa Figurine, Large")).toHaveTextContent("Vintage Santa FigurineLarge");
    expect(row(EARRINGS)).toHaveTextContent("Pearl Drop EarringsGoldPrice:FREE");
    expect(screen.queryByText(/NaN|Your Bid: $/)).not.toBeOnTheScreen();
  });

  test("on the first load, a named spinner in the middle, and no banner or rows", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.loading} />);
    const spinner = screen.getByRole("progressbar", { name: "Loading the items you won" });
    expect(spinner).toHaveProp("color", colors.primary.light);
    expect(spinner.parent).toHaveStyle({ flex: 1, alignItems: "center", justifyContent: "center" });
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("the PM's words replace what the spinner says, and an emptied one falls back", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Finding your wins" })).toBeOnTheScreen();
    await renderTile(<AuctionWinsList01 {...fixtures.loadingLabelCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading the items you won" })).toBeOnTheScreen();
  });

  test("loading again with items on screen keeps them, without a spinner", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.reloadingWithItems} />);
    expect(spinners()).toHaveLength(0);
    expect(row(SANTA)).toBeOnTheScreen();
  });

  test("on an error, says so (and tells VoiceOver), and offers Retry", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AuctionWinsList01 {...fixtures.error} onRetry={onRetry} />);
    const error = screen.getByRole("alert", { name: "Couldn't load the items you won" });
    expect(error).toHaveProp("accessibilityLiveRegion", "polite");
    expect(announce).toHaveBeenCalledWith("Couldn't load the items you won");
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toHaveStyle({ backgroundColor: colors.primary.light });
    await user.press(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("the PM's error words replace the defaults, and emptied ones fall back", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.errorRelabelled} />);
    expect(screen.getByRole("alert", { name: "No wins to show right now" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try Again" })).toHaveTextContent("Try Again");
    await renderTile(<AuctionWinsList01 {...fixtures.errorWordsCleared} />);
    expect(screen.getByRole("alert", { name: "Couldn't load the items you won" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toHaveTextContent("Retry");
  });

  test("Retry's words take the PM's colour; unset, the words that read on the brand colour (§6.2 rule 17)", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.error} {...fixtures.ownTextColors} />);
    expect(screen.getByText("Retry")).toHaveStyle({ color: "#101010" });
    await renderTile(<AuctionWinsList01 {...fixtures.error} />);
    expect(screen.getByText("Retry")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("a failed refresh keeps the items already shown, without an error", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<AuctionWinsList01 {...fixtures.errorWithItems} />);
    expect(row(SANTA)).toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(announce).not.toHaveBeenCalled();
  });

  test("pulling down asks the screen to refresh, with the spinner in the theme's colour", async () => {
    const onRefresh = jest.fn();
    const { rerender } = await renderTile(<AuctionWinsList01 {...fixtures.won} onRefresh={onRefresh} />);
    expect(pullToRefresh()?.props).toEqual(expect.objectContaining({ refreshing: false, tintColor: colors.primary.light }));
    await act(async () => pullToRefresh()?.props.onRefresh?.());
    expect(onRefresh).toHaveBeenCalledTimes(1);
    await rerender(<AuctionWinsList01 {...fixtures.refreshing} onRefresh={onRefresh} />);
    expect(pullToRefresh()?.props.refreshing).toBe(true);
    expect(row(SANTA)).toBeOnTheScreen();
  });

  test("can't be pulled to refresh without onRefresh", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.won} />);
    expect(pullToRefresh()).toBeUndefined();
  });

  test("renders nothing when hidden, even while loading", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<AuctionWinsList01 {...fixtures.hiddenWhileLoading} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("with nothing won and nothing wrong, draws no banner, rows, spinner or error (the screen shows its empty state)", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.empty} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(spinners()).toHaveLength(0);
  });

  test("leaves the screen's bottom inset and 16 more under the last row", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.won} />);
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 16 }));
    await renderTile(<AuctionWinsList01 {...fixtures.withBottomInset} />);
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 50 }));
  });

  test("the PM can hide the banner", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.bannerHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByText("Claim it before they're gone")).not.toBeOnTheScreen();
    expect(row(SANTA)).toBeOnTheScreen();
  });

  test("the PM's words replace every word, on screen and to screen readers", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.relabelled} />);
    expect(screen.getByRole("header", { name: "Your Wins" })).toBeOnTheScreen();
    expect(screen.getByText("Pay before Friday")).toBeOnTheScreen();
    expect(row("Vintage Santa Figurine, Large, Won at $25.00")).toHaveTextContent("Vintage Santa FigurineLargeWon at $25.00");
    expect(row("Pearl Drop Earrings, Gold, Giveaway prize, On us")).toHaveTextContent("Pearl Drop EarringsGoldWorth$32.99On us");
  });

  test("a PM who empties the words gets the defaults back: no blank banner, bid or price", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.wordsCleared} />);
    expect(screen.getByRole("header", { name: "🏆 ITEMS YOU WON 🏆" })).toBeOnTheScreen();
    expect(screen.getByText("Claim it before they're gone")).toBeOnTheScreen();
    for (const name of [SANTA, CANDLE, EARRINGS, MUG]) expect(row(name)).toBeOnTheScreen();
    expect(row(EARRINGS)).toHaveTextContent("Pearl Drop EarringsGoldPrice:$32.99FREE");
  });

  test("the PM can colour, size and space every part", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.pmLook} onRefresh={() => undefined} />);
    expect(screen.getByRole("header")).toHaveStyle({ color: "#111111", fontSize: 18 });
    expect(screen.getByText("Claim it before they're gone")).toHaveStyle({ color: "#222222" });
    expect(screen.getByText("Vintage Santa Figurine")).toHaveStyle({ color: "#333333", fontSize: 14 });
    expect(screen.getByText("Large")).toHaveStyle({ color: "#444444" });
    expect(screen.getByText("Your Bid: $25.00")).toHaveStyle({ color: "#555555", fontSize: 14 });
    expect(row(EARRINGS)).toHaveStyle({ backgroundColor: "#666666" });
    expect(within(row(EARRINGS)).getByTestId("icon:gift-outline")).toHaveProp("color", "#777777");
    expect(within(row(EARRINGS)).getByText("$32.99")).toHaveStyle({ color: "#999999" });
    expect(photoOf(SANTA).parent).toHaveStyle({ width: 72, height: 72, borderRadius: 36 });
    expect(pullToRefresh()?.props.tintColor).toBe("#888888");
    expect(row(SANTA)).toHaveStyle({ borderBottomWidth: 0, paddingTop: 8, paddingBottom: 8, paddingLeft: 16, marginLeft: 4 });
    await renderTile(<AuctionWinsList01 {...fixtures.pmDividerColor} />);
    expect(row(SANTA)).toHaveStyle({ borderBottomColor: "#999999" });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.themeColours} onRefresh={() => undefined} />);
    expect(screen.getByRole("header")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("Claim it before they're gone")).toHaveStyle({ color: colors.accent.light });
    expect(screen.getByText("Vintage Santa Figurine")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("Large")).toHaveStyle({ color: colors.accent.light });
    expect(screen.getByText("Your Bid: $25.00")).toHaveStyle({ color: colors.accent.light });
    expect(row(SANTA)).toHaveStyle({ borderBottomColor: colors.onBackground.light });
    expect(row(EARRINGS)).toHaveStyle({ backgroundColor: colors.background.light, borderColor: colors.primary.light });
    expect(within(row(EARRINGS)).getByTestId("icon:gift-outline")).toHaveProp("color", colors.accent.light);
    expect(within(row(EARRINGS)).getByText("$32.99")).toHaveStyle({ color: colors.onBackground.light });
    expect(pullToRefresh()?.props.tintColor).toBe(colors.accent.light);
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.badColours} onRefresh={() => undefined} />);
    expect(screen.getByRole("header")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Claim it before they're gone")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("Vintage Santa Figurine")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Large")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("Your Bid: $25.00")).toHaveStyle({ color: colors.onBackground.light });
    expect(row(SANTA)).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(row(EARRINGS)).toHaveStyle({ backgroundColor: "#F7F3F1", borderColor: "#D9BBAF" });
    expect(within(row(EARRINGS)).getByTestId("icon:gift-outline")).toHaveProp("color", "#E0BEB0");
    expect(within(row(EARRINGS)).getByText("$32.99")).toHaveStyle({ color: "#B6B3B2" });
    expect(pullToRefresh()?.props.tintColor).toBe(colors.primary.light);
    await renderTile(<AuctionWinsList01 {...fixtures.error} accentColor="brand" retryTextColor="white-ish" />);
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Retry")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("a bad publish still draws every item, with its own sizes and spacing for what it got wrong", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.badLiveLayerValues} />);
    expect(photoOf(SANTA).parent).toHaveStyle({ width: 96, height: 96, borderRadius: 0 });
    expect(row(SANTA)).toHaveStyle({ paddingTop: 16, paddingLeft: 16, marginBottom: 6 });
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 16 }));
    expect(screen.getByRole("header", { name: "🏆 ITEMS YOU WON 🏆" })).toBeOnTheScreen();
    for (const name of [SANTA, CANDLE, EARRINGS, MUG]) expect(row(name)).toBeOnTheScreen();
  });

  test("every Text follows the Accessibility screen's font-size switch: off by default, on when it's on", async () => {
    await renderTile(<AuctionWinsList01 {...fixtures.won} />);
    expect(allOfType("Text").length).toBeGreaterThan(10);
    for (const drawn of allOfType("Text")) expect(drawn).toHaveProp("allowFontScaling", false);
    saveFontScaling(true);
    try {
      await renderTile(<AuctionWinsList01 {...fixtures.won} />);
      for (const drawn of allOfType("Text")) expect(drawn).toHaveProp("allowFontScaling", true);
    } finally {
      saveFontScaling(false);
    }
  });
});
