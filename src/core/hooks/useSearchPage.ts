import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { shopify, useCart, useCollectionProducts, useSearch, useWishlist, type Product } from "@tiledev/sdk-shopify";
import { useEffect, useRef, useState } from "react";
import { DefaultEvents } from "@tiledev/sdk-analytics-core";
import type { SearchSortId } from "@/components/modules";
import { useGridColumns } from "@/core/gridColumns";
import { useAnalytics } from "@/core/providers";
import { CARD_IMAGE } from "@/core/utils/images";
import { useQuickAdd } from "./useQuickAdd";

/** Production's "check out our products" row under a search with no matches. */
const FALLBACK_COUNT = 10;

/** How many products the page shows before anything is typed (Amore's "Recommended for you"). */
const RECOMMENDED_COUNT = 8;

/**
 * Shopify's search order for each the results' sort sheet offers. Relevance, Recommended, is how
 * results open and needs no key; Shopify's search sorts by price, or by nothing else.
 */
const SHOPIFY_SEARCH_SORT: Record<SearchSortId, { key: "RELEVANCE" | "PRICE"; reverse?: boolean } | undefined> = {
  relevance: undefined,
  "price-ascending": { key: "PRICE" },
  "price-descending": { key: "PRICE", reverse: true },
};

/** Fetched once per launch, the first time a search finds nothing. */
let fallbackCache: Product[] | null = null;

function useFallbackProducts(enabled: boolean): { products: Product[]; loading: boolean } {
  const [products, setProducts] = useState<Product[]>(fallbackCache ?? []);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    // Already fetched (perhaps by a run of this effect that was torn down before it answered).
    if (fallbackCache) {
      setProducts(fallbackCache);
      setLoading(false);
      return;
    }
    let stillMounted = true;
    setLoading(true);
    shopify.products
      .list({ first: FALLBACK_COUNT, imageTransform: CARD_IMAGE })
      .then((firstPage) => {
        fallbackCache = firstPage.nodes;
        if (stillMounted) setProducts(firstPage.nodes);
      })
      // A nicety: without it the no-match message stands on its own.
      .catch(() => undefined)
      .finally(() => {
        if (stillMounted) setLoading(false);
      });
    return () => {
      stillMounted = false;
    };
  }, [enabled]);
  return { products, loading };
}

/**
 * Everything the search page wires, so the screen stays plain tiles. The search itself is
 * sdk-shopify's `useSearch`: debounced, cache first, paged by cursor, with the store's filters.
 *
 * Four states, one grid: before anything is typed, Amore's start page (category pills and a row of
 * one collection's products) and no grid, or the prompt when a PM hides both; while the first page
 * loads, the grid's spinner; with matches, the results and their header; with none, the no-match
 * message over production's fallback products.
 *
 * `recommendedCollection` is the start page's row: the collection its tile names (a Live Layer field).
 */
