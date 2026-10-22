import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { AccessibilityInfo, BackHandler, Linking, Platform } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, spinners } from "@/test/renderTile";
import { REPORT_ADDRESS_CHANGES_SCRIPT } from "@tiledev/sdk-shopify";
import {
  auctionCheckoutUrl,
  checkoutUrl,
  confirmationUrl,
  fixtures,
  lookalikeUrl,
  olderThankYouUrl,
  orderHistoryListUrl,
  orderHistoryUrl,
  ordersInQueryUrl,
  orderStatusUrl,
  shippingStepUrl,
  thankYouUrl,
} from "./fixtures";
import CheckoutWebView01 from "./index";

/**
 * The web view's own "go back a page", which Android's back button uses. The app's shared stand-in
 * (src/test/stand-ins/webView.ts) is a plain view with no such command, so this test's stand-in adds it.
 * Jest only lets a mocked module's factory use names that start with `mock`.
 */
const mockGoBackInPage = jest.fn();
jest.mock("react-native-webview", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const WebView = React.forwardRef(function WebView(props: Record<string, unknown>, ref) {
    React.useImperativeHandle(ref, () => ({ goBack: () => mockGoBackInPage() }));
    return React.createElement(View, { ...props, testID: "webview" });
  });
  return { WebView, default: WebView };
});

const EMPTY = "Your cart is empty.";
const ERROR = "Couldn't load checkout. Check your connection and try again.";
const PREVIEW = "Checkout opens inside the app on a phone. Here it opens in a new tab, and the preview can't see the order being placed.";

/** The checkout in its web view (a stand-in in tests that carries its props). */
const checkoutPage = () => screen.getByTestId("webview");

/** What the web view draws until its first page has loaded (the stand-in doesn't draw it itself). */
const loadingCover = () => (checkoutPage().props.renderLoading as () => ReactElement)();

/** The web view reports a page: a whole-page load, or on Android a history change. */
async function pageReports(url: string, canGoBack = false) {
  const report = checkoutPage().props.onNavigationStateChange as (event: { url: string; canGoBack: boolean; loading: boolean }) => void;
  await act(async () => report({ url, canGoBack, loading: false }));
}

/** The address-change script posts a message from inside the page. */
async function scriptPosts(data: string) {
  const post = checkoutPage().props.onMessage as (event: { nativeEvent: { data: string } }) => void;
  await act(async () => post({ nativeEvent: { data } }));
}
const scriptReports = (kind: string, url: string) => scriptPosts(JSON.stringify({ kind, url }));

/** The checkout's own page fails to load: no connection (`onError`) or an error from Shopify (`onHttpError`). */
async function pageFails(how: "onError" | "onHttpError" = "onError") {
  const fail = checkoutPage().props[how] as (event: { nativeEvent: Record<string, unknown> }) => void;
  await act(async () => fail({ nativeEvent: how === "onError" ? { description: "The Internet connection appears to be offline." } : { statusCode: 502 } }));
}

/**
 * Android's back button. Jest runs as iOS, where React Native's BackHandler does nothing, so this keeps
 * the handlers the tile asks for and calls them as Android does: newest first, until one takes the press.
 */
function androidBackButton() {
  const handlers: (() => boolean | null | undefined)[] = [];
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
    handlers.push(handler);
    return {
      remove: () => {
        const index = handlers.indexOf(handler);
        if (index >= 0) handlers.splice(index, 1);
      },
    };
  });
  return {
    /** Presses back: true when the tile took the press, false when it's left to the page (which closes). */
    press: async () => {
      let taken = false;
      await act(async () => {
        for (const handler of [...handlers].reverse()) {
          if (handler()) {
            taken = true;
            break;
          }
        }
      });
      return taken;
    },
  };
}

