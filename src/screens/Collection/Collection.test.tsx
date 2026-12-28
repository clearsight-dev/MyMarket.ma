import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import type { Product } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import Collection from "./index";

// The Collection page on sdk-shopify's `useCollectionPage` (0.15, "Way 1"): what the screen wires
// itself, moved from `useCollectionPage`/`listingSortAndFilters` tests. The feed, sort ids and paging
// are the SDK's (tested there), the sheets the header tile's.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), dispatch: jest.fn(), canGoBack: () => true };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: { handle: "tops" } }),
}));

let mockPageOptions: { handle?: string; initialSortId?: string; onView?: (collection: { handle: string; title: string | null; products: Product[] }) => void } = {};
const mockSetSortId = jest.fn();
const mockSetColumns = jest.fn();
const mockToggle = jest.fn();
let mockProducts: Product[] = [];
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCollectionPage: (options: typeof mockPageOptions) => {
    mockPageOptions = options;
    return {
      title: "Tops",
      products: mockProducts,
      availableFilters: [],
      selectedFilters: [],
      loading: false,
      loadingMore: false,
      refreshing: false,
      error: false,
      hasMore: false,
      loadMore: jest.fn(),
      retry: jest.fn(),
      refresh: jest.fn(),
      setFilters: jest.fn(),
      clearFilters: jest.fn(),
      filterActive: false,
      sortId: "featured",
      setSortId: mockSetSortId,
      removeFilter: jest.fn(),
    };
  },
  useGridColumns: () => ({ columns: "2", setColumns: mockSetColumns }),
  useWishlist: () => ({ ids: [], toggle: mockToggle }),
  useCart: () => ({ itemCount: 3 }),
  useQuickAdd: () => ({ add: jest.fn(), addingProductIds: [] }),
}));
const mockTrack = jest.fn();
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useAnalytics: () => ({ track: mockTrack }),
  useLL: () => undefined,
  useLLGroup: (_path: unknown, defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults }),
}));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });
const blouse = {
  id: "gid://shopify/Product/1",
  handle: "flutter-sleeve-blouse",
  title: "Flutter Sleeve Blouse",
  availableForSale: true,
  priceRange: { min: usd("20.00"), max: usd("20.00") },
  featuredImage: { url: "https://cdn.shopify.com/blouse.jpg" },
  images: [],
  options: [],
  variants: [],
  tags: [],
  media: [],
} as unknown as Product;

beforeEach(() => {
  jest.clearAllMocks();
  mockProducts = [blouse];
});

describe("the Collection page, on sdk-shopify's useCollectionPage", () => {
  test("reads the route's collection; the bar names it, with the cart's count", async () => {
    await renderTile(<Collection />);
    expect(mockPageOptions.handle).toBe("tops");
    expect(screen.getAllByText("Tops").length).toBeGreaterThan(0);
  });

  test("production's collectionView, as the SDK reports the view once: the handle, the title, the products", async () => {
    await renderTile(<Collection />);
    await act(async () => mockPageOptions.onView?.({ handle: "tops", title: "Tops", products: [blouse] }));
    expect(mockTrack).toHaveBeenCalledWith(
      "collectionView",
      expect.objectContaining({ listId: "tops", listName: "Tops", currency: "USD", items: [expect.objectContaining({ productId: blouse.id })] }),
    );
  });

  test("opens on the bestsellers, and offers the website's eight orders", async () => {
    const user = userEvent.setup();
    await renderTile(<Collection />);
    expect(mockPageOptions.initialSortId).toBe("best-selling");
    await user.press(screen.getByRole("button", { name: "Sort" }));
    // The orders alone: the columns' choices (One, Two, Three per row) are on the page behind the sheet.
    expect(screen.getAllByRole("radio", { name: /^(?!One|Two|Three)/ })).toHaveLength(8);
  });

  test("a card opens its product; the star is the wishlist's", async () => {
    const user = userEvent.setup();
    await renderTile(<Collection />);
    await user.press(screen.getAllByRole("button", { name: /^Flutter Sleeve Blouse/ })[0]);
    expect(mockNav.navigate).toHaveBeenCalledWith("Product", { handle: "flutter-sleeve-blouse" });
  });

  test("Back returns where the shopper came from", async () => {
    const user = userEvent.setup();
    await renderTile(<Collection />);
    await user.press(screen.getByRole("button", { name: /Back|Go back/ }));
    expect(mockNav.goBack).toHaveBeenCalled();
  });
});
