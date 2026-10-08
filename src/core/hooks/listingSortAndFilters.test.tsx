import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { forgetGridColumns } from "@/core/gridColumns";
import { useCollectionTab } from "./useCollectionTab";
import { useSearchPage } from "./useSearchPage";

// Jest lets a mock factory read only names that start with "mock".
const mockSetFilters = jest.fn();
/** What each feed was last asked for: the sort especially. */
let mockCollectionOptions: { sort?: unknown } = {};
let mockSearchOptions: { sort?: unknown } = {};
let mockSelected: string[] = [];
const feed = () => ({
  products: [],
  title: "Dresses",
  loading: false,
  loadingMore: false,
  error: null,
  hasMore: false,
  availableFilters: [],
  selectedFilters: mockSelected,
  filterActive: mockSelected.length > 0,
  setFilters: mockSetFilters,
  loadMore: jest.fn(),
  retry: jest.fn(),
  refresh: jest.fn(),
  totalCount: 0,
});
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCollectionProducts: (options: { sort?: unknown; handle?: string | null }) => {
    if (options.handle !== null) mockCollectionOptions = options;
    return feed();
  },
  useSearch: (term: string, options: { sort?: unknown }) => {
    mockSearchOptions = options;
    return { ...feed(), query: term };
  },
  useWishlist: () => ({ ids: [], toggle: jest.fn() }),
  useCart: () => ({ itemCount: 0, addLine: jest.fn() }),
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true }),
  useRoute: () => ({ key: "Search-1", name: "Search", params: { query: "linen" } }),
}));
jest.mock("./useQuickAdd", () => ({ useQuickAdd: () => ({ showQuickAdd: false, addingProductIds: [], onQuickAdd: jest.fn() }) }));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useAnalytics: () => ({ track: jest.fn() }),
}));

beforeEach(() => {
  forgetGridColumns();
  mockSelected = [];
  mockSetFilters.mockClear();
});

// The 2026-10-08 listing (decided by the Head of Engineering from a recording of another store's app).
describe("a collection's sort, filter chips and products per row", () => {
  test("each order the sort sheet offers is Shopify's sort: Recommended is the collection's own, What's New newest first", async () => {
    const { result } = await renderHook(() => useCollectionTab("dresses"));
    expect(mockCollectionOptions.sort).toBeUndefined();
    const expected: [string, unknown][] = [
      ["created-descending", { key: "CREATED", reverse: true }],
      ["best-selling", { key: "BEST_SELLING" }],
      ["price-ascending", { key: "PRICE" }],
      ["price-descending", { key: "PRICE", reverse: true }],
      ["featured", undefined],
    ];
    for (const [id, sort] of expected) {
      await act(async () => result.current.header.onSelectSort(id as never));
      expect(mockCollectionOptions.sort).toEqual(sort);
      expect(result.current.header.sortSheetVisible).toBe(false);
    }
  });

  test("a chip takes its one filter off and keeps the rest", async () => {
    mockSelected = ['{"available":true}', '{"productType":"Dresses"}'];
    const { result } = await renderHook(() => useCollectionTab("dresses"));
    await act(async () => result.current.header.onRemoveFilter('{"available":true}'));
    expect(mockSetFilters).toHaveBeenCalledWith(['{"productType":"Dresses"}']);
  });

  test("products per row: the tile's own until the shopper picks, then the pick, for the grid and the switch", async () => {
    const { result } = await renderHook(() => useCollectionTab("dresses", "3"));
    expect(result.current.grid.columns).toBe("3");
    expect(result.current.header.columns).toBe("3");
    await act(async () => result.current.header.onChangeColumns("1"));
    expect(result.current.grid.columns).toBe("1");
    expect(result.current.header.columns).toBe("1");
  });
});

describe("search results' sort, filter chips and products per row", () => {
  test("Recommended is relevance (no key); price both ways is Shopify search's price sort", async () => {
    const { result } = await renderHook(() => useSearchPage());
    expect(mockSearchOptions.sort).toBeUndefined();
    await act(async () => result.current.results.onSelectSort("price-descending"));
    expect(mockSearchOptions.sort).toEqual({ key: "PRICE", reverse: true });
    await act(async () => result.current.results.onSelectSort("price-ascending"));
    expect(mockSearchOptions.sort).toEqual({ key: "PRICE" });
    await act(async () => result.current.results.onSelectSort("relevance"));
    expect(mockSearchOptions.sort).toBeUndefined();
  });

  test("filters that leave nothing keep the header, so its chips can take them off, and aren't “no match”", async () => {
    mockSelected = ['{"productType":"Dresses"}'];
    const { result } = await renderHook(() => useSearchPage());
    expect(result.current.results.visible).toBe(true);
    expect(result.current.noMatch.visible).toBe(false);
    await act(async () => result.current.results.onRemoveFilter('{"productType":"Dresses"}'));
    expect(mockSetFilters).toHaveBeenCalledWith([]);
  });

  test("with no filters, nothing found is “no match”, and the header goes", async () => {
    const { result } = await renderHook(() => useSearchPage());
    expect(result.current.results.visible).toBe(false);
    expect(result.current.noMatch.visible).toBe(true);
  });

  test("the grid and the switch share the shopper's products per row", async () => {
    const { result } = await renderHook(() => useSearchPage({ defaultColumns: "2" }));
    await act(async () => result.current.results.onChangeColumns("3"));
    expect(result.current.grid.columns).toBe("3");
  });
});
