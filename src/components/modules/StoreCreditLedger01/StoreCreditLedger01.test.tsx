import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { AccessibilityInfo, StyleSheet, type RefreshControlProps } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { drawnByTile, renderTile, spinners, waitForFrame, type HostElement } from "@/test/renderTile";
import { entry, fixtures, onDay, usd } from "./fixtures";
import StoreCreditLedger01 from "./index";

/** What a screen reader says for each line of the default list: words, date, order, signed amount. */
const BONUS = "Welcome bonus, Oct 5, +$5.00";
const SPENT = "Applied to an order, Oct 2, Order #1043, -$3.00";
const LIVE_SHOW = "Live show reward, Sep 28, +$2.50";
const EXPIRED = "Expired, Sep 1, -$1.00";
const ERROR = "Couldn't load your activity";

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

const line = (name: string) => screen.getByLabelText(name);
const scroller = () => allOfType("RCTScrollView")[0];
/** The pull-to-refresh the list's scroller carries (React Native's stand-in draws none of its props); undefined when it can't be pulled. */
const pullToRefresh = () => scroller().props.refreshControl as ReactElement<RefreshControlProps> | undefined;

/** Scrolls the list as a shopper's finger does, to `y` points from the top. */
async function scrollTo(y: number) {
  await fireEvent.scroll(scroller(), {
    nativeEvent: {
      contentOffset: { x: 0, y },
      contentSize: { width: 400, height: 3000 },
      layoutMeasurement: { width: 400, height: 900 },
    },
  });
  await waitForFrame();
}

