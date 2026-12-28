import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { Share } from "react-native";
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
let mockLoggedIn = false;
// sdk-shopify 0.28's wishlist sharing, as the screen sees it.
const mockSharing = {
  status: "ready",
  share: null as { url: string } | null,
  shareWishlist: jest.fn(async () => ({ url: "https://skandi-apparel.apptile.io/pages/wishlist?wishlistshare=2gs36rh2z-AbCdEfGhIjKl" })),
  stopSharing: jest.fn(async () => undefined),
};
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useFavoritesPage: () => mockPage,
  useWishlist: () => ({ ids: ["gid://shopify/Product/1"], toggle: jest.fn() }),
  useCart: () => ({ itemCount: 0 }),
  useQuickAdd: () => ({ add: jest.fn(), addingProductIds: [] }),
  useCustomer: () => ({ loggedIn: mockLoggedIn }),
  useWishlistShare: () => mockSharing,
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
  mockLoggedIn = false;
  mockSharing.share = null;
  mockSharing.shareWishlist.mockClear();
  mockSharing.stopSharing.mockClear();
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

  test("signed out: no Share", async () => {
    await renderTile(<Wishlist />);
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeOnTheScreen();
  });

  test("signed in with nothing saved: no Share", async () => {
    mockLoggedIn = true;
    mockPage = { ...mockPage, status: "empty", products: [] };
    await renderTile(<Wishlist />);
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeOnTheScreen();
  });

  test("signed in with something saved: Share publishes the list and opens the share sheet", async () => {
    const user = userEvent.setup();
    const shareSheet = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    mockLoggedIn = true;
    await renderTile(<Wishlist />);
    await user.press(screen.getByRole("button", { name: "Share" }));
    expect(mockSharing.shareWishlist).toHaveBeenCalledTimes(1);
    const url = "https://skandi-apparel.apptile.io/pages/wishlist?wishlistshare=2gs36rh2z-AbCdEfGhIjKl";
    expect(shareSheet).toHaveBeenCalledWith({ message: `My wishlist: ${url}`, url });
    // Not shared yet: no Stop sharing.
    expect(screen.queryByRole("button", { name: "Stop sharing" })).not.toBeOnTheScreen();
  });

  test("a shared list: the note and Stop sharing, which takes the link down", async () => {
    const user = userEvent.setup();
    mockLoggedIn = true;
    mockSharing.share = { url: "https://skandi-apparel.apptile.io/pages/wishlist?wishlistshare=2gs36rh2z-AbCdEfGhIjKl" };
    await renderTile(<Wishlist />);
    expect(screen.getByText("Anyone with your link can see this list.")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Stop sharing" }));
    expect(mockSharing.stopSharing).toHaveBeenCalledTimes(1);
  });

  test("nothing saved: the empty state, whose button goes Home", async () => {
    const user = userEvent.setup();
    mockPage = { ...mockPage, status: "empty", products: [] };
    await renderTile(<Wishlist />);
    await user.press(screen.getByRole("button", { name: "Explore Products" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", tabPage("Home"));
  });

  // fleet-lift-2 story 24 (RtS e0a2976): the header's menu button opens the menu once the Live Layer shows it. The
  // button's name is this test's own sentinel, never StoreHeader01's default words.
  test("the header's menu button opens the Collections tab", async () => {
    const user = userEvent.setup();
    const header = mockPublished["wishlist.tile1"];
    mockPublished["wishlist.tile1"] = { ...header, showMenu: true, menuLabel: "sentinel-menu" };
    try {
      await renderTile(<Wishlist />);
      await user.press(screen.getByRole("button", { name: "sentinel-menu" }));
      expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", tabPage("CollectionsList"));
    } finally {
      mockPublished["wishlist.tile1"] = header;
    }
  });
});
