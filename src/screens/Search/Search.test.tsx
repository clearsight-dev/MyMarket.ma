import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import type { SearchPage } from "@tiledev/sdk-shopify";
import { StyleSheet } from "react-native";
import { renderTile } from "@/test/renderTile";
import Search from "./index";

// Search on sdk-shopify's `useSearchPage` (0.15, "Way 1"): what the screen wires itself, moved from
// `useSearchPage`/`listingSortAndFilters` tests. Which state shows is the SDK's (`searching`, `noMatch`,
// `resultsShown`), the search and its sort the SDK's.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: jest.fn(() => true) };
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
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "search.tile7": {"title": "Shop by category", "items": [{"type": "collection", "id": "gid://shopify/Collection/1", "handle": "tops", "title": "Tops", "image": "https://cdn.example.com/collections/tops.jpg"}, {"type": "collection", "id": "gid://shopify/Collection/2", "handle": "sale", "title": "Sale", "image": null}]},
  "search.tile8": {"title": "Recommended for you", "collectionHandle": "best-sellers", "cardWidthFraction": 0.46},
  "search.tile2": {"icon": "search-outline", "title": "Looking for something? Start searching!", "titleStyle": "display", "circleSize": 160, "iconSize": 72},
  "search.tile5": {"icon": "close-circle-outline", "title": "We couldn’t find any results for \"{query}\"", "message": "But don’t worry! Check out our products to discover something new!", "titleStyle": "display", "circleSize": 160, "iconSize": 72, "fill": false},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useAnalytics: () => ({ track: mockTrack }),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockPage = {};
  mockRouteQuery = undefined;
});

describe("Search, on sdk-shopify's useSearchPage", () => {
  test("before anything is typed: the store's start page, its row read from the tile's collection", async () => {
    await renderTile(<Search />);
    expect(screen.getByText("Shop by category")).toBeOnTheScreen();
    expect(mockOptions.recommendedCollection).toBe("best-sellers");
    expect(mockOptions.query).toBeUndefined();
  });

  test("back returns to the page it was opened from, or Home when a link opened it", async () => {
    await renderTile(<Search />);
    await userEvent.press(screen.getByRole("button", { name: "Go back" }));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    mockNav.canGoBack.mockReturnValueOnce(false);
    await userEvent.press(screen.getByRole("button", { name: "Go back" }));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", expect.anything());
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

  // WS 2dcc24f: the start page sat in no scroller, so it couldn't scroll and the keyboard stayed up on a tap outside.
  test("the start page scrolls, and a tap on its blank space or a drag puts the keyboard away", async () => {
    await renderTile(<Search />);
    const scroller = screen.getByTestId("search-start");
    expect(scroller.props.keyboardShouldPersistTaps).toBe("handled");
    expect(scroller.props.keyboardDismissMode).toBe("on-drag");
    expect(screen.getByText("Shop by category")).toBeOnTheScreen();
  });

  test("while a term is searched the start page's scroller takes no room, so the results have the screen", async () => {
    mockPage = { searching: true, query: "dress" };
    await renderTile(<Search />);
    const scroller = screen.getByTestId("search-start", { includeHiddenElements: true });
    expect(StyleSheet.flatten(scroller.props.style)).toMatchObject({ display: "none" });
    expect(screen.queryByTestId("search-start")).toBeNull();
  });

  test("no match: the message names the term, and the start page goes", async () => {
    mockPage = { searching: true, query: "zzz", noMatch: true };
    await renderTile(<Search />);
    expect(screen.getByText("We couldn’t find any results for \"zzz\"")).toBeOnTheScreen();
    expect(screen.queryByText("Shop by category")).not.toBeOnTheScreen();
  });
});
