import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StackActions } from "@react-navigation/native";
import { renderTile } from "@/test/renderTile";
import OrderConfirmed from "./index";
import { tabPage } from "@/navigation/tabPage";

// Order Confirmed on sdk-shopify's `useOrderConfirmation` (0.15, "Way 1"), moved from
// `useOrderConfirmedPage`: the number and email are the SDK's; the way back is this screen's.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { dispatch: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: { checkoutOpenedAt: 1234 } }),
  useFocusEffect: jest.fn(),
}));
let mockOpenedAt: number | undefined;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useOrderConfirmation: (openedAt: number) => {
    mockOpenedAt = openedAt;
    return { orderNumber: "1042", email: "jess@example.com" };
  },
}));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLLGroup: (_path: unknown, defaults: object) => defaults,
}));

beforeEach(() => {
  jest.clearAllMocks();
});

describe("Order Confirmed, on sdk-shopify's useOrderConfirmation", () => {
  test("the order placed since checkout opened: its number and the email", async () => {
    await renderTile(<OrderConfirmed />);
    expect(mockOpenedAt).toBe(1234);
    expect(screen.getByText(/1042/)).toBeOnTheScreen();
    expect(screen.getByText(/jess@example.com/)).toBeOnTheScreen();
  });

  test("Continue Shopping goes back to Home, dropping the pages under this one", async () => {
    const user = userEvent.setup();
    await renderTile(<OrderConfirmed />);
    await user.press(screen.getByRole("button", { name: /Continue Shopping/i }));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.popTo("Tabs", tabPage("Home")));
  });
});