afterEach(() => {
  // React Native's own stand-ins for AccessibilityInfo and Linking are mocks already, so a spy on them keeps their calls.
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

describe("CheckoutWebView01, the checkout", () => {
  test("shows Shopify's checkout in a web view that shares the app's cookies, and watches its address", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    expect(checkoutPage()).toHaveProp("source", { uri: checkoutUrl });
    expect(checkoutPage()).toHaveProp("sharedCookiesEnabled", true);
    expect(checkoutPage()).toHaveProp("thirdPartyCookiesEnabled", true);
    expect(checkoutPage()).toHaveProp("injectedJavaScript", REPORT_ADDRESS_CHANGES_SCRIPT);
    expect(drawnByTile()[0]).toHaveStyle({ flex: 1, backgroundColor: THEME.colors.background.light });
    expect(screen.queryByText(EMPTY)).not.toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("the script is sdk-shopify's, production's: it wraps both history calls, listens for back and anchors, and posts { kind, url }", () => {
    for (const piece of ["'pushState', 'replaceState'", "'popstate'", "'hashchange'", "post('load')", "window.ReactNativeWebView.postMessage", "url: location.href"]) {
      expect(REPORT_ADDRESS_CHANGES_SCRIPT).toContain(piece);
    }
    // It installs once per page, and ends in `true`, as react-native-webview asks.
    expect(REPORT_ADDRESS_CHANGES_SCRIPT).toContain("if (window.__appWatchesAddress) return true;");
    expect(REPORT_ADDRESS_CHANGES_SCRIPT.trim().endsWith("true;")).toBe(true);
  });

  test("until the first page has loaded, a cover in the background colour with a spinner, named for screen readers", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    expect(checkoutPage()).toHaveProp("startInLoadingState", true);
    await renderTile(loadingCover());
    const spinner = screen.getByRole("progressbar", { name: "Loading checkout" });
    expect(spinner).toHaveProp("color", THEME.colors.primary.light);
    expect(spinner.parent).toHaveStyle({ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: THEME.colors.background.light });
  });

  test("draws nothing while hidden, and leaves Android's back button to the page", async () => {
    const back = androidBackButton();
    await renderTile(<CheckoutWebView01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    expect(await back.press()).toBe(false);
  });
});

describe("CheckoutWebView01, an empty cart", () => {
  test("with no checkout, says the cart is empty in production's words, centred, and shows no web view", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.emptyCart} />);
    const message = screen.getByText(EMPTY);
    expect(message).toHaveStyle({ fontSize: 14, color: "#707070", textAlign: "center" });
    expect(message.parent).toHaveStyle({ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 });
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    expect(spinners()).toHaveLength(0);
  });

  test("a blank address is no checkout either", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.blankAddress} />);
    expect(screen.getByText(EMPTY)).toBeOnTheScreen();
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
  });

  test("the PM's words replace the message, and emptied ones fall back", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.relabelled} url={null} />);
    expect(screen.getByText("Nothing to check out yet.")).toBeOnTheScreen();
    await renderTile(<CheckoutWebView01 {...fixtures.wordsCleared} url={null} />);
    expect(screen.getByText(EMPTY)).toBeOnTheScreen();
  });
});

describe("CheckoutWebView01, when the checkout can't load", () => {
  test("says so (and tells VoiceOver) in place of the page, and Retry loads the checkout again", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const user = userEvent.setup();
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    const firstPage = checkoutPage();
    await pageFails("onError");
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: "#707070", fontSize: 14 });
    expect(announce).toHaveBeenCalledWith(ERROR);
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 8 });
    expect(screen.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });

    await user.press(retry);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(checkoutPage()).toHaveProp("source", { uri: checkoutUrl });
    expect(checkoutPage()).not.toBe(firstPage);
    // A new web view, so its cover shows again until it has loaded.
    expect(checkoutPage()).toHaveProp("startInLoadingState", true);
  });

  test("an error from Shopify for the checkout's page shows the same message", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    await pageFails("onHttpError");
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
  });

  test("a new checkout clears the error and shows that checkout", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    await pageFails();
    await screen.rerender(<CheckoutWebView01 {...fixtures.open} url={auctionCheckoutUrl} />);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(checkoutPage()).toHaveProp("source", { uri: auctionCheckoutUrl });
  });

  test("the PM's error, Retry and spinner words, and emptied ones fall back", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.relabelled} />);
    const relabelledCover = loadingCover();
    await pageFails();
    expect(screen.getByRole("alert", { name: "No connection right now." })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try Again" })).toHaveTextContent("Try Again");
    await renderTile(relabelledCover);
    expect(screen.getByRole("progressbar", { name: "Opening checkout" })).toBeOnTheScreen();

    await renderTile(<CheckoutWebView01 {...fixtures.wordsCleared} />);
    const clearedCover = loadingCover();
    await pageFails();
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toHaveTextContent("Retry");
    await renderTile(clearedCover);
    expect(screen.getByRole("progressbar", { name: "Loading checkout" })).toBeOnTheScreen();
  });
});

