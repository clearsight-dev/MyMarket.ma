import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo, Linking, Platform } from "react-native";
import { THEME } from "@/core/providers";
import { checkoutSheet } from "@/test/stand-ins/checkoutSheetKit";
import { drawnByTile, renderTile, spinners } from "@/test/renderTile";
import { auctionCheckoutUrl, checkoutUrl, fixtures } from "./fixtures";
import CheckoutWebView01 from "./index";

/*
 * On a phone the checkout is Shopify's Checkout Kit, a native sheet: here it's the stand-in sheet
 * (src/test/stand-ins/checkoutSheetKit.ts), which records what was presented and closed, and fires
 * Checkout Kit's events as the native sheet would.
 */

const EMPTY = "Your cart is empty.";
const ERROR = "Couldn't load checkout. Check your connection and try again.";
const PREVIEW = "Checkout opens inside the app on a phone. Here it opens in a new tab, and the preview can't see the order being placed.";

/** Checkout Kit says something, as the native sheet would. */
async function sheetSays(event: "completed" | "close" | "error", payload?: unknown) {
  await act(async () => checkoutSheet.emit(event, payload));
}

/** Checkout Kit's error for a checkout it can't show; `recoverable` ones it recovers from itself. */
const unavailable = (recoverable: boolean) => ({ message: "Checkout is unavailable", code: "unknown", recoverable });

/** The cover drawn under the open sheet: a spinner, named for screen readers. */
const cover = (name = "Loading checkout") => screen.getByRole("progressbar", { name });

beforeEach(() => {
  checkoutSheet.reset();
});

afterEach(() => {
  // React Native's own stand-ins for AccessibilityInfo and Linking are mocks already, so a spy on them keeps their calls.
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

describe("CheckoutWebView01, the checkout", () => {
  test("opens Shopify's checkout in Checkout Kit's sheet, over a cover in the background colour with a spinner", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    expect(checkoutSheet.presented).toEqual([checkoutUrl]);
    expect(drawnByTile()[0]).toHaveStyle({ flex: 1, backgroundColor: THEME.colors.background.light });
    expect(cover()).toHaveProp("color", THEME.colors.primary.light);
    expect(cover().parent).toHaveStyle({ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: THEME.colors.background.light });
    for (const event of ["completed", "close", "error"]) expect(checkoutSheet.listenerCount(event)).toBe(1);
    expect(screen.queryByText(EMPTY)).not.toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("draws nothing while hidden, and opens no sheet", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    expect(checkoutSheet.presented).toEqual([]);
  });

  test("says each time the sheet goes up, after it is presented (Retry puts it up again)", async () => {
    const user = userEvent.setup();
    const shownWith: string[][] = [];
    const onPresented = jest.fn(() => shownWith.push([...checkoutSheet.presented]));
    await renderTile(<CheckoutWebView01 {...fixtures.open} onPresented={onPresented} />);
    expect(shownWith).toEqual([[checkoutUrl]]);

    await sheetSays("error", unavailable(false));
    expect(onPresented).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole("button", { name: "Retry" }));
    expect(shownWith).toEqual([[checkoutUrl], [checkoutUrl, checkoutUrl]]);
  });
});

describe("CheckoutWebView01, an empty cart", () => {
  test("with no checkout, says the cart is empty in production's words, centred, and opens no sheet", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.emptyCart} />);
    const message = screen.getByText(EMPTY);
    expect(message).toHaveStyle({ fontSize: 14, color: "#707070", textAlign: "center" });
    expect(message.parent).toHaveStyle({ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 });
    expect(checkoutSheet.presented).toEqual([]);
    expect(spinners()).toHaveLength(0);
  });

  test("a blank address is no checkout either", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.blankAddress} />);
    expect(screen.getByText(EMPTY)).toBeOnTheScreen();
    expect(checkoutSheet.presented).toEqual([]);
  });

  test("the PM's words replace the message, and emptied ones fall back", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.relabelled} url={null} />);
    expect(screen.getByText("Nothing to check out yet.")).toBeOnTheScreen();
    await renderTile(<CheckoutWebView01 {...fixtures.wordsCleared} url={null} />);
    expect(screen.getByText(EMPTY)).toBeOnTheScreen();
  });

  test("the cart emptying while the sheet is open (a reservation ran out) closes the sheet and says the cart is empty", async () => {
    const onClose = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onClose={onClose} />);
    await screen.rerender(<CheckoutWebView01 {...fixtures.open} url={null} onClose={onClose} />);
    expect(checkoutSheet.dismissed).toBe(1);
    expect(screen.getByText(EMPTY)).toBeOnTheScreen();
    expect(checkoutSheet.listenerCount("close")).toBe(0);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("CheckoutWebView01, the order", () => {
  test("Checkout Kit's `completed` closes the sheet and tells the page, with the checkout's address", async () => {
    const onOrderPlaced = jest.fn();
    const onClose = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} onClose={onClose} />);
    await sheetSays("completed", { orderDetails: { id: "gid://shopify/OrderIdentity/1" } });
    expect(checkoutSheet.dismissed).toBe(1);
    expect(onOrderPlaced).toHaveBeenCalledTimes(1);
    expect(onOrderPlaced).toHaveBeenCalledWith(checkoutUrl);
    // The sheet closing after the order isn't the shopper leaving.
    await sheetSays("close");
    expect(onClose).not.toHaveBeenCalled();
  });

  test("tells the page once, however many times Checkout Kit says it", async () => {
    const onOrderPlaced = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} />);
    await sheetSays("completed");
    await sheetSays("completed");
    expect(onOrderPlaced).toHaveBeenCalledTimes(1);
  });

  test("a new checkout (an auction win's) opens its own sheet, and its order is told too", async () => {
    const onOrderPlaced = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} />);
    await sheetSays("completed");
    await screen.rerender(<CheckoutWebView01 {...fixtures.open} url={auctionCheckoutUrl} onOrderPlaced={onOrderPlaced} />);
    expect(checkoutSheet.presented).toEqual([checkoutUrl, auctionCheckoutUrl]);
    await sheetSays("completed");
    expect(onOrderPlaced).toHaveBeenNthCalledWith(2, auctionCheckoutUrl);
  });
});

