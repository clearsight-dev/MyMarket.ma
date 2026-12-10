import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act } from "@testing-library/react-native";
import { StackActions } from "@react-navigation/native";
import type { UseCheckoutPageOptions } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import { checkoutSheet } from "@/test/stand-ins/checkoutSheetKit";
import Checkout from "./index";

// Checkout on sdk-shopify's `useCheckoutPage` (0.15, "Way 1"): the screen's wiring, moved from
// `useCheckoutPage`. The order's events (purchase, streamPurchase, Cart Assist) are the SDK's.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), dispatch: jest.fn(), canGoBack: () => true };
let mockParams: Record<string, unknown> | undefined;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));
let mockOptions: UseCheckoutPageOptions = {};
let mockUrl: string | null = null;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCheckoutPage: (options: UseCheckoutPageOptions) => {
    mockOptions = options;
    return { url: mockUrl, orderPlaced: jest.fn(), openedAt: 1 };
  },
}));
const mockRaiseBubbleLayer = jest.fn();
jest.mock("@/core/providers/BubbleLayer", () => ({ raiseBubbleLayer: () => mockRaiseBubbleLayer() }));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (_path: unknown, defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = undefined;
  mockUrl = null;
  checkoutSheet.reset();
});

describe("Checkout, on sdk-shopify's useCheckoutPage", () => {
  test("the cart's checkout: no link of its own", async () => {
    await renderTile(<Checkout />);
    expect(mockOptions.checkoutUrl).toBeUndefined();
  });

  test("the wins' checkout: their own link and source", async () => {
    mockParams = { checkoutUrl: "https://shop/wins/1", source: "auctionWins" };
    await renderTile(<Checkout />);
    expect(mockOptions).toMatchObject({ checkoutUrl: "https://shop/wins/1", source: "auctionWins" });
  });

  test("the order placed: Order Confirmed replaces this page, told when checkout opened", async () => {
    await renderTile(<Checkout />);
    await act(async () => mockOptions.onOrderPlaced?.({ checkoutOpenedAt: 1234 }));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("OrderConfirmed", { checkoutOpenedAt: 1234 }));
  });
});

describe("Checkout, in Shopify's Checkout Kit", () => {
  test("opens the checkout in Checkout Kit's sheet, and closing it without ordering goes back", async () => {
    mockUrl = "https://shop.example.com/checkouts/cn/1";
    await renderTile(<Checkout />);
    expect(checkoutSheet.presented).toEqual(["https://shop.example.com/checkouts/cn/1"]);
    await act(async () => checkoutSheet.emit("close"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(mockNav.dispatch).not.toHaveBeenCalled();
  });

  test("puts the show's bubble back above the sheet once it is up", async () => {
    mockUrl = "https://shop.example.com/checkouts/cn/1";
    await renderTile(<Checkout />);
    expect(mockRaiseBubbleLayer).toHaveBeenCalledTimes(1);
  });
});
