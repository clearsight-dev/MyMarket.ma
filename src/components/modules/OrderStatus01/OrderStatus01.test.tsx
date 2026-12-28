import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { AccessibilityInfo, Linking, Platform, StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { drawnByTile, insideAnotherControl, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures, order, statusPageUrl } from "./fixtures";
import OrderStatus01 from "./index";

const CONFIRMED_CAPTION = "You'll receive an email when your order is ready.";
const PARTLY_CAPTION = "Part of your order is on its way.";
const FULFILLED_CAPTION = "Your order is on its way or has been delivered.";
const CANCELLED_CAPTION = "This order was cancelled on Jul 25, 2026.";
const PAGE_ERROR = "Couldn't load this page. Check your connection and try again.";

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

/** The card: the first thing the tile draws. */
const card = () => {
  const [drawn] = drawnByTile();
  if (!drawn || typeof drawn === "string") throw new Error("the tile drew nothing");
  return drawn;
};
/** Shopify's page inside the app (a Modal), or undefined while it's closed. */
const findShopifyPage = () => allOfType("Modal")[0];
const shopifyPage = () => {
  const page = findShopifyPage();
  if (!page) throw new Error("Shopify's page isn't open");
  return within(page);
};
/** Shopify's page in its web view (a stand-in in tests that carries its props). */
const webView = () => screen.getByTestId("webview");
/** What the web view draws while Shopify's page loads (the stand-in doesn't draw it itself). */
const pageLoadingSpinner = () => (webView().props.renderLoading as () => ReactElement)();

async function openShopifyPage(user: ReturnType<typeof userEvent.setup>, label = "View on Shopify") {
  await user.press(screen.getByRole("button", { name: label }));
  return shopifyPage();
}

afterEach(() => {
  // React Native's own stand-ins for AccessibilityInfo and Linking are mocks already, so a spy on them keeps their calls.
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

describe("OrderStatus01, the card", () => {
  test("a confirmed order: its name over the day it was placed, the status in a badge with a tick, and under a line what it means", async () => {
    await renderTile(<OrderStatus01 {...fixtures.confirmed} />);
    expect(card()).toHaveStyle({
      backgroundColor: "#FFFFFF",
      borderRadius: 16,
      paddingTop: 16,
      paddingLeft: 16,
      marginLeft: 16,
      marginRight: 16,
      marginBottom: 12,
    });
    expect(screen.getByText("Order #1043")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 20, fontWeight: "700" });
    expect(screen.getByText("Placed Jul 23, 2026")).toHaveStyle({ color: "#707070", fontSize: 13, marginTop: 2 });
    const badge = screen.getByText("Confirmed").parent;
    expect(badge).toHaveStyle({ backgroundColor: "#E2E2E2", borderRadius: 999, paddingHorizontal: 10 });
    expect(screen.getByText("Confirmed")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 12.25, fontWeight: "700" });
    expect(screen.getByTestId("icon:checkmark")).toHaveProp("color", THEME.colors.onBackground.light);
    expect(screen.getByTestId("icon:checkmark")).toHaveProp("size", 16);
    expect(screen.getByText(CONFIRMED_CAPTION)).toHaveStyle({
      color: THEME.colors.onBackground.light,
      fontSize: 14,
      lineHeight: 20,
      marginTop: 14,
      paddingTop: 14,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: "#ECECEC",
    });
  });

  test("a screen reader reads the name, the date and the status as one heading, then what the status means", async () => {
    await renderTile(<OrderStatus01 {...fixtures.confirmed} />);
    const heading = screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Confirmed" });
    expect(heading).toHaveProp("accessible", true);
    expect(screen.getByText(CONFIRMED_CAPTION)).toBeOnTheScreen();
    expect(insideAnotherControl(screen.getByRole("button", { name: "View on Shopify" }))).toBe(false);
  });

  test("partly and fully fulfilled orders say so, in production's words", async () => {
    await renderTile(<OrderStatus01 {...fixtures.partiallyFulfilled} />);
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Partially fulfilled" })).toBeOnTheScreen();
    expect(screen.getByText(PARTLY_CAPTION)).toBeOnTheScreen();
    expect(screen.getByTestId("icon:checkmark")).toBeOnTheScreen();
    await renderTile(<OrderStatus01 {...fixtures.fulfilled} />);
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Fulfilled" })).toBeOnTheScreen();
    expect(screen.getByText(FULFILLED_CAPTION)).toBeOnTheScreen();
  });

  test("a cancelled order swaps the tick for a cross in the destructive colour, and says when", async () => {
    await renderTile(<OrderStatus01 {...fixtures.cancelled} />);
    expect(screen.queryByTestId("icon:checkmark")).not.toBeOnTheScreen();
    expect(screen.getByTestId("icon:close-circle-outline")).toHaveProp("color", "#B3261E");
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Cancelled" })).toBeOnTheScreen();
    expect(screen.getByText(CANCELLED_CAPTION)).toBeOnTheScreen();
  });

  test("a cancelled order without its cancellation day leaves out the caption that names it, and its line", async () => {
    await renderTile(<OrderStatus01 {...fixtures.cancelledWithoutDate} />);
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Cancelled" })).toBeOnTheScreen();
    expect(screen.queryByText(/cancelled on/)).not.toBeOnTheScreen();
    expect(allOfType("Text")).toHaveLength(4);
  });

  test("a status it doesn't know reads as confirmed, as production's did", async () => {
    await renderTile(<OrderStatus01 {...fixtures.unknownProgress} />);
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Confirmed" })).toBeOnTheScreen();
    expect(screen.getByText(CONFIRMED_CAPTION)).toBeOnTheScreen();
  });

  test("an order without a date leaves the date out", async () => {
    await renderTile(<OrderStatus01 {...fixtures.withoutDate} />);
    expect(screen.getByRole("header", { name: "Order #1043, Confirmed" })).toBeOnTheScreen();
    expect(screen.queryByText(/Placed/)).not.toBeOnTheScreen();
    // The name, the status, what it means and the link.
    expect(allOfType("Text")).toHaveLength(4);
  });

  test("the day it was placed and the day it was cancelled are the order's own times, written as production did", async () => {
    await renderTile(<OrderStatus01 {...fixtures.cancelled} />);
    expect(screen.getByText("Placed Jul 23, 2026")).toBeOnTheScreen();
    expect(screen.getByText(CANCELLED_CAPTION)).toBeOnTheScreen();
  });

  test("a date that can't be read shows nothing, never \"Invalid Date\", and the caption that names it is left out", async () => {
    await renderTile(<OrderStatus01 {...fixtures.unreadableDates} />);
    expect(screen.getByRole("header", { name: "Order #1043, Cancelled" })).toBeOnTheScreen();
    expect(screen.queryByText(/Placed|Invalid|NaN|cancelled on/)).not.toBeOnTheScreen();
    // The name, the status and the link.
    expect(allOfType("Text")).toHaveLength(3);
  });

  test("with no order yet, the card says confirmed, with no name, date or link", async () => {
    await renderTile(<OrderStatus01 {...fixtures.noOrder} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Confirmed")).toHaveProp("accessible", true);
    expect(screen.getByText(CONFIRMED_CAPTION)).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    await renderTile(<OrderStatus01 />);
    expect(screen.getByLabelText("Confirmed")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("an order that isn't the right shape still draws: what can't be read is left out", async () => {
    await renderTile(<OrderStatus01 {...fixtures.badOrder} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Confirmed")).toBeOnTheScreen();
    expect(screen.getByText(CONFIRMED_CAPTION)).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("without the order's name there is no heading: the date and status are read as one, but not as a heading", async () => {
    await renderTile(<OrderStatus01 {...fixtures.withoutOrderName} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByText(/^Order/)).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Placed Jul 23, 2026, Fulfilled")).toHaveProp("accessible", true);
    await renderTile(<OrderStatus01 {...fixtures.statusOnly} />);
    expect(screen.getByLabelText("Fulfilled")).toHaveStyle({ flexDirection: "row", justifyContent: "space-between" });
    expect(screen.getByText("Fulfilled")).toBeOnTheScreen();
  });

  test("the PM's words replace the heading, every status and caption", async () => {
    await renderTile(<OrderStatus01 {...fixtures.relabelledHeading} />);
    expect(screen.getByRole("header", { name: "Your order #1043, Ordered on Jul 23, 2026, Fulfilled" })).toBeOnTheScreen();
    await renderTile(<OrderStatus01 {...fixtures.relabelledStatuses} order={order("confirmed")} />);
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Order placed" })).toBeOnTheScreen();
    expect(screen.getByText("We'll email you when it ships.")).toBeOnTheScreen();
    await renderTile(<OrderStatus01 {...fixtures.relabelledStatuses} order={order("partiallyFulfilled")} />);
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Partly shipped" })).toBeOnTheScreen();
    expect(screen.getByText("Some of it is on its way.")).toBeOnTheScreen();
    await renderTile(<OrderStatus01 {...fixtures.relabelledStatuses} order={order("fulfilled")} />);
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Shipped" })).toBeOnTheScreen();
    expect(screen.getByText("It's all on its way.")).toBeOnTheScreen();
    await renderTile(<OrderStatus01 {...fixtures.relabelled} />);
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Called off" })).toBeOnTheScreen();
    expect(screen.getByText("Called off on Jul 25, 2026; your refund is on its way.")).toBeOnTheScreen();
  });

  test("a PM who empties the words gets the defaults back", async () => {
    await renderTile(<OrderStatus01 {...fixtures.wordsCleared} />);
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Cancelled" })).toBeOnTheScreen();
    expect(screen.getByText(CANCELLED_CAPTION)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View on Shopify" })).toHaveTextContent("View on Shopify");
    for (const progress of ["confirmed", "partiallyFulfilled", "fulfilled"] as const) {
      await renderTile(<OrderStatus01 {...fixtures.wordsCleared} order={order(progress)} />);
    }
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Fulfilled" })).toBeOnTheScreen();
    expect(screen.getByText(FULFILLED_CAPTION)).toBeOnTheScreen();
  });

  test("the PM can hide the order's name, the icon, the date and the link", async () => {
    await renderTile(<OrderStatus01 {...fixtures.pmHidesParts} />);
    expect(screen.queryByText("Order #1043")).not.toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:checkmark")).not.toBeOnTheScreen();
    expect(screen.queryByText("Placed Jul 23, 2026")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Fulfilled")).toBeOnTheScreen();
    expect(screen.getByText(FULFILLED_CAPTION)).toBeOnTheScreen();
  });

  test("the PM can colour, round and space the card", async () => {
    await renderTile(<OrderStatus01 {...fixtures.pmLook} />);
    expect(card()).toHaveStyle({ backgroundColor: "#101010", borderRadius: 4, marginTop: 8, paddingLeft: 24, paddingTop: 16 });
    expect(screen.getByText("Order #1043")).toHaveStyle({ color: "#0a0a0a", fontSize: 24 });
    expect(screen.getByText("Fulfilled")).toHaveStyle({ color: "#111111", fontSize: 16 });
    expect(screen.getByText("Fulfilled").parent).toHaveStyle({ backgroundColor: "#0b0b0b" });
    expect(screen.getByText(FULFILLED_CAPTION)).toHaveStyle({ color: "#222222", borderTopColor: "#0c0c0c" });
    expect(screen.getByText("Placed Jul 23, 2026")).toHaveStyle({ color: "#333333" });
    expect(screen.getByTestId("icon:checkmark")).toHaveProp("color", "#444444");
    expect(screen.getByRole("button", { name: "View on Shopify" })).toHaveStyle({ backgroundColor: "#555555" });
    expect(screen.getByText("View on Shopify")).toHaveStyle({ color: "#666666" });
    expect(screen.getByTestId("icon:open-outline")).toHaveProp("color", "#777777");
    await renderTile(<OrderStatus01 {...fixtures.pmCancelledLook} />);
    expect(screen.getByTestId("icon:close-circle-outline")).toHaveProp("color", "#880000");
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    const { colors } = THEME;
    await renderTile(<OrderStatus01 {...fixtures.themeColours} />);
    expect(card()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Order #1043")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("Fulfilled")).toHaveStyle({ color: colors.onAccent.light });
    expect(screen.getByText("Fulfilled").parent).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByText(FULFILLED_CAPTION)).toHaveStyle({ color: colors.onPrimary.light, borderTopColor: colors.onPrimary.light });
    expect(screen.getByText("Placed Jul 23, 2026")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByTestId("icon:checkmark")).toHaveProp("color", colors.onAccent.light);
    expect(screen.getByRole("button", { name: "View on Shopify" })).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByText("View on Shopify")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:open-outline")).toHaveProp("color", colors.accent.light);
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    const { colors } = THEME;
    await renderTile(<OrderStatus01 {...fixtures.badColours} />);
    expect(card()).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByText("Order #1043")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Fulfilled")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Fulfilled").parent).toHaveStyle({ backgroundColor: "#E2E2E2" });
    expect(screen.getByText(FULFILLED_CAPTION)).toHaveStyle({ color: colors.onBackground.light, borderTopColor: "#ECECEC" });
    expect(screen.getByText("Placed Jul 23, 2026")).toHaveStyle({ color: "#707070" });
    expect(screen.getByTestId("icon:checkmark")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByRole("button", { name: "View on Shopify" })).toHaveStyle({ backgroundColor: "#E2E2E2" });
    expect(screen.getByText("View on Shopify")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:open-outline")).toHaveProp("color", colors.primary.light);
    await renderTile(<OrderStatus01 {...fixtures.badColours} order={fixtures.pmCancelledLook.order} />);
    expect(screen.getByTestId("icon:close-circle-outline")).toHaveProp("color", "#B3261E");
    await renderTile(<OrderStatus01 {...fixtures.badColours} error />);
    expect(screen.getByRole("alert", { name: "Couldn't load this order" })).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Retry")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("a bad publish still draws the card, with its own corners, words and spacing for what it got wrong", async () => {
    await renderTile(<OrderStatus01 {...fixtures.badLiveLayerValues} />);
    expect(card()).toHaveStyle({ borderRadius: 16, paddingTop: 16, paddingLeft: 16, marginBottom: 6 });
    expect(screen.getByRole("header", { name: "Order #1043, Placed Jul 23, 2026, Fulfilled" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View on Shopify" })).toBeOnTheScreen();
  });

  test("every Text follows the Accessibility screen's font-size switch: off by default, on when it's on", async () => {
    for (const on of [false, true]) {
      saveFontScaling(on);
      try {
        for (const props of [fixtures.cancelled, fixtures.error]) {
          await renderTile(<OrderStatus01 {...props} />);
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

describe("OrderStatus01, while the order loads or fails", () => {
  test("on the first load, a spinner in the card, named for screen readers, instead of its contents", async () => {
    await renderTile(<OrderStatus01 {...fixtures.loading} />);
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    const spinner = screen.getByRole("progressbar", { name: "Loading your order" });
    expect(spinner).toHaveProp("color", THEME.colors.primary.light);
    expect(spinner.parent).toHaveStyle({ backgroundColor: "#FFFFFF", borderRadius: 16 });
    expect(screen.queryByText("Confirmed")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "View on Shopify" })).not.toBeOnTheScreen();
  });

  test("the PM's words replace what the spinner says, and an emptied one falls back", async () => {
    await renderTile(<OrderStatus01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Fetching your order" })).toBeOnTheScreen();
    await renderTile(<OrderStatus01 {...fixtures.wordsCleared} loading />);
    expect(screen.getByRole("progressbar", { name: "Loading your order" })).toBeOnTheScreen();
  });

  test("when the order can't load, says so in production's words (and tells VoiceOver), and offers Retry", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.error} onRetry={onRetry} />);
    expect(screen.getByRole("alert", { name: "Couldn't load this order" })).toHaveStyle({ color: "#707070", fontSize: 14 });
    expect(announce).toHaveBeenCalledWith("Couldn't load this order");
    expect(screen.queryByText("Confirmed")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "View on Shopify" })).not.toBeOnTheScreen();
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 8 });
    await user.press(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("the PM's error words replace the defaults, and emptied ones fall back", async () => {
    await renderTile(<OrderStatus01 {...fixtures.errorRelabelled} />);
    expect(screen.getByRole("alert", { name: "This order didn't load" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try Again" })).toHaveTextContent("Try Again");
    await renderTile(<OrderStatus01 {...fixtures.wordsCleared} error />);
    expect(screen.getByRole("alert", { name: "Couldn't load this order" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toHaveTextContent("Retry");
  });

  test("the error message and Retry's words take the PM's colours; unset, muted and the words that read on the brand colour (§6.2 rule 17)", async () => {
    await renderTile(<OrderStatus01 {...fixtures.error} {...fixtures.ownTextColors} />);
    expect(screen.getByRole("alert", { name: "Couldn't load this order" })).toHaveStyle({ color: "#202020" });
    expect(screen.getByText("Retry")).toHaveStyle({ color: "#101010" });
    await renderTile(<OrderStatus01 {...fixtures.error} />);
    expect(screen.getByRole("alert", { name: "Couldn't load this order" })).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("a retry that's loading shows the spinner, not the error", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<OrderStatus01 {...fixtures.error} loading />);
    expect(screen.getByRole("progressbar", { name: "Loading your order" })).toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(announce).not.toHaveBeenCalled();
  });
});

describe("OrderStatus01, View on Shopify", () => {
  test("shows the link in production's tracking row, only when there's a page to open", async () => {
    await renderTile(<OrderStatus01 {...fixtures.fulfilled} />);
    const link = screen.getByRole("button", { name: "View on Shopify" });
    expect(link).toHaveStyle({ backgroundColor: "#E2E2E2", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginTop: 12 });
    expect(screen.getByText("View on Shopify")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 14 });
    expect(screen.getByTestId("icon:open-outline")).toHaveProp("color", THEME.colors.primary.light);
    expect(findShopifyPage()).toBeUndefined();
    await renderTile(<OrderStatus01 {...fixtures.withoutStatusPage} />);
    expect(screen.queryByRole("button", { name: "View on Shopify" })).not.toBeOnTheScreen();
  });

  test("opens Shopify's page full screen inside the app, privately, with a heading and a close button", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.fulfilled} />);
    const page = await openShopifyPage(user);
    expect(findShopifyPage()).toHaveProp("presentationStyle", "fullScreen");
    expect(page.getByRole("header", { name: "Order Status" })).toBeOnTheScreen();
    expect(page.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    expect(webView()).toHaveProp("source", { uri: statusPageUrl });
    expect(webView()).toHaveProp("incognito", true);
    expect(webView()).toHaveProp("originWhitelist", ["https://*"]);
    // Below the status bar and above the home indicator (the phone renderTile describes).
    expect(page.getByRole("header", { name: "Order Status" }).parent?.parent).toHaveStyle({ paddingTop: 47, paddingBottom: 34 });
  });

  test("while Shopify's page loads, a spinner tells screen readers so", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.fulfilled} />);
    await openShopifyPage(user);
    expect(webView()).toHaveProp("startInLoadingState", true);
    await renderTile(pageLoadingSpinner());
    expect(screen.getByRole("progressbar", { name: "Loading the order's page" })).toBeOnTheScreen();
  });

  test("the close button and Android's back button close the page", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.fulfilled} />);
    const page = await openShopifyPage(user);
    await user.press(page.getByRole("button", { name: "Close" }));
    expect(findShopifyPage()).toBeUndefined();
    await openShopifyPage(user);
    await fireEvent(findShopifyPage() as HostElement, "requestClose");
    expect(findShopifyPage()).toBeUndefined();
    expect(screen.getByRole("button", { name: "View on Shopify" })).toBeOnTheScreen();
  });

  test("when the page can't load, says so (and tells VoiceOver), and Retry loads it again", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.fulfilled} />);
    const page = await openShopifyPage(user);
    const firstWebView = webView();
    await act(async () => (firstWebView.props.onError as (event: unknown) => void)({ nativeEvent: { description: "offline" } }));
    expect(page.getByRole("alert", { name: PAGE_ERROR })).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith(PAGE_ERROR);
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    expect(page.getByRole("header", { name: "Order Status" })).toBeOnTheScreen();

    await user.press(page.getByRole("button", { name: "Retry" }));
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(webView()).toHaveProp("source", { uri: statusPageUrl });
    expect(webView()).not.toBe(firstWebView);
  });

  test("the page's heading, its error and Retry's words take the PM's colours (§6.2 rule 17)", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.fulfilled} {...fixtures.ownTextColors} />);
    const page = await openShopifyPage(user);
    expect(page.getByRole("header", { name: "Order Status" })).toHaveStyle({ color: "#303030" });
    await act(async () => (webView().props.onError as (event: unknown) => void)({ nativeEvent: {} }));
    expect(page.getByRole("alert", { name: PAGE_ERROR })).toHaveStyle({ color: "#202020" });
    expect(page.getByText("Retry")).toHaveStyle({ color: "#101010" });
  });

  test("by default the page's heading is in the theme's onBackground, its error grey, and Retry's words those that read on the brand colour", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.fulfilled} />);
    const page = await openShopifyPage(user);
    expect(page.getByRole("header", { name: "Order Status" })).toHaveStyle({ color: THEME.colors.onBackground.light });
    await act(async () => (webView().props.onError as (event: unknown) => void)({ nativeEvent: {} }));
    expect(page.getByRole("alert", { name: PAGE_ERROR })).toHaveStyle({ color: "#707070" });
    expect(page.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("by default the page is the theme's background, its header's line light grey, the close button soft grey", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.fulfilled} />);
    const page = await openShopifyPage(user);
    const header = page.getByRole("header", { name: "Order Status" }).parent;
    expect(header).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(header?.parent).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(page.getByRole("button", { name: "Close" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(page.getByTestId("icon:close")).toHaveProp("color", "#707070");
  });

  test("the page's colours can be the theme's, and a bad publish of one draws the tile's own", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.themeColours} />);
    let page = await openShopifyPage(user);
    expect(page.getByRole("header", { name: "Order Status" })).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(page.getByRole("header", { name: "Order Status" }).parent?.parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    await act(async () => (webView().props.onError as (event: unknown) => void)({ nativeEvent: {} }));
    expect(page.getByRole("alert", { name: PAGE_ERROR })).toHaveStyle({ color: THEME.colors.accent.light });
    expect(page.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(page.getByText("Retry")).toHaveStyle({ color: THEME.colors.onAccent.light });

    await renderTile(<OrderStatus01 {...fixtures.badColours} />);
    page = await openShopifyPage(user);
    expect(page.getByRole("header", { name: "Order Status" })).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(page.getByRole("header", { name: "Order Status" }).parent?.parent).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    await act(async () => (webView().props.onError as (event: unknown) => void)({ nativeEvent: {} }));
    expect(page.getByRole("alert", { name: PAGE_ERROR })).toHaveStyle({ color: "#707070" });
    expect(page.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(page.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("a page that failed opens fresh the next time", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.fulfilled} />);
    const page = await openShopifyPage(user);
    await act(async () => (webView().props.onError as (event: unknown) => void)({ nativeEvent: {} }));
    await user.press(page.getByRole("button", { name: "Close" }));
    await openShopifyPage(user);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(webView()).toBeOnTheScreen();
  });

  test("shows the PM's link, heading, close, spinner and error words", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.relabelled} />);
    const page = await openShopifyPage(user, "Track & Returns");
    expect(page.getByRole("header", { name: "Your Order" })).toBeOnTheScreen();
    expect(page.getByRole("button", { name: "Done" })).toBeOnTheScreen();
    const spinnerWhileLoading = pageLoadingSpinner();
    await act(async () => (webView().props.onError as (event: unknown) => void)({ nativeEvent: {} }));
    expect(page.getByRole("alert", { name: "No connection right now." })).toBeOnTheScreen();
    expect(page.getByRole("button", { name: "Try Again" })).toBeOnTheScreen();
    await renderTile(spinnerWhileLoading);
    expect(screen.getByRole("progressbar", { name: "Opening your order" })).toBeOnTheScreen();
  });

  test("emptied page words fall back, so the close button, the spinner and Retry keep a name", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.wordsCleared} />);
    const page = await openShopifyPage(user);
    expect(page.getByRole("header", { name: "Order Status" })).toBeOnTheScreen();
    expect(page.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    const spinnerWhileLoading = pageLoadingSpinner();
    await act(async () => (webView().props.onError as (event: unknown) => void)({ nativeEvent: {} }));
    expect(page.getByRole("alert", { name: PAGE_ERROR })).toBeOnTheScreen();
    expect(page.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
    await renderTile(spinnerWhileLoading);
    expect(screen.getByRole("progressbar", { name: "Loading the order's page" })).toBeOnTheScreen();
  });

  test("the page and its link go when the order reloads or its page goes, and don't come back open", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderTile(<OrderStatus01 {...fixtures.fulfilled} />);
    await openShopifyPage(user);
    await rerender(<OrderStatus01 {...fixtures.fulfilled} loading />);
    expect(findShopifyPage()).toBeUndefined();
    await rerender(<OrderStatus01 {...fixtures.fulfilled} />);
    expect(findShopifyPage()).toBeUndefined();
    await openShopifyPage(user);
    await rerender(<OrderStatus01 {...fixtures.withoutStatusPage} />);
    expect(findShopifyPage()).toBeUndefined();
    expect(spinners()).toHaveLength(0);
  });

  test("on web, opens Shopify's page in a new tab instead of a web view", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const user = userEvent.setup();
    await renderTile(<OrderStatus01 {...fixtures.fulfilled} />);
    await user.press(screen.getByRole("button", { name: "View on Shopify" }));
    expect(openURL).toHaveBeenCalledWith(statusPageUrl);
    expect(findShopifyPage()).toBeUndefined();
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
  });
});