describe("CheckoutWebView01, noticing the order", () => {
  test("Shopify's thank-you page, reported by the web view, means the order is placed", async () => {
    const onOrderPlaced = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} />);
    await pageReports(shippingStepUrl);
    expect(onOrderPlaced).not.toHaveBeenCalled();
    await pageReports(thankYouUrl);
    expect(onOrderPlaced).toHaveBeenCalledWith(thankYouUrl);
  });

  test("the thank-you page reached through the page's history, reported by the script, means the same", async () => {
    const onOrderPlaced = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} />);
    await scriptReports("load", checkoutUrl);
    await scriptReports("pushState", shippingStepUrl);
    expect(onOrderPlaced).not.toHaveBeenCalled();
    await scriptReports("replaceState", thankYouUrl);
    expect(onOrderPlaced).toHaveBeenCalledWith(thankYouUrl);
  });

  test("the older checkout's thank_you page counts too", async () => {
    const onOrderPlaced = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} />);
    await pageReports(olderThankYouUrl);
    expect(onOrderPlaced).toHaveBeenCalledWith(olderThankYouUrl);
  });

  test("one-page checkout's confirmation page counts, from either channel", async () => {
    const onOrderPlaced = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} />);
    await scriptReports("replaceState", confirmationUrl);
    expect(onOrderPlaced).toHaveBeenCalledWith(confirmationUrl);

    const fromWebView = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={fromWebView} />);
    await pageReports(`${confirmationUrl}?x=1`);
    expect(fromWebView).toHaveBeenCalledWith(`${confirmationUrl}?x=1`);
  });

  test("Shopify's order status page counts", async () => {
    const onOrderPlaced = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} />);
    await pageReports(orderStatusUrl);
    expect(onOrderPlaced).toHaveBeenCalledWith(orderStatusUrl);
  });

  test("tells the page once, however many times and ways the thank-you page arrives", async () => {
    const onOrderPlaced = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} />);
    await scriptReports("replaceState", thankYouUrl);
    await scriptReports("pushState", thankYouUrl);
    await pageReports(thankYouUrl);
    await pageReports(olderThankYouUrl);
    expect(onOrderPlaced).toHaveBeenCalledTimes(1);
  });

  test("a new checkout (an auction win's) can be placed and told once more", async () => {
    const onOrderPlaced = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} />);
    await pageReports(thankYouUrl);
    await screen.rerender(<CheckoutWebView01 {...fixtures.open} url={auctionCheckoutUrl} onOrderPlaced={onOrderPlaced} />);
    await pageReports(thankYouUrl);
    await scriptReports("replaceState", thankYouUrl);
    expect(onOrderPlaced).toHaveBeenCalledTimes(2);
  });

  test("other pages never count: an old order from the account menu, the order history, an order page named only in the query, a lookalike, the checkout's steps", async () => {
    const onOrderPlaced = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} />);
    for (const url of [checkoutUrl, shippingStepUrl, orderHistoryUrl, orderHistoryListUrl, ordersInQueryUrl, lookalikeUrl]) {
      await pageReports(url);
      await scriptReports("pushState", url);
    }
    expect(onOrderPlaced).not.toHaveBeenCalled();
  });

  test("a message from the page that isn't { url } is ignored", async () => {
    const onOrderPlaced = jest.fn();
    const onNavigate = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} onNavigate={onNavigate} />);
    for (const data of ["not json", "null", "42", JSON.stringify({ kind: "load" }), JSON.stringify({ url: 7 }), JSON.stringify({ url: "" }), `"${thankYouUrl}"`]) {
      await scriptPosts(data);
    }
    expect(onOrderPlaced).not.toHaveBeenCalled();
    expect(onNavigate).not.toHaveBeenCalled();
  });

  test("hands the page every address the checkout reports, from both channels, for its log", async () => {
    const onNavigate = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onNavigate={onNavigate} />);
    await pageReports(checkoutUrl);
    await scriptReports("pushState", shippingStepUrl);
    await pageReports(thankYouUrl);
    expect(onNavigate.mock.calls).toEqual([[checkoutUrl], [shippingStepUrl], [thankYouUrl]]);
  });
});

