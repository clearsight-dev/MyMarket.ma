import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import type { SearchPage } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import Search from "./index";

// Search on sdk-shopify's `useSearchPage` (0.15, "Way 1"): what the screen wires itself, moved from
// `useSearchPage`/`listingSortAndFilters` tests. Which state shows is the SDK's (`searching`, `noMatch`,
// `resultsShown`), the search and its sort the SDK's.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true };
let mockRouteQuery: string | undefined;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockRouteQuery === undefined ? undefined : { query: mockRouteQuery } }),
}));

let mockOptions: { query?: string; recommendedCollection?: string | null; onSearched?: (search: { term: string; totalCount: number }) => void } = {};
let mockPage: Partial<SearchPage> = {};
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useSearchPage: (options: typeof mockOptions) => {
    mockOptions = options;
    return {
      term: "",
      setTerm: jest.fn(),
      query: "",
      searching: false,
      hasResults: false,
      resultsShown: false,
      noMatch: false,
      products: [],
      loading: false,
      loadMore: jest.fn(),
      recommended: [],
      sortId: "relevance",
      setSortId: jest.fn(),
      removeFilter: jest.fn(),
      results: { loadingMore: false, error: false, retry: jest.fn(), availableFilters: [], selectedFilters: [], setFilters: jest.fn(), totalCount: undefined },
      ...mockPage,
    };
  },
  useGridColumns: () => ({ columns: "2", setColumns: jest.fn() }),
  useWishlist: () => ({ ids: [], toggle: jest.fn() }),
  useCart: () => ({ itemCount: 0 }),
  useQuickAdd: () => ({ add: jest.fn(), addingProductIds: [] }),
}));
const mockTrack = jest.fn();
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useAnalytics: () => ({ track: mockTrack }),
  useLL: () => undefined,
  useLLGroup: (_path: unknown, defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockPage = {};
  mockRouteQuery = undefined;
});

describe("Search, on sdk-shopify's useSearchPage", () => {
  test("before anything is typed: Amore's start page, its row read from the tile's collection", async () => {
    await renderTile(<Search />);
    expect(screen.getByText("Shop by category")).toBeOnTheScreen();
    expect(mockOptions.recommendedCollection).toBe("most-popular");
    expect(mockOptions.query).toBeUndefined();
  });

  test("a search opened already typed (a link, a push) hands its term to the SDK", async () => {
    mockRouteQuery = "linen";
    await renderTile(<Search />);
    expect(mockOptions.query).toBe("linen");
  });

  test("production's search event, once per settled term the SDK reports, with every match", async () => {
    await renderTile(<Search />);
    await act(async () => mockOptions.onSearched?.({ term: "dress", totalCount: 42 }));
    expect(mockTrack).toHaveBeenCalledWith("search", { term: "dress", totalItemsSearch: 42 });
  });

  test("no match: the message names the term, and the start page goes", async () => {
    mockPage = { searching: true, query: "zzz", noMatch: true };
    await renderTile(<Search />);
    expect(screen.getByText("We couldn’t find any results for \"zzz\"")).toBeOnTheScreen();
    expect(screen.queryByText("Shop by category")).not.toBeOnTheScreen();
  });
});