export function useSearchPage({ recommendedCollection, defaultColumns }: { recommendedCollection?: string; defaultColumns?: unknown } = {}) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const wishlist = useWishlist();
  const { itemCount } = useCart();
  // A search can open already typed (`Search` with `{ query }`: a deep link, a push, a test), and a
  // new `query` while the page is open replaces what's in the field.
  const routeQuery = useRoute<RouteProp<{ Search: { query?: string } | undefined }, "Search">>().params?.query;
  const [term, setTerm] = useState(routeQuery ?? "");
  useEffect(() => {
    if (routeQuery !== undefined) setTerm(routeQuery);
  }, [routeQuery]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  // The shopper's order, kept from one term to the next.
  const [sortId, setSortId] = useState<SearchSortId>("relevance");
  const { columns, setColumns } = useGridColumns(defaultColumns);

  const feed = useSearch(term, { imageTransform: CARD_IMAGE, sort: SHOPIFY_SEARCH_SORT[sortId] });
  const { query } = feed;
  const searching = query.length > 0;
  const hasResults = searching && feed.products.length > 0;
  // Filters that leave nothing are not "no match": the header stays, so its chips can take them off,
  // and the grid says it's empty (2026-10-08, with the chips).
  const filtered = feed.selectedFilters.length > 0;
  const noMatch = searching && !feed.loading && !feed.error && feed.products.length === 0 && !filtered;
  const fallback = useFallbackProducts(noMatch);
  // Loaded once and kept while the shopper types, so clearing the field shows it straight away.
  const recommended = useCollectionProducts({
    handle: recommendedCollection?.trim() || null,
    pageSize: RECOMMENDED_COUNT,
    imageTransform: CARD_IMAGE,
  });

  // A new term starts with no filters: sdk-shopify keeps the shopper's selection per search, since a
  // size one term had, the next may not.

  // `search`, once per term the shopper settled on (the debounced one), with every match counted,
  // after the answer is in (production's event).
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (!searching || feed.loading || reported.current === query) return;
    reported.current = query;
    analytics.track(DefaultEvents.SEARCH, { term: query, totalItemsSearch: feed.totalCount ?? feed.products.length });
  }, [analytics, searching, feed.loading, query, feed.totalCount, feed.products.length]);

  const openProduct = (product: Product, { playVideo }: { playVideo: boolean }) =>
    nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) });

  // Quick Add to Cart on the cards, when Common Buttons turns it on.
  const quickAdd = useQuickAdd();

  return {
    query,
    header: {
      value: term,
      onChangeText: setTerm,
      cartCount: itemCount,
      onBack: () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" })),
      onPressCart: () => nav.navigate("Cart"),
    },
    // Before anything is typed: the category pills and the row, or the prompt when a PM hides both
    // (the screen knows their switches).
    showStartPage: !searching,
    prompt: { visible: !searching },
    categories: {
      onPress: (handle: string) => nav.navigate("Collection", { handle }),
    },
    recommended: {
      ...quickAdd,
      products: recommended.products.slice(0, RECOMMENDED_COUNT),
      onPressProduct: (product: Product) => nav.navigate("Product", { handle: product.handle }),
    },
    grid: {
      ...quickAdd,
      hidden: !searching,
      products: noMatch ? fallback.products : feed.products,
      columns,
      favoriteIds: wishlist.ids,
      loading: noMatch ? fallback.loading : feed.loading,
      loadingMore: feed.loadingMore,
      error: feed.error,
      onPressProduct: openProduct,
      onToggleFavorite: (product: Product) => void wishlist.toggle(product),
      onRetry: feed.retry,
      // Paging is the results'; the fallback row is one page.
      onEndReached: () => {
        if (hasResults && feed.hasMore && !feed.loading && !feed.loadingMore) feed.loadMore();
      },
    },
    results: {
      visible: hasResults || (searching && filtered && !feed.loading),
      query,
      count: feed.totalCount ?? null,
      onPressFilter: () => setFilterOpen(true),
      // The filter sheet the button opens: part of the results header (§6.2 rule 13).
      filterSheetVisible: filterOpen,
      filters: feed.availableFilters,
      selectedFilters: feed.selectedFilters,
      onApplyFilters: (next: string[]) => {
        feed.setFilters(next);
        setFilterOpen(false);
      },
      onRemoveFilter: (input: string) => feed.setFilters(feed.selectedFilters.filter((applied) => applied !== input)),
      onCloseFilterSheet: () => setFilterOpen(false),
      // The sort sheet (Recommended, and price both ways) and the products-per-row switch.
      sortId,
      onPressSort: () => setSortOpen(true),
      sortSheetVisible: sortOpen,
      onSelectSort: (next: SearchSortId) => {
        setSortId(next);
        setSortOpen(false);
      },
      onCloseSortSheet: () => setSortOpen(false),
      columns,
      onChangeColumns: setColumns,
    },
    noMatch: { visible: noMatch },
  };
}