describe("CheckoutWebView01, Android's back button", () => {
  test("goes back a page inside the checkout when there is one", async () => {
    const back = androidBackButton();
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    await pageReports(shippingStepUrl, true);
    expect(await back.press()).toBe(true);
    expect(mockGoBackInPage).toHaveBeenCalledTimes(1);
  });

  test("on the checkout's first page, is left to the page, which closes", async () => {
    const back = androidBackButton();
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    expect(await back.press()).toBe(false);
    await pageReports(checkoutUrl, false);
    expect(await back.press()).toBe(false);
    expect(mockGoBackInPage).not.toHaveBeenCalled();
  });

  test("while the error shows, and once the tile is gone, is left to the page", async () => {
    const back = androidBackButton();
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    await pageReports(shippingStepUrl, true);
    await pageFails();
    expect(await back.press()).toBe(false);
    await screen.unmount();
    expect(await back.press()).toBe(false);
    expect(mockGoBackInPage).not.toHaveBeenCalled();
  });
});

describe("CheckoutWebView01, the PM's look and a bad publish", () => {
  test("the PM can colour the background, spinner, messages and button, and space the tile", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.pmLook} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: "#101010", marginTop: 8, paddingLeft: 12 });
    const cover = loadingCover();
    await pageFails();
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: "#303030" });
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: "#404040" });
    expect(screen.getByText("Retry")).toHaveStyle({ color: "#505050" });
    await renderTile(cover);
    expect(screen.getByRole("progressbar", { name: "Loading checkout" })).toHaveProp("color", "#202020");
    expect(screen.getByRole("progressbar", { name: "Loading checkout" }).parent).toHaveStyle({ backgroundColor: "#101010" });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    const { colors } = THEME;
    await renderTile(<CheckoutWebView01 {...fixtures.themeColours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: colors.onBackground.light });
    const cover = loadingCover();
    await pageFails();
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: colors.background.light });
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByText("Retry")).toHaveStyle({ color: colors.onAccent.light });
    await renderTile(cover);
    expect(screen.getByRole("progressbar", { name: "Loading checkout" })).toHaveProp("color", colors.accent.light);
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    const { colors } = THEME;
    await renderTile(<CheckoutWebView01 {...fixtures.badColours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: colors.background.light });
    const cover = loadingCover();
    await pageFails();
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Retry")).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(cover);
    expect(screen.getByRole("progressbar", { name: "Loading checkout" })).toHaveProp("color", colors.primary.light);
    expect(screen.getByRole("progressbar", { name: "Loading checkout" }).parent).toHaveStyle({ backgroundColor: colors.background.light });
  });

  test("a bad publish still draws the checkout, with the default words and spacing for what it got wrong", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.badLiveLayerValues} />);
    expect(drawnByTile()[0]).toHaveStyle({ marginBottom: 6 });
    expect(drawnByTile()[0]).not.toHaveStyle({ paddingLeft: -4 });
    const cover = loadingCover();
    await pageFails();
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toHaveTextContent("Retry");
    await renderTile(cover);
    expect(screen.getByRole("progressbar", { name: "Loading checkout" })).toBeOnTheScreen();
    await renderTile(<CheckoutWebView01 {...fixtures.badLiveLayerValues} url={null} />);
    expect(screen.getByText(EMPTY)).toBeOnTheScreen();
  });
});

describe("CheckoutWebView01, on web (the Tile preview)", () => {
  test("shows no web view: a short message and a button that opens the checkout in a new tab", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const user = userEvent.setup();
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    expect(screen.getByText(PREVIEW)).toHaveStyle({ color: "#707070", textAlign: "center" });
    const open = screen.getByRole("button", { name: "Open Checkout" });
    expect(open).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 8 });
    await user.press(open);
    expect(openURL).toHaveBeenCalledWith(checkoutUrl);
  });

  test("with no checkout, says the cart is empty, as on a phone", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    await renderTile(<CheckoutWebView01 {...fixtures.emptyCart} />);
    expect(screen.getByText(EMPTY)).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("the PM's preview words, and emptied or bad ones fall back", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    await renderTile(<CheckoutWebView01 {...fixtures.relabelled} />);
    expect(screen.getByText("Checkout runs in the app. Open it here to look at it.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Open in a New Tab" })).toBeOnTheScreen();
    await renderTile(<CheckoutWebView01 {...fixtures.wordsCleared} />);
    expect(screen.getByText(PREVIEW)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Open Checkout" })).toHaveTextContent("Open Checkout");
    await renderTile(<CheckoutWebView01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByText(PREVIEW)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Open Checkout" })).toBeOnTheScreen();
  });
});
