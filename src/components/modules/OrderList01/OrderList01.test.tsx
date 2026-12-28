import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { AccessibilityInfo, StyleSheet, type RefreshControlProps } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, spinners, waitForFrame, type HostElement } from "@/test/renderTile";
import { fixtures, onDay, order, usd } from "./fixtures";
import OrderList01, { type ListedOrder } from "./index";

/** What a screen reader says for each row of the default list: name, date, status and total. */
const FULFILLED = "#1004, Sep 28, 2026, Fulfilled, $79.90";
const PARTLY_SENT = "#1003, Sep 12, 2026, Partially fulfilled, $142.00";
const CONFIRMED = "#1002, Aug 30, 2026, Confirmed, $58.00";
const CANCELLED = "#1001, Jul 27, 2026, Cancelled, $24.50";
const ERROR = "Couldn't load your orders";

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
/** A row's own style, every layer flattened into one. */
const styleOf = (element: HostElement) => StyleSheet.flatten(element.props.style);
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

describe("OrderList01", () => {
  afterEach(() => {
    // React Native's own stand-in for AccessibilityInfo is a mock already, so a spy on it keeps its calls.
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  test("shows each order's number, date, status, total and arrow, in production's sizes and the order given", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.orders} />);
    expect(screen.getByText("#1004")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 14, fontWeight: "600" });
    expect(screen.getByText("Sep 28, 2026")).toHaveStyle({ color: "#707070", fontSize: 12.25 });
    expect(screen.getByText("Fulfilled")).toHaveStyle({ color: "#707070", fontSize: 10.5 });
    expect(screen.getByText("$79.90")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 14, fontWeight: "600" });
    for (const status of ["Partially fulfilled", "Confirmed", "Cancelled"]) expect(screen.getByText(status)).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(4);
    expect(screen.getAllByTestId("icon:chevron-forward")[0]).toHaveProp("color", THEME.colors.onBackground.light);
    expect(row(FULFILLED)).toHaveStyle({ paddingTop: 18, paddingBottom: 18, paddingLeft: 16, paddingRight: 16 });
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((button) => button.props.accessibilityLabel)).toEqual([FULFILLED, PARTLY_SENT, CONFIRMED, CANCELLED]);
  });

  test("each row is one button to a screen reader, and a tap tells the screen which order", async () => {
    const onPressOrder = jest.fn();
    const user = userEvent.setup();
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.orders} onPressOrder={onPressOrder} />);
    await user.press(row(PARTLY_SENT));
    await user.press(screen.getByText("#1001"));
    expect(onPressOrder).toHaveBeenNthCalledWith(1, "gid://shopify/Order/5100");
    expect(onPressOrder).toHaveBeenNthCalledWith(2, "gid://shopify/Order/5098");
  });

  test("a line in the theme's border colour runs under every row, the last one too, as in production", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.orders} />);
    for (const name of [FULFILLED, PARTLY_SENT, CONFIRMED, CANCELLED]) {
      expect(row(name)).toHaveStyle({ borderBottomWidth: 1, borderBottomColor: "#E2E2E2" });
    }
  });

  test("the PM's status words replace production's, in the rows and to screen readers", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.statusesRelabelled} />);
    for (const status of ["Order placed", "Partly shipped", "Shipped", "Called off"]) expect(screen.getByText(status)).toBeOnTheScreen();
    expect(screen.queryByText("Fulfilled")).not.toBeOnTheScreen();
    expect(row("#1001, Jul 27, 2026, Called off, $24.50")).toBeOnTheScreen();
  });

  test("a PM who empties the words gets the defaults back, so no row loses its status", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.wordsCleared} />);
    for (const name of [FULFILLED, PARTLY_SENT, CONFIRMED, CANCELLED]) expect(row(name)).toBeOnTheScreen();
  });

  test("leaves out a date, a total or a status it doesn't have, rather than a blank line", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.partlyEmpty} />);
    expect(row("#1010, Confirmed, $12.00")).toBeOnTheScreen();
    expect(row("#1011, Oct 1, 2026, Fulfilled")).toBeOnTheScreen();
    expect(row("#1012, Oct 2, 2026, $9.00")).toBeOnTheScreen();
    expect(allOfType("Text", row("#1010, Confirmed, $12.00"))).toHaveLength(3);
    expect(allOfType("Text", row("#1011, Oct 1, 2026, Fulfilled"))).toHaveLength(3);
    expect(allOfType("Text", row("#1012, Oct 2, 2026, $9.00"))).toHaveLength(3);
  });

  test("a date that can't be read shows nothing, never \"Invalid Date\"; money that isn't money is left out; an entry that isn't an order is skipped", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.unreadable} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((button) => button.props.accessibilityLabel)).toEqual(["#1013, Fulfilled, $9.00", "#1014, Oct 3, 2026, Fulfilled"]);
    expect(screen.queryByText(/Invalid|NaN|free/)).not.toBeOnTheScreen();
  });

  test("the total is written the shop's way, grouped as it groups it", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.bigTotal} />);
    expect(row("#1015, Oct 4, 2026, Fulfilled, $1,500.00")).toBeOnTheScreen();
  });

  test("on the first load, a spinner in the middle, named for screen readers, and no rows", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.loading} />);
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    const spinner = screen.getByRole("progressbar", { name: "Loading your orders" });
    expect(spinner).toHaveProp("color", THEME.colors.primary.light);
    expect(spinner.parent).toHaveStyle({ flex: 1, alignItems: "center", justifyContent: "center" });
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("the PM's words replace what the first-load spinner says, and an emptied one falls back", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Fetching your orders" })).toBeOnTheScreen();
    await renderTile(<OrderList01 rowStyle="rows" loading loadingLabel="" />);
    expect(screen.getByRole("progressbar", { name: "Loading your orders" })).toBeOnTheScreen();
  });

  test("loading again with rows on screen keeps the rows, without a spinner", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.reloadingWithRows} />);
    expect(spinners()).toHaveLength(0);
    expect(row(FULFILLED)).toBeOnTheScreen();
  });

  test("while the next page loads, a spinner under the last row, named for screen readers", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.loadingMore} />);
    expect(row(CANCELLED)).toBeOnTheScreen();
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(screen.getByRole("progressbar", { name: "Loading more orders" })).toHaveStyle({ paddingVertical: 16 });
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.loadingMoreRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Fetching older orders" })).toBeOnTheScreen();
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.wordsCleared} loadingMore />);
    expect(screen.getByRole("progressbar", { name: "Loading more orders" })).toBeOnTheScreen();
  });

  test("asks the screen for the next page once the shopper scrolls near the end, and not before", async () => {
    const onEndReached = jest.fn();
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.many} onEndReached={onEndReached} />);
    expect(onEndReached).not.toHaveBeenCalled();
    await scrollTo(300);
    expect(onEndReached).not.toHaveBeenCalled();
    await scrollTo(1700);
    expect(onEndReached).toHaveBeenCalledTimes(1);
  });

  test("on an error with no rows, says so in the middle (and tells VoiceOver), and offers Retry", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.error} onRetry={onRetry} />);
    const alert = screen.getByRole("alert", { name: ERROR });
    expect(alert).toHaveStyle({ color: "#707070", fontSize: 14 });
    expect(alert.parent).toHaveStyle({ flex: 1, alignItems: "center", justifyContent: "center" });
    expect(announce).toHaveBeenCalledWith(ERROR);
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 8 });
    await user.press(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("the PM's error words replace the defaults, and emptied ones fall back", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.errorRelabelled} />);
    expect(screen.getByRole("alert", { name: "Your orders didn't load" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try Again" })).toHaveTextContent("Try Again");
    await renderTile(<OrderList01 rowStyle="rows" error errorLabel="" retryLabel="" />);
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toHaveTextContent("Retry");
  });

  test("Retry's words take the PM's colour; unset, the words that read on the brand colour (§6.2 rule 17)", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.error} {...fixtures.ownTextColors} />);
    expect(screen.getByText("Retry")).toHaveStyle({ color: "#101010" });
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.error} />);
    expect(screen.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("a failed refresh keeps the rows already shown, without an error", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.errorWithRows} />);
    expect(row(FULFILLED)).toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeOnTheScreen();
    expect(announce).not.toHaveBeenCalled();
  });

  test("pulling down asks the screen to refresh, with the spinner in the theme's colour, and keeps the rows", async () => {
    const onRefresh = jest.fn();
    const { rerender } = await renderTile(<OrderList01 rowStyle="rows" {...fixtures.orders} onRefresh={onRefresh} />);
    expect(pullToRefresh()?.props).toEqual(expect.objectContaining({ refreshing: false, tintColor: THEME.colors.primary.light }));
    await act(async () => pullToRefresh()?.props.onRefresh?.());
    expect(onRefresh).toHaveBeenCalledTimes(1);

    await rerender(<OrderList01 rowStyle="rows" {...fixtures.refreshing} onRefresh={onRefresh} />);
    expect(pullToRefresh()?.props.refreshing).toBe(true);
    expect(row(FULFILLED)).toBeOnTheScreen();
  });

  test("can't be pulled to refresh without onRefresh", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.orders} />);
    expect(pullToRefresh()).toBeUndefined();
  });

  test("renders nothing when hidden, even while loading or failed", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.hiddenWhileLoading} />);
    expect(drawnByTile()).toHaveLength(0);
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.hiddenWithError} />);
    expect(drawnByTile()).toHaveLength(0);
    expect(announce).not.toHaveBeenCalled();
  });

  test("with no orders and nothing wrong, draws no rows, spinner or error (the screen shows its empty state)", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.empty} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(spinners()).toHaveLength(0);
  });

  test("leaves the screen's bottom inset and 24 more under the last row", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.orders} />);
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 24 }));
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.withBottomInset} />);
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 58 }));
  });

  test("the PM can hide the dividers and arrows, and pick colours and sizes", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.pmLook} onRefresh={() => undefined} />);
    for (const name of [FULFILLED, PARTLY_SENT, CONFIRMED, CANCELLED]) expect(row(name)).toHaveStyle({ borderBottomWidth: 0 });
    expect(screen.queryByTestId("icon:chevron-forward")).not.toBeOnTheScreen();
    expect(screen.getByText("#1004")).toHaveStyle({ color: "#111111", fontSize: 16 });
    expect(screen.getByText("Sep 28, 2026")).toHaveStyle({ color: "#222222" });
    expect(screen.getByText("Fulfilled")).toHaveStyle({ color: "#222222" });
    expect(screen.getByText("$79.90")).toHaveStyle({ color: "#333333", fontSize: 18 });
    expect(pullToRefresh()?.props.tintColor).toBe("#444444");
  });

  test("the PM can colour the dividers and arrows and space the rows", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.pmDividerAndSpacing} />);
    expect(row(FULFILLED)).toHaveStyle({ borderBottomColor: "#555555", paddingTop: 10, paddingBottom: 10, paddingLeft: 24, paddingRight: 24 });
    expect(screen.getAllByTestId("icon:chevron-forward")[0]).toHaveProp("color", "#666666");
  });

  test("cards: a bordered card per order; the status upper-cased in a pill at the top left, the chevron at the top right; the name and date left, the total right", async () => {
    const onPressOrder = jest.fn();
    const user = userEvent.setup();
    await renderTile(<OrderList01 {...fixtures.cards} onPressOrder={onPressOrder} />);
    const card = row("Order ID: #1004, Sep 28, 2026, Fulfilled, Total: $79.90");
    expect(card).toHaveStyle({
      borderWidth: 1,
      borderColor: "#E2E2E2",
      borderRadius: 12,
      backgroundColor: "#FFFFFF",
      paddingTop: 12,
      paddingLeft: 12,
      marginTop: 8,
      marginBottom: 8,
      marginLeft: 16,
      marginRight: 16,
    });
    expect(styleOf(card).borderBottomWidth).toBeUndefined();
    expect(allOfType("Text", card)).toHaveLength(4);

    const status = screen.getByText("Fulfilled");
    expect(status).toHaveStyle({ textTransform: "uppercase", color: THEME.colors.onBackground.light, fontSize: 12 });
    expect(status.parent).toHaveStyle({ backgroundColor: "#F1F1F1", borderRadius: 4 });
    const top = status.parent?.parent;
    expect(top).toHaveStyle({ flexDirection: "row" });
    const chevron = allOfType("View", card).find((view) => view.props.testID === "icon:chevron-forward");
    expect(chevron).toBeDefined();
    expect(top?.children.at(-1)).toBe(chevron);

    const name = screen.getByText("Order ID: #1004");
    expect(name.parent).toBe(screen.getByText("Sep 28, 2026").parent);
    expect(name.parent?.parent).toHaveStyle({ flexDirection: "row" });
    expect(name.parent?.parent?.children.at(-1)).toBe(screen.getByText("Total: $79.90"));

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(4);
    await user.press(row("Order ID: #1001, Jul 27, 2026, Cancelled, Total: $24.50"));
    expect(onPressOrder).toHaveBeenCalledWith("gid://shopify/Order/5098");
  });

  test("cards take the PM's colours, border, corners and spacing", async () => {
    await renderTile(<OrderList01 {...fixtures.cardsInPmLook} />);
    expect(row(FULFILLED)).toHaveStyle({
      backgroundColor: "#FAFAFA",
      borderColor: "#CDCDCD",
      borderRadius: 6,
      marginTop: 15,
      marginLeft: 15,
      paddingTop: 6,
      paddingRight: 6,
    });
    expect(screen.getByText("Fulfilled")).toHaveStyle({ color: "#111111" });
    expect(screen.getByText("Fulfilled").parent).toHaveStyle({ backgroundColor: "#F3F3F3" });
    expect(screen.getByText("Sep 28, 2026")).toHaveStyle({ color: "#7B2D26" });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.themeColours} onRefresh={() => undefined} />);
    expect(screen.getByText("#1004")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(screen.getByText("Sep 28, 2026")).toHaveStyle({ color: THEME.colors.accent.light });
    expect(screen.getByText("$79.90")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(screen.getAllByTestId("icon:chevron-forward")[0]).toHaveProp("color", THEME.colors.accent.light);
    expect(row(FULFILLED)).toHaveStyle({ borderBottomColor: THEME.colors.onBackground.light });
    expect(pullToRefresh()?.props.tintColor).toBe(THEME.colors.accent.light);
    await renderTile(<OrderList01 {...fixtures.cardsInThemeColours} />);
    expect(row(FULFILLED)).toHaveStyle({ backgroundColor: THEME.colors.background.light, borderColor: THEME.colors.primary.light });
    expect(screen.getByText("Fulfilled")).toHaveStyle({ color: THEME.colors.onAccent.light });
    expect(screen.getByText("Fulfilled").parent).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.badColours} onRefresh={() => undefined} />);
    expect(screen.getByText("#1004")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("Sep 28, 2026")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("$79.90")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getAllByTestId("icon:chevron-forward")[0]).toHaveProp("color", THEME.colors.onBackground.light);
    expect(row(FULFILLED)).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(pullToRefresh()?.props.tintColor).toBe(THEME.colors.primary.light);
    await renderTile(<OrderList01 {...fixtures.cardsInBadColours} />);
    expect(row(FULFILLED)).toHaveStyle({ backgroundColor: "#FFFFFF", borderColor: "#E2E2E2" });
    expect(screen.getByText("Fulfilled")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("Fulfilled").parent).toHaveStyle({ backgroundColor: "#F1F1F1" });
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.error} accentColor="#GGGGGG" retryTextColor="" />);
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("a card without a status the tile knows has the chevron alone at the top; without the chevron too, no top line", async () => {
    await renderTile(<OrderList01 {...fixtures.cardsUnknownStatus} />);
    const chevron = screen.getByTestId("icon:chevron-forward");
    expect(chevron.parent?.children).toHaveLength(1);
    expect(chevron.parent?.parent).toBe(row("#1012, Oct 2, 2026, $9.00"));

    await renderTile(<OrderList01 {...fixtures.cardsUnknownStatusWithoutChevron} />);
    // The card holds only its middle line: the name and date, and the total.
    expect(row("#1012, Oct 2, 2026, $9.00").children).toHaveLength(1);
  });

  test("as rows: no card border or pill, the status stacked under the date", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.orders} />);
    const first = row(FULFILLED);
    expect(styleOf(first).borderWidth).toBeUndefined();
    expect(styleOf(first).borderRadius).toBeUndefined();
    expect(styleOf(first).backgroundColor).toBeUndefined();
    expect(screen.getByText("Fulfilled").parent).toBe(screen.getByText("Sep 28, 2026").parent);
    expect(styleOf(screen.getByText("Fulfilled")).textTransform).toBeUndefined();
  });

  test("the PM's words before the number and the total show in rows too, and are read out", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.rowsWithWords} />);
    expect(screen.getByText("Order #1004")).toBeOnTheScreen();
    expect(screen.getByText("Total: $79.90")).toBeOnTheScreen();
    expect(row("Order #1004, Sep 28, 2026, Fulfilled, Total: $79.90")).toHaveStyle({ borderBottomWidth: 1 });
  });

  test("a bad publish of the cards: an unknown style is the default, words that aren't words are none, corners keep 12 or are held to 24", async () => {
    await renderTile(<OrderList01 {...fixtures.badCardLook} />);
    expect(row("#1004, Sep 28, 2026, Fulfilled, 1 item, $79.90")).toHaveStyle({ borderRadius: 12 });
    await renderTile(<OrderList01 {...fixtures.badCardRadius} />);
    expect(row(FULFILLED)).toHaveStyle({ borderWidth: 1, borderRadius: 12 });
    await renderTile(<OrderList01 {...fixtures.badCardRadiusTooLarge} />);
    expect(row(FULFILLED)).toHaveStyle({ borderRadius: 24 });
  });

  test("a bad publish still draws every row, with its own words and spacing for what it got wrong", async () => {
    await renderTile(<OrderList01 rowStyle="rows" {...fixtures.badLiveLayerValues} />);
    expect(row(CONFIRMED)).toBeOnTheScreen();
    expect(row(FULFILLED)).toHaveStyle({ paddingTop: 18, paddingLeft: 16, marginBottom: 6, borderBottomWidth: 1 });
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 24 }));
  });
});