describe("StoreCreditLedger01", () => {
  afterEach(() => {
    // React Native's own stand-in for AccessibilityInfo is a mock already, so a spy on it keeps its calls.
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  test("groups the lines by month under a heading, newest first, each with its words, date, icon and signed amount", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.lines} />);
    const headings = screen.getAllByRole("header");
    expect(headings.map((heading) => heading.props.children)).toEqual(["October 2026", "September 2026"]);
    expect(headings[0]).toHaveStyle({ color: "#707070", fontSize: 12, fontWeight: "700", textTransform: "uppercase", paddingTop: 4 });
    expect(headings[1]).toHaveStyle({ paddingTop: 20 });
    expect(screen.getAllByLabelText(/, [+-]\$/).map((element) => element.props.accessibilityLabel)).toEqual([BONUS, SPENT, LIVE_SHOW, EXPIRED]);
    expect(screen.getByText("Welcome bonus")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 14, fontWeight: "500" });
    expect(screen.getByText("Oct 5")).toHaveStyle({ color: "#707070", fontSize: 12.25 });
    expect(screen.getByText("Oct 2 · Order #1043")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:gift-outline")).toHaveProp("color", THEME.colors.onBackground.light);
    expect(screen.getByTestId("icon:pricetag-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:videocam-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:time-outline")).toBeOnTheScreen();
  });

  test("money in is '+' in the credit colour, money out '-' in the debit colour: the sign says it as well as the colour", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.lines} />);
    expect(screen.getByText("+$5.00")).toHaveStyle({ color: THEME.colors.primary.light, fontSize: 14, fontWeight: "700" });
    expect(screen.getByText("-$3.00")).toHaveStyle({ color: THEME.colors.onBackground.light, fontWeight: "700" });
  });

  test("every kind has its own words and icon", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.everyKind} />);
    const words = [
      "Welcome bonus", "Live show reward", "Order reward", "Credit from the team", "Adjustment",
      "Applied to an order", "Refunded", "Expired", "Store credit", "Redeemed",
    ];
    for (const label of words) expect(screen.getByText(label)).toBeOnTheScreen();
    const icons = [
      "gift-outline", "videocam-outline", "bag-check-outline", "add-circle-outline", "remove-circle-outline",
      "pricetag-outline", "return-down-back-outline", "time-outline", "arrow-down-outline", "arrow-up-outline",
    ];
    for (const icon of icons) expect(screen.getByTestId(`icon:${icon}`)).toBeOnTheScreen();
    expect(screen.getAllByRole("header")).toHaveLength(1);
  });

  test("the store's own words replace the kind's", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.storeWords} />);
    expect(line("Sorry for the late delivery, Oct 5, +$5.00")).toBeOnTheScreen();
    expect(screen.queryByText("Credit from the team")).not.toBeOnTheScreen();
  });

  test("a kind it doesn't know reads by which way it went, and a missing date or amount is left out", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.partlyEmpty} />);
    expect(line("Store credit, Oct 3, +$4.00")).toBeOnTheScreen();
    expect(line("Redeemed")).toBeOnTheScreen();
    expect(allOfType("Text", line("Redeemed"))).toHaveLength(1);
    expect(screen.getByTestId("icon:arrow-down-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:arrow-up-outline")).toBeOnTheScreen();
  });

  test("a time that can't be read shows no day and starts no month, never \"Invalid Date\"; money that isn't money is left out; an entry that isn't one is skipped", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.unreadable} />);
    expect(line("Welcome bonus, +$5.00")).toBeOnTheScreen();
    expect(allOfType("Text", line("Welcome bonus, +$5.00"))).toHaveLength(2);
    expect(line("Applied to an order, Oct 2")).toBeOnTheScreen();
    // Only the readable line's month gets a heading.
    expect(screen.getAllByRole("header").map((heading) => heading.props.children)).toEqual(["October 2026"]);
    expect(screen.queryByText(/Invalid|NaN|some/)).not.toBeOnTheScreen();
  });

  test("the amount is written the shop's way, grouped as it groups it", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.bigAmount} />);
    expect(screen.getByText("+$1,500.00")).toBeOnTheScreen();
  });

  test("the PM's words replace the defaults, and the order's number goes where {name} is", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.relabelled} />);
    expect(line("Thanks for joining, Oct 5, +$5.00")).toBeOnTheScreen();
    expect(line("Used at checkout, Oct 2, for #1043, -$3.00")).toBeOnTheScreen();
    expect(line("Watched a show, Sep 28, +$2.50")).toBeOnTheScreen();
    expect(line("Ran out, Sep 1, -$1.00")).toBeOnTheScreen();
  });

  test("a PM who empties the words gets the defaults back, so no line loses its name", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.wordsCleared} />);
    for (const label of ["Welcome bonus", "Credit from the team", "Refunded", "Redeemed"]) expect(screen.getByText(label)).toBeOnTheScreen();
    await renderTile(<StoreCreditLedger01 entries={[entry("x", "spent", false, usd("1.00"), onDay(2026, 10, 1), { orderName: "#7" })]} orderLabel="" />);
    expect(screen.getByText("Oct 1 · Order #7")).toBeOnTheScreen();
  });

  test("on the first load, a spinner named for screen readers, and no lines", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.loading} />);
    const spinner = screen.getByRole("progressbar", { name: "Loading your activity" });
    expect(spinner).toHaveProp("color", THEME.colors.primary.light);
    expect(spinner.parent).toHaveStyle({ flex: 1, alignItems: "center", paddingTop: 24 });
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    await renderTile(<StoreCreditLedger01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Checking your credit" })).toBeOnTheScreen();
    await renderTile(<StoreCreditLedger01 loading loadingLabel="" />);
    expect(screen.getByRole("progressbar", { name: "Loading your activity" })).toBeOnTheScreen();
  });

  test("loading again with lines on screen keeps the lines, without a spinner", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.reloadingWithLines} />);
    expect(spinners()).toHaveLength(0);
    expect(line(BONUS)).toBeOnTheScreen();
  });

  test("while the next page loads, a spinner under the last line, named for screen readers", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.loadingMore} />);
    expect(line(EXPIRED)).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Loading more activity" })).toHaveStyle({ paddingVertical: 16 });
    await renderTile(<StoreCreditLedger01 {...fixtures.loadingMore} loadingMoreLabel="Fetching older lines" />);
    expect(screen.getByRole("progressbar", { name: "Fetching older lines" })).toBeOnTheScreen();
  });

  test("asks the screen for the next page once the shopper scrolls near the end, and not before", async () => {
    const onEndReached = jest.fn();
    await renderTile(<StoreCreditLedger01 {...fixtures.many} onEndReached={onEndReached} />);
    expect(onEndReached).not.toHaveBeenCalled();
    await scrollTo(300);
    expect(onEndReached).not.toHaveBeenCalled();
    // 30 lines and their month's heading, 100 points each in the test's layout: 3,100 points.
    await scrollTo(1800);
    expect(onEndReached).toHaveBeenCalledTimes(1);
  });

  test("on an error with no lines, says so (and tells VoiceOver), and offers Retry", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<StoreCreditLedger01 {...fixtures.error} onRetry={onRetry} />);
    const alert = screen.getByRole("alert", { name: ERROR });
    expect(alert).toHaveStyle({ color: "#707070", fontSize: 14 });
    expect(alert).toHaveProp("accessibilityLiveRegion", "polite");
    expect(announce).toHaveBeenCalledWith(ERROR);
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 8 });
    await user.press(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("the PM's error words replace the defaults, and emptied ones fall back", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.errorRelabelled} />);
    expect(screen.getByRole("alert", { name: "Your activity didn't load" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try again" })).toHaveTextContent("Try again");
    await renderTile(<StoreCreditLedger01 error errorText="" retryLabel="" />);
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
  });

  test("Retry's words take the PM's colour; unset, the words that read on the brand colour (§6.2 rule 17)", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.error} {...fixtures.ownTextColors} />);
    expect(screen.getByText("Retry")).toHaveStyle({ color: "#101010" });
    await renderTile(<StoreCreditLedger01 {...fixtures.error} />);
    expect(screen.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("a failed refresh keeps the lines already shown, without an error", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<StoreCreditLedger01 {...fixtures.errorWithLines} />);
    expect(line(BONUS)).toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(announce).not.toHaveBeenCalled();
  });

  test("no activity: says so under a wallet, with a button only when the screen gives it somewhere to go", async () => {
    const onEmptyAction = jest.fn();
    const user = userEvent.setup();
    await renderTile(<StoreCreditLedger01 {...fixtures.empty} />);
    expect(screen.getByRole("header", { name: "No activity yet" })).toHaveStyle({ fontSize: 16, fontWeight: "600", color: THEME.colors.onBackground.light });
    expect(screen.getByText(/Credit you earn from orders and live shows/)).toHaveStyle({ color: "#707070" });
    expect(screen.getByTestId("icon:wallet-outline")).toHaveProp("color", "#707070");
    expect(screen.getByTestId("icon:wallet-outline").parent).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(spinners()).toHaveLength(0);

    await renderTile(<StoreCreditLedger01 {...fixtures.empty} onEmptyAction={onEmptyAction} />);
    const button = screen.getByRole("button", { name: "Start Shopping" });
    expect(button).toHaveStyle({ borderColor: THEME.colors.primary.light, borderWidth: 1 });
    await user.press(button);
    expect(onEmptyAction).toHaveBeenCalledTimes(1);
  });

  test("the PM's words for no activity replace the defaults, and emptied ones fall back", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.emptyRelabelled} onEmptyAction={() => undefined} />);
    expect(screen.getByRole("header", { name: "Nothing here yet" })).toBeOnTheScreen();
    expect(screen.getByText("Earn credit by watching a live show.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Go shopping" })).toBeOnTheScreen();
    await renderTile(<StoreCreditLedger01 entries={[]} emptyTitle="" emptyMessage="" emptyActionLabel="" onEmptyAction={() => undefined} />);
    expect(screen.getByRole("header", { name: "No activity yet" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Start Shopping" })).toBeOnTheScreen();
  });

  test("pulling down asks the screen to refresh, with the spinner in the theme's colour, and keeps the lines", async () => {
    const onRefresh = jest.fn();
    const { rerender } = await renderTile(<StoreCreditLedger01 {...fixtures.lines} onRefresh={onRefresh} />);
    expect(pullToRefresh()?.props).toEqual(expect.objectContaining({ refreshing: false, tintColor: THEME.colors.primary.light }));
    await act(async () => pullToRefresh()?.props.onRefresh?.());
    expect(onRefresh).toHaveBeenCalledTimes(1);
    await rerender(<StoreCreditLedger01 {...fixtures.refreshing} onRefresh={onRefresh} />);
    expect(pullToRefresh()?.props.refreshing).toBe(true);
    expect(line(BONUS)).toBeOnTheScreen();
  });

  test("can't be pulled to refresh without onRefresh", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.lines} />);
    expect(pullToRefresh()).toBeUndefined();
  });

  test("renders nothing when hidden, even when failed", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<StoreCreditLedger01 {...fixtures.hiddenWithError} />);
    expect(drawnByTile()).toHaveLength(0);
    expect(announce).not.toHaveBeenCalled();
  });

  test("leaves the screen's bottom inset and 24 more under the last line", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.lines} />);
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 24 }));
    await renderTile(<StoreCreditLedger01 {...fixtures.withBottomInset} />);
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 58 }));
  });

  test("a hairline in the theme's border colour runs under every line", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.lines} />);
    for (const name of [BONUS, SPENT, LIVE_SHOW, EXPIRED]) {
      expect(line(name)).toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E2E2E2", paddingTop: 14, paddingLeft: 16 });
    }
  });

  test("the PM can turn off the icons, the month headings and the dividers", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.pmSwitchesOff} />);
    expect(screen.queryByTestId("icon:gift-outline")).not.toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(line(BONUS)).toHaveStyle({ borderBottomWidth: 0 });
  });

  test("the PM can pick colours, sizes and spacing", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.pmLook} onRefresh={() => undefined} />);
    expect(screen.getByText("Welcome bonus")).toHaveStyle({ color: "#111111", fontSize: 16 });
    expect(screen.getByText("Oct 5")).toHaveStyle({ color: "#222222" });
    expect(screen.getByText("+$5.00")).toHaveStyle({ color: "#008800", fontSize: 18 });
    expect(screen.getByText("-$3.00")).toHaveStyle({ color: "#880000", fontSize: 18 });
    expect(screen.getByTestId("icon:gift-outline")).toHaveProp("color", "#333333");
    expect(screen.getByTestId("icon:gift-outline").parent).toHaveStyle({ backgroundColor: "#444444" });
    expect(screen.getAllByRole("header")[0]).toHaveStyle({ color: "#555555", fontSize: 13 });
    expect(line(BONUS)).toHaveStyle({ borderBottomColor: "#666666", paddingTop: 10, paddingBottom: 10, paddingLeft: 24, paddingRight: 24 });
    expect(pullToRefresh()?.props.tintColor).toBe("#777777");
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.themeColours} onRefresh={() => undefined} />);
    expect(screen.getByText("Welcome bonus")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(screen.getByText("Oct 5")).toHaveStyle({ color: THEME.colors.accent.light });
    expect(screen.getByText("+$5.00")).toHaveStyle({ color: THEME.colors.accent.light });
    expect(screen.getByText("-$3.00")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(screen.getByTestId("icon:gift-outline")).toHaveProp("color", THEME.colors.onPrimary.light);
    expect(screen.getByTestId("icon:gift-outline").parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getAllByRole("header")[0]).toHaveStyle({ color: THEME.colors.accent.light });
    expect(line(BONUS)).toHaveStyle({ borderBottomColor: THEME.colors.onBackground.light });
    expect(pullToRefresh()?.props.tintColor).toBe(THEME.colors.accent.light);
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.badColours} onRefresh={() => undefined} />);
    expect(screen.getByText("Welcome bonus")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("Oct 5")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("+$5.00")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(screen.getByText("-$3.00")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByTestId("icon:gift-outline")).toHaveProp("color", THEME.colors.onBackground.light);
    expect(screen.getByTestId("icon:gift-outline").parent).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getAllByRole("header")[0]).toHaveStyle({ color: "#707070" });
    expect(line(BONUS)).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(pullToRefresh()?.props.tintColor).toBe(THEME.colors.primary.light);
    await renderTile(<StoreCreditLedger01 {...fixtures.error} accentColor="brand" retryTextColor="white-ish" />);
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("a bad publish still draws every line, with its own words and spacing for what it got wrong", async () => {
    await renderTile(<StoreCreditLedger01 {...fixtures.badLiveLayerValues} />);
    expect(line(BONUS)).toHaveStyle({ paddingTop: 14, paddingLeft: 16, marginBottom: 6 });
    expect(screen.getByTestId("icon:gift-outline")).toBeOnTheScreen();
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 24 }));
  });

  test("every Text follows the Accessibility screen's font-size switch: off by default, on when it's on", async () => {
    for (const on of [false, true]) {
      saveFontScaling(on);
      try {
        for (const props of [fixtures.lines, fixtures.error, { ...fixtures.empty, onEmptyAction: () => undefined }]) {
          await renderTile(<StoreCreditLedger01 {...props} />);
          const texts = allOfType("Text");
          expect(texts.length).toBeGreaterThan(0);
          for (const drawn of texts) expect(drawn).toHaveProp("allowFontScaling", on);
        }
      } finally {
        saveFontScaling(false);
      }
    }
  });
});