describe("CheckoutWebView01, closing the sheet", () => {
  test("the shopper closing it tells the page, which goes back; the tile doesn't close it again", async () => {
    const onClose = jest.fn();
    const onOrderPlaced = jest.fn();
    await renderTile(<CheckoutWebView01 {...fixtures.open} onOrderPlaced={onOrderPlaced} onClose={onClose} />);
    await sheetSays("close");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(checkoutSheet.dismissed).toBe(0);
    expect(onOrderPlaced).not.toHaveBeenCalled();
  });

  test("with no `onClose`, the tile offers Open Checkout, which opens it again", async () => {
    const user = userEvent.setup();
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    await sheetSays("close");
    const open = screen.getByRole("button", { name: "Open Checkout" });
    expect(open).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 8 });
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    await user.press(open);
    expect(checkoutSheet.presented).toEqual([checkoutUrl, checkoutUrl]);
    expect(cover()).toBeOnTheScreen();
  });

  test("the tile going away while the sheet is open closes the sheet and stops listening", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    await act(async () => screen.unmount());
    expect(checkoutSheet.dismissed).toBe(1);
    for (const event of ["completed", "close", "error"]) expect(checkoutSheet.listenerCount(event)).toBe(0);
  });
});

describe("CheckoutWebView01, when the checkout can't load", () => {
  test("an error Checkout Kit recovers from itself leaves its sheet open", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    await sheetSays("error", unavailable(true));
    expect(checkoutSheet.dismissed).toBe(0);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(cover()).toBeOnTheScreen();
  });

  test("any other closes the sheet and says so (and tells VoiceOver), and Retry opens the checkout again", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const user = userEvent.setup();
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    await sheetSays("error", unavailable(false));
    expect(checkoutSheet.dismissed).toBe(1);
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: "#707070", fontSize: 14 });
    expect(announce).toHaveBeenCalledWith(ERROR);
    expect(spinners()).toHaveLength(0);
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 8 });
    expect(screen.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });

    await user.press(retry);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(checkoutSheet.presented).toEqual([checkoutUrl, checkoutUrl]);
    expect(cover()).toBeOnTheScreen();
  });

  test("a new checkout clears the error and opens that checkout", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    await sheetSays("error", unavailable(false));
    await screen.rerender(<CheckoutWebView01 {...fixtures.open} url={auctionCheckoutUrl} />);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(checkoutSheet.presented.at(-1)).toBe(auctionCheckoutUrl);
  });

  test("the PM's error, Retry and spinner words, and emptied ones fall back", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.relabelled} />);
    expect(cover("Opening checkout")).toBeOnTheScreen();
    await sheetSays("error", unavailable(false));
    expect(screen.getByRole("alert", { name: "No connection right now." })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try Again" })).toHaveTextContent("Try Again");

    checkoutSheet.reset();
    await renderTile(<CheckoutWebView01 {...fixtures.wordsCleared} />);
    expect(cover("Loading checkout")).toBeOnTheScreen();
    await sheetSays("error", unavailable(false));
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toHaveTextContent("Retry");
  });
});

describe("CheckoutWebView01, the PM's look and a bad publish", () => {
  test("the PM can colour the background, spinner, messages and button, and space the tile", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.pmLook} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: "#101010", marginTop: 8, paddingLeft: 12 });
    expect(cover()).toHaveProp("color", "#202020");
    expect(cover().parent).toHaveStyle({ backgroundColor: "#101010" });
    await sheetSays("error", unavailable(false));
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: "#303030" });
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: "#404040" });
    expect(screen.getByText("Retry")).toHaveStyle({ color: "#505050" });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    const { colors } = THEME;
    await renderTile(<CheckoutWebView01 {...fixtures.themeColours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(cover()).toHaveProp("color", colors.accent.light);
    await sheetSays("error", unavailable(false));
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: colors.background.light });
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByText("Retry")).toHaveStyle({ color: colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    const { colors } = THEME;
    await renderTile(<CheckoutWebView01 {...fixtures.badColours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: colors.background.light });
    expect(cover()).toHaveProp("color", colors.primary.light);
    expect(cover().parent).toHaveStyle({ backgroundColor: colors.background.light });
    await sheetSays("error", unavailable(false));
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Retry")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("a bad publish still opens the checkout, with the default words and spacing for what it got wrong", async () => {
    await renderTile(<CheckoutWebView01 {...fixtures.badLiveLayerValues} />);
    expect(checkoutSheet.presented).toEqual([checkoutUrl]);
    expect(drawnByTile()[0]).toHaveStyle({ marginBottom: 6 });
    expect(drawnByTile()[0]).not.toHaveStyle({ paddingLeft: -4 });
    expect(cover()).toBeOnTheScreen();
    await sheetSays("error", unavailable(false));
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toHaveTextContent("Retry");
    await renderTile(<CheckoutWebView01 {...fixtures.badLiveLayerValues} url={null} />);
    expect(screen.getByText(EMPTY)).toBeOnTheScreen();
  });
});

describe("CheckoutWebView01, on web (the Tile preview)", () => {
  test("opens no sheet: a short message and a button that opens the checkout in a new tab", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue();
    const user = userEvent.setup();
    await renderTile(<CheckoutWebView01 {...fixtures.open} />);
    expect(checkoutSheet.presented).toEqual([]);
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