describe("OrderList01, cards with photos (the default)", () => {
  const listed = (more: Partial<ListedOrder>): ListedOrder[] => [{ ...order("1", "#1042", onDay(2026, 7, 27), "fulfilled", usd("79.90")), ...more }];
  const photos = (count: number) => Array.from({ length: count }, (_, index) => `https://cdn.shopify.com/p${index}.jpg`);

  test("the number, the day in figures, the payment, the status, the photos, and the items with the total; a tap opens the order", async () => {
    const onPressOrder = jest.fn();
    await renderTile(<OrderList01 orders={listed({ itemCount: 2, images: photos(2), payment: "paid" })} onPressOrder={onPressOrder} />);
    for (const words of ["Order number", "#1042", "27/07/2026", "Paid", "Fulfilled", "2 items · $79.90"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.getAllByTestId("order-photo")).toHaveLength(2);
    await userEvent.setup().press(screen.getByRole("button", { name: /#1042.*Paid.*Fulfilled/ }));
    expect(onPressOrder).toHaveBeenCalledWith("1");
  });

  test("past four photos, the fourth says how many more, itself included", async () => {
    await renderTile(<OrderList01 orders={listed({ itemCount: 10, images: photos(10) })} />);
    expect(screen.getAllByTestId("order-photo")).toHaveLength(4);
    expect(screen.getByText("+7")).toBeOnTheScreen();
  });

  test("grey squares while the photos load; without photos or a payment, neither is drawn", async () => {
    const { rerender } = await renderTile(<OrderList01 orders={listed({ itemCount: 3 })} photosLoading />);
    expect(screen.getAllByTestId("order-photo-loading")).toHaveLength(3);
    await rerender(<OrderList01 orders={listed({ itemCount: 1 })} />);
    expect(screen.queryByTestId("order-photo-loading")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("order-photo")).not.toBeOnTheScreen();
    expect(screen.queryByText("Paid")).not.toBeOnTheScreen();
    expect(screen.getByText("1 item · $79.90")).toBeOnTheScreen();
  });

  test("the PM can hide the payment and say it in other words", async () => {
    const { rerender } = await renderTile(<OrderList01 orders={listed({ payment: "pending" })} pendingLabel="To pay on delivery" />);
    expect(screen.getByText("To pay on delivery")).toBeOnTheScreen();
    await rerender(<OrderList01 orders={listed({ payment: "pending" })} showPayment={false} />);
    expect(screen.queryByText("Payment pending")).not.toBeOnTheScreen();
  });
});
