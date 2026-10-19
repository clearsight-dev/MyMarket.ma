import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import type { AuctionWinRow, ItemsYouWonPage, UseItemsYouWonPageOptions } from "@tiledev/sdk-apptile-live-selling";
import type { Product } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import ItemsYouWon from "./index";

// Items You Won on sdk-apptile-live-selling's `useItemsYouWonPage` (0.11, "Way 1"): the screen's
// wiring, moved from `useItemsYouWonPage` (its states and checkout are the SDK's).

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useFocusEffect: jest.fn(),
}));
let mockOptions: UseItemsYouWonPageOptions = { signedIn: false };
let mockPage: ItemsYouWonPage<Product>;
jest.mock("@tiledev/sdk-apptile-live-selling", () => ({
  ...jest.requireActual<Record<string, unknown>>("../../test/stand-ins/liveSelling"),
  useItemsYouWonPage: (options: UseItemsYouWonPageOptions) => {
    mockOptions = options;
    return mockPage;
  },
}));
const mockSignInStart = jest.fn();
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCustomer: () => ({ loggedIn: true, restoring: false }),
  useSignIn: () => ({ start: mockSignInStart, signingIn: false, failed: false }),
}));
const mockTrack = jest.fn();
const mockShowToast = jest.fn();
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "itemsYouWon.tile1": {"icon": "trophy-outline", "title": "", "message": "Sign in to see the items you've won.", "actionLabel": "Sign In", "circleColor": "transparent", "iconColor": "colors.control", "iconSize": 48, "buttonRadius": 24},
  "itemsYouWon.tile2": {"icon": "trophy-outline", "title": "", "message": "There are currently no items you've won!", "actionLabel": "Continue Shopping", "circleColor": "transparent", "iconColor": "colors.control", "iconSize": 48, "buttonRadius": 24},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useAnalytics: () => ({ track: mockTrack }),
  showToast: (...args: unknown[]) => mockShowToast(...args),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

const ROW = {
  id: "0",
  product: { id: "gid://shopify/Product/9", title: "Gold Hoops", price: "40.00", currencyCode: "USD", imageUrl: null, variants: [], storeProductId: "9", raw: { handle: "gold-hoops" } },
  variant: { id: "gid://shopify/ProductVariant/90", title: "Default Title", price: "40.00" },
  winningBid: 25,
  isGiveaway: false,
  discountCode: null,
  imageUrl: null,
  item: {},
} as unknown as AuctionWinRow<Product>;

beforeEach(() => {
  jest.clearAllMocks();
  mockPage = {
    status: "ready",
    rows: [ROW],
    total: { amount: "25.00", currencyCode: "USD" },
    refreshing: false,
    refresh: jest.fn(),
    viewed: jest.fn(),
    checkout: jest.fn(),
    checkingOut: false,
  };
});

describe("Items You Won, on sdk-apptile-live-selling's useItemsYouWonPage", () => {
  test("the session goes to the SDK; the wins and their total show", async () => {
    await renderTile(<ItemsYouWon />);
    expect(mockOptions.signedIn).toBe(true);
    expect(screen.getByText("Gold Hoops")).toBeOnTheScreen();
    expect(screen.getAllByText(/\$25\.00/).length).toBeGreaterThan(0);
  });

  test("Checkout is the SDK's; its start is production's initiateCheckout with source auctionWins, and the wins' own link opens", async () => {
    const user = userEvent.setup();
    await renderTile(<ItemsYouWon />);
    await user.press(screen.getByRole("button", { name: /^Checkout/ }));
    expect(mockPage.checkout).toHaveBeenCalledTimes(1);
    await act(async () => mockOptions.onCheckoutStarted?.({ totalItems: 1, totalValue: 25, currency: "USD" }));
    expect(mockTrack).toHaveBeenCalledWith("initiateCheckout", { totalItems: 1, totalValue: 25, currency: "USD", source: "auctionWins" });
    await act(async () => mockOptions.onCheckoutReady?.({ checkoutUrl: "https://shop/wins/1" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Checkout", { checkoutUrl: "https://shop/wins/1", source: "auctionWins" });
    await act(async () => mockOptions.onCheckoutFailed?.("Could not start checkout. Please try again."));
    expect(mockShowToast).toHaveBeenCalledWith("Could not start checkout. Please try again.", "error");
  });

  test("a win opens its product, by the Shopify product the adapter carried", async () => {
    const user = userEvent.setup();
    await renderTile(<ItemsYouWon />);
    await user.press(screen.getAllByRole("button", { name: /Gold Hoops/ })[0]);
    expect(mockNav.navigate).toHaveBeenCalledWith("Product", { handle: "gold-hoops" });
  });

  test("signed out: the prompt, whose button signs in", async () => {
    const user = userEvent.setup();
    mockPage = { ...mockPage, status: "signedOut", rows: [] };
    await renderTile(<ItemsYouWon />);
    await user.press(screen.getByRole("button", { name: "Sign In" }));
    expect(mockSignInStart).toHaveBeenCalledTimes(1);
  });
});
