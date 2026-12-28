import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import type { OrdersState, OrderSummary } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import OrderHistory from "./index";
import { tabPage } from "@/navigation/tabPage";

// Order History on sdk-shopify's `useOrders` (0.15, "Way 1"): the screen's wiring.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true };
let mockFocusEffects: unknown[] = [];
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useIsFocused: () => true,
  useFocusEffect: (effect: unknown) => {
    mockFocusEffects.push(effect);
  },
}));
let mockOrders: Partial<OrdersState>;
const mockSignInStart = jest.fn();
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useOrders: () => mockOrders,
  useCustomer: () => ({ loggedIn: false }),
  useSignIn: () => ({ start: mockSignInStart, signingIn: false, failed: false }),
}));
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "orderHistory.tile1": {"title": "Order History", "showCart": false},
  "orderHistory.tile2": {"icon": "log-in-outline", "title": "Sign in to view your orders", "message": "Your order history will appear here once you sign in.", "actionLabel": "Sign In"},
  "orderHistory.tile3": {"icon": "cube-outline", "title": "No orders yet", "message": "When you place an order, it will show up here.", "actionLabel": "Start Shopping"},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

const ORDER = {
  id: "gid://shopify/Order/1", name: "#1042", processedAt: "2026-10-05T15:00:00Z", progress: "confirmed", cancelledAt: null,
  totalPrice: { amount: "58.00", currencyCode: "USD" }, itemCount: 1, statusPageUrl: null,
} as OrderSummary;

beforeEach(() => {
  jest.clearAllMocks();
  mockFocusEffects = [];
  mockOrders = { orders: [ORDER], status: "ready", loadingMore: false, refreshing: false, loadMore: jest.fn(), pullToRefresh: jest.fn(), viewed: jest.fn() };
});

describe("Order History, on sdk-shopify's useOrders", () => {
  test("read again on each visit; a row opens that order", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderHistory />);
    expect(mockFocusEffects).toContain(mockOrders.viewed);
    await user.press(screen.getByRole("button", { name: /1042/ }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Order", { id: "gid://shopify/Order/1", name: "#1042", url: undefined });
  });

  test("signed out: the prompt, which signs in", async () => {
    const user = userEvent.setup();
    mockOrders = { ...mockOrders, orders: [], status: "signedOut" };
    await renderTile(<OrderHistory />);
    await user.press(screen.getByRole("button", { name: "Sign In" }));
    expect(mockSignInStart).toHaveBeenCalledTimes(1);
  });

  test("no orders: the empty state, whose button goes shopping", async () => {
    const user = userEvent.setup();
    mockOrders = { ...mockOrders, orders: [], status: "empty" };
    await renderTile(<OrderHistory />);
    await user.press(screen.getByRole("button", { name: "Start Shopping" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", tabPage("Home"));
  });
});
