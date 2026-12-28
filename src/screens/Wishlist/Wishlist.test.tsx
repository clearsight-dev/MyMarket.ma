import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import type { FavoritesPage, Product } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import Wishlist from "./index";
import { tabPage } from "@/navigation/tabPage";

// The Wishlist tab (the D2C base's Favorites, 2026-10-26) on sdk-shopify's `useFavoritesPage` (0.15, "Way 1"): the screen's wiring.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn() };
let mockFocusEffects: unknown[] = [];
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useFocusEffect: (effect: unknown) => {
    mockFocusEffects.push(effect);
  },
}));
let mockPage: FavoritesPage;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useFavoritesPage: () => mockPage,
  useWishlist: () => ({ ids: ["gid://shopify/Product/1"], toggle: jest.fn() }),
  useCart: () => ({ itemCount: 0 }),
  useQuickAdd: () => ({ add: jest.fn(), addingProductIds: [] }),
}));
jest.mock("@tiledev/sdk-tile-notification", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-tile-notification"),
  useUnreadNotificationCount: () => 0,
}));
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "wishlist.tile4": {"title": "Your wishlist is empty.", "message": "Tap the heart on a product you like, and it will show up in the list here!", "actionLabel": "Explore Products"},
  "wishlist.tile3": {"title": "Wishlist", "countLabel": "{count} saved"},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });
const BLOUSE = {
  id: "gid://shopify/Product/1", handle: "flutter-sleeve-blouse", title: "Flutter Sleeve Blouse", availableForSale: true,
  priceRange: { min: usd("20.00"), max: usd("20.00") }, featuredImage: null, images: [], options: [], variants: [], tags: [], media: [],
} as unknown as Product;

beforeEach(() => {
  jest.clearAllMocks();
  mockFocusEffects = [];
  mockPage = { status: "ready", products: [BLOUSE], goneIds: [], retry: jest.fn(), viewed: jest.fn() };
});

describe("Wishlist, on sdk-shopify's useFavoritesPage", () => {
  test("fills in what's missing on each visit; a card opens its product; the heading counts them", async () => {
    const user = userEvent.setup();
    await renderTile(<Wishlist />);
    expect(mockFocusEffects).toContain(mockPage.viewed);
    expect(screen.getByText("1 saved")).toBeOnTheScreen();
    await user.press(screen.getAllByRole("button", { name: /^Flutter Sleeve Blouse/ })[0]);
    expect(mockNav.navigate).toHaveBeenCalledWith("Product", { handle: "flutter-sleeve-blouse" });
  });

  test("nothing saved: the empty state, whose button goes Home", async () => {
    const user = userEvent.setup();
    mockPage = { ...mockPage, status: "empty", products: [] };
    await renderTile(<Wishlist />);
    await user.press(screen.getByRole("button", { name: "Explore Products" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", tabPage("Home"));
  });
});
