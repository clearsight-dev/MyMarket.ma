import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { StackActions } from "@react-navigation/native";
import type { UseCheckoutPageOptions } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import { checkoutSheet } from "@/test/stand-ins/checkoutSheetKit";
import Checkout from "./index";

// Checkout on sdk-shopify's `useCheckoutPage` (0.15, "Way 1"): the screen's wiring, moved from
// `useCheckoutPage`. The order's events (purchase, Cart Assist) are the SDK's.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), dispatch: jest.fn(), canGoBack: () => true };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
let mockOptions: UseCheckoutPageOptions = {};
let mockUrl: string | null = null;
let mockCheckoutKit = false;
let mockCheckoutType: unknown;
jest.mock("@/config", () => {
  const config = jest.requireActual<Record<string, unknown>>("@/config");
  return Object.defineProperty({ ...config }, "CHECKOUT_KIT", { get: () => mockCheckoutKit });
});
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCheckoutPage: (options: UseCheckoutPageOptions) => {
    mockOptions = options;
    return { url: mockUrl, orderPlaced: jest.fn(), openedAt: 1 };
  },
}));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: (path: readonly string[]) => (path.join(".") === "settings.checkout.type" ? mockCheckoutType : undefined),
  useLLGroup: (_path: unknown, defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockUrl = null;
  mockCheckoutType = undefined;
  checkoutSheet.reset();
});

describe("Checkout, on sdk-shopify's useCheckoutPage", () => {
  test("the cart's checkout: no link or source of its own", async () => {
    await renderTile(<Checkout />);
    expect(mockOptions.checkoutUrl).toBeUndefined();
    expect(mockOptions.source).toBeUndefined();
  });

  test("the order placed: Order Confirmed replaces this page, told when checkout opened", async () => {
    await renderTile(<Checkout />);
    await act(async () => mockOptions.onOrderPlaced?.({ checkoutOpenedAt: 1234 }));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("OrderConfirmed", { checkoutOpenedAt: 1234 }));
  });
});

describe("Checkout, which checkout it shows", () => {
  const url = "https://shop.example.com/checkouts/cn/1";

  test("nothing published, CHECKOUT_KIT off: Shopify's page in a web view, and no sheet", async () => {
    mockCheckoutKit = false;
    mockUrl = url;
    await renderTile(<Checkout />);
    expect(screen.getByTestId("webview")).toHaveProp("source", { uri: url });
    expect(checkoutSheet.presented).toEqual([]);
  });

  test("nothing published, CHECKOUT_KIT on: Checkout Kit's sheet, and closing it without ordering goes back", async () => {
    mockCheckoutKit = true;
    mockUrl = url;
    await renderTile(<Checkout />);
    expect(checkoutSheet.presented).toEqual([url]);
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    await act(async () => checkoutSheet.emit("close"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(mockNav.dispatch).not.toHaveBeenCalled();
  });

  test("the published setting wins over CHECKOUT_KIT, both ways", async () => {
    mockUrl = url;
    mockCheckoutKit = false;
    mockCheckoutType = "kit";
    const kit = await renderTile(<Checkout />);
    expect(checkoutSheet.presented).toEqual([url]);
    await kit.unmount();
    checkoutSheet.reset();
    mockCheckoutKit = true;
    mockCheckoutType = "web";
    await renderTile(<Checkout />);
    expect(screen.getByTestId("webview")).toBeOnTheScreen();
    expect(checkoutSheet.presented).toEqual([]);
  });

  test("a publish while checkout is open doesn't swap it", async () => {
    mockUrl = url;
    mockCheckoutType = "kit";
    const page = await renderTile(<Checkout />);
    mockCheckoutType = "web";
    await page.rerender(<Checkout />);
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    expect(checkoutSheet.presented).toEqual([url]);
  });
});
