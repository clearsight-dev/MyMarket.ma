import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { fireEvent, act, screen, userEvent } from "@testing-library/react-native";
import type { OrderDetails, OrderState } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import Order from "./index";

// One order on sdk-shopify's `useOrder` (0.15, "Way 1"): the screen's wiring, moved from `useOrderPage`.
// Buy again's rules and its alerts are the SDK's (`orders.test.mjs`).

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => false };
let mockParams: { id: string; name?: string; url?: string };
let mockFocusEffects: unknown[] = [];
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
  useIsFocused: () => true,
  useFocusEffect: (effect: unknown) => {
    mockFocusEffects.push(effect);
  },
}));
let mockId: string | undefined;
let mockOptions: { onBoughtAgain?: (result: { added: number; skipped: number }) => void } = {};
let mockOrder: Partial<OrderState> = {};
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useOrder: (id: string, options: typeof mockOptions) => {
    mockId = id;
    mockOptions = options;
    return mockOrder;
  },
  useCart: () => ({ itemCount: 2 }),
  useCustomer: () => ({ loggedIn: false, getAccessToken: async () => null }),
}));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (_path: unknown, defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults }),
}));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });
const ORDER = {
  id: "gid://shopify/Order/1",
  name: "#1042",
  processedAt: "2026-10-05T15:00:00Z",
  progress: "fulfilled",
  cancelledAt: null,
  statusPageUrl: null,
  totalPrice: usd("58.00"),
  itemCount: 1,
  lineItems: [{ title: "Wrap Dress", variantTitle: "M", quantity: 1, imageUrl: null, unitPrice: usd("58.00"), totalPrice: usd("58.00"), variantId: "v1" }],
  subtotal: usd("58.00"),
  totalShipping: usd("0.00"),
  totalTax: null,
  totalDiscount: null,
  totalRefunded: null,
  discountCodes: [],
} as unknown as OrderDetails;

beforeEach(() => {
  jest.clearAllMocks();
  mockFocusEffects = [];
  mockParams = { id: "gid://shopify/Order/1" };
  mockOrder = { order: ORDER, status: "ready", buyingAgain: false, buyAgain: jest.fn(async () => ({ added: 1, skipped: 0 })), viewed: jest.fn() };
});

describe("one order, on sdk-shopify's useOrder", () => {
  test("the route's order, read again on each visit; its name, items and total", async () => {
    await renderTile(<Order />);
    expect(mockId).toBe("gid://shopify/Order/1");
    expect(mockFocusEffects).toContain(mockOrder.viewed);
    expect(screen.getAllByText(/1042/).length).toBeGreaterThan(0);
    expect(screen.getByText("Wrap Dress")).toBeOnTheScreen();
    expect(screen.getAllByText("$58.00").length).toBeGreaterThan(0);
  });

  test("Buy again is the SDK's; once anything went in, the cart opens", async () => {
    const user = userEvent.setup();
    await renderTile(<Order />);
    await user.press(screen.getByRole("button", { name: /Buy again/i }));
    expect(mockOrder.buyAgain).toHaveBeenCalledTimes(1);
    await act(async () => mockOptions.onBoughtAgain?.({ added: 1, skipped: 0 }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Cart");
  });

  test("the first load and its error are the status card's; the other tiles wait for the order", async () => {
    mockOrder = { ...mockOrder, order: null, status: "failed" };
    await renderTile(<Order />);
    expect(screen.queryByText("Wrap Dress")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Buy again/i })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /Retry|Try again/i })).toBeOnTheScreen();
  });

  test("Back with nothing behind goes to Order History", async () => {
    const user = userEvent.setup();
    await renderTile(<Order />);
    await user.press(screen.getByRole("button", { name: /Back|Go back/ }));
    expect(mockNav.navigate).toHaveBeenCalledWith("OrderHistory");
  });

  test("an order with Shopify's page shows that page in the app, with Track order under it", async () => {
    const user = userEvent.setup();
    mockParams = { id: "gid://shopify/Order/1", name: "#1042", url: "https://shopify.com/1/account/orders/1" };
    await renderTile(<Order />);
    expect(screen.getByText("#1042")).toBeOnTheScreen();
    expect(screen.queryByText("Wrap Dress")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Buy again/i })).not.toBeOnTheScreen();
    // Not before the page has loaded.
    expect(screen.queryByRole("button", { name: "Track order" })).not.toBeOnTheScreen();
    await fireEvent(screen.getByTestId("webview", { includeHiddenElements: true }), "load", { nativeEvent: { url: mockParams.url, title: "" } });
    await user.press(screen.getByRole("button", { name: "Track order" }));
    // No delivery yet: says so and stays.
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });

  test("a link into the app can't show another site's page as the order's", async () => {
    mockParams = { id: "gid://shopify/Order/1", url: "https://example.org/fake" };
    await renderTile(<Order />);
    expect(screen.getByText("Wrap Dress")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Track order" })).not.toBeOnTheScreen();
  });
});
