import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCollectionProducts, useWishlist, type Product } from "@tiledev/sdk-shopify";
import { useState } from "react";
import type { CollectionSortId } from "@/components/modules";
import { useLL } from "@/core/providers";
import { CARD_IMAGE } from "@/core/utils/images";
import { useQuickAdd } from "./useQuickAdd";

/**
 * Shopify's sort for each order the heading's sort sheet offers. `featured` is the collection's own
 * order, which needs no key: it's how a collection opens (decided 2026-10-05, Head of Engineering).
 */
const SHOPIFY_SORT: Record<CollectionSortId, { key: string; reverse?: boolean } | undefined> = {
  featured: undefined,
  "best-selling": { key: "BEST_SELLING" },
  "title-ascending": { key: "TITLE" },
  "title-descending": { key: "TITLE", reverse: true },
  "price-ascending": { key: "PRICE" },
  "price-descending": { key: "PRICE", reverse: true },
  "created-ascending": { key: "CREATED" },
  "created-descending": { key: "CREATED", reverse: true },
};

/**
 * Everything a collection's grid wires, on a Home tab or the Collection page: the collection feed,
 * favourites, paging, the filter and sort sheets, and navigation to a product. Screens stay plain JSX of tiles.
 *
 * The feed and the shopper's filter selection live in sdk-shopify (`useCollectionProducts`); this
 * adds only what is the app's: navigation, the sheet's open state, the scroll threshold, and the
 * Live Layer page size.
 */
export function useCollectionTab(handle: string | undefined) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const wishlist = useWishlist();
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [sortId, setSortId] = useState<CollectionSortId>("featured");

  // App-level "Store Settings": products per page, 6–24.
  const perPage = Number(useLL<number | string>(["app", "storefront", "productsPerPage"]));
  const pageSize = Number.isFinite(perPage) ? Math.min(24, Math.max(6, Math.round(perPage))) : undefined;
  const feed = useCollectionProducts({ handle, pageSize, imageTransform: CARD_IMAGE, sort: SHOPIFY_SORT[sortId] });

  // Quick Add to Cart on the cards, when Common Buttons turns it on.
  const quickAdd = useQuickAdd();

  return {
    /** The collection's own title, once the first page has it. */
    title: feed.title ?? null,
    // The grid is the screen's scroller: it pages and refreshes itself through these.
    grid: {
      ...quickAdd,
      products: feed.products,
      favoriteIds: wishlist.ids,
      loading: feed.loading,
      loadingMore: feed.loadingMore,
      error: feed.error,
      onPressProduct: (product: Product, { playVideo }: { playVideo: boolean }) => {
        nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) });
      },
      onToggleFavorite: (product: Product) => void wishlist.toggle(product),
      onRetry: feed.retry,
      // Half a screen from the end (the grid's threshold).
      onEndReached: () => {
        if (feed.hasMore && !feed.loading && !feed.loadingMore) feed.loadMore();
      },
      onRefresh: feed.refresh,
    },
    // The heading's filter and sort buttons and the sheets they open (`CollectionHeader01`, §6.2
    // rule 13). The sort button shows only where the heading's tile turns it on (the Collection page).
    header: {
      filterActive: feed.filterActive,
      onPressFilter: () => setFilterOpen(true),
      filterSheetVisible: filterOpen,
      filters: feed.availableFilters,
      selectedFilters: feed.selectedFilters,
      onApplyFilters: (next: string[]) => {
        feed.setFilters(next);
        setFilterOpen(false);
      },
      onCloseFilterSheet: () => setFilterOpen(false),
      sortId,
      onPressSort: () => setSortOpen(true),
      sortSheetVisible: sortOpen,
      onSelectSort: (next: CollectionSortId) => {
        setSortId(next);
        setSortOpen(false);
      },
      onCloseSortSheet: () => setSortOpen(false),
    },
  };
}
