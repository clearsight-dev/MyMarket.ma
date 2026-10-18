import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { DefaultEvents, searchParams } from "@tiledev/sdk-analytics-core";
import { useCart, useGridColumns, useQuickAdd, useSearchPage, useWishlist } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ProductGrid01,
  ProductRecommendations01,
  SearchHeader01,
  SearchResultsHeader01,
  SuggestionPills01,
  type EmptyState01Props,
  type ProductGrid01Props,
  type ProductRecommendations01Props,
  type SearchHeader01Props,
  type SearchResultsHeader01Props,
  type SuggestionPills01Props,
} from "@/components/modules";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useAnalytics, useLLGroup, useTheme } from "@/core/providers";
import { CARD_IMAGE } from "@/core/utils/images";
import { openProductPage } from "@/navigation/productPage";
import { quickAddRoutes } from "@/navigation/variantPage";

// Live Layer defaults, one per tile instance (`search.tile<N>`).
const HEADER: SearchHeader01Props = {};
const PROMPT: EmptyState01Props = {
  icon: "search-outline",
  title: "Looking for something? Start searching!",
  titleStyle: "display",
  circleSize: 160,
  iconSize: 72,
};
// The grid is only a grid; the results header (its child) heads it.
// Amore's start page, before anything is typed: its categories and its "Recommended for you" row.
const CATEGORIES: SuggestionPills01Props = {
  title: "Shop by category",
  items: [
    { type: "collection", id: "gid://shopify/Collection/430453424443", handle: "tops", title: "Tops", image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/3e3cf1dd13f1417180d1bc31dc89ac63.jpg?v=1736408155" },
    { type: "collection", id: "gid://shopify/Collection/430453686587", handle: "t-shirts", title: "T-Shirts", image: null },
    { type: "collection", id: "gid://shopify/Collection/430458667323", handle: "active-tops", title: "Active Tops", image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/f81dced40bda4ab4b792bfee4428f2aa-Max.jpg?v=1736408138" },
    { type: "collection", id: "gid://shopify/Collection/430458700091", handle: "active-bottoms", title: "Active Bottoms", image: null },
    { type: "collection", id: "gid://shopify/Collection/430460830011", handle: "cardigans", title: "Cardigans", image: null },
    { type: "collection", id: "gid://shopify/Collection/430457192763", handle: "shoes-accessories", title: "Shoes & Accessories", image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/4ac3d61330c249a9bb00d2bb655a492a-Max.jpg?v=1736408094" },
    { type: "collection", id: "gid://shopify/Collection/443693957435", handle: "sale", title: "Sale", image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/817c28bdb7dc4671891af6ab2c031916-Max.jpg?v=1736408125" },
  ],
};
const RECOMMENDED: ProductRecommendations01Props = {
  title: "Recommended for you",
  collectionHandle: "most-popular",
  cardWidthFraction: 0.46,
};
const GRID: ProductGrid01Props = {};
const RESULTS: SearchResultsHeader01Props = {};
const NO_MATCH: EmptyState01Props = {
  icon: "close-circle-outline",
  title: "We couldn’t find any results for \"{query}\"",
  message: "But don’t worry! Check out our products to discover something new!",
  titleStyle: "display",
  circleSize: 160,
  iconSize: 72,
  fill: false,
};

type SearchRoute = RouteProp<{ Search: { query?: string } | undefined }, "Search">;

/**
 * Search: the field, then one of four states. Before anything is typed, Amore's start page: category
 * pills (each opens its collection) and a row of one collection's products; the prompt only when a PM
 * hides both. With matches, "Showing Results for …", the count and a filter, over the results. With
 * none, "We couldn't find any results" over a row of the store's products. The grid is the page's
 * scroller, so the results header and the no-match message are its children.
 *
 * sdk-shopify's `useSearchPage` (0.15, "Way 1"; the search itself is `useSearch`: debounced, cache
 * first, paged, the store's filters): a search can open already typed (`Search` with `{ query }`: a deep
 * link, a push), and a new `query` replaces what's typed; the shopper's order is kept from one term to
 * the next, the filters per term. Production's `search` goes once per settled term, with every match.
 */
export default function Search() {
  const { theme } = useTheme();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const routeQuery = useRoute<SearchRoute>().params?.query;

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();

  const header = useLLGroup(["search", "tile1"], HEADER, commonButtons.headers);
  const prompt = useLLGroup(["search", "tile2"], PROMPT);
  const grid = useLLGroup(["search", "tile3"], GRID, commonButtons.productCards);
  const results = useLLGroup(["search", "tile4"], RESULTS);
  const noMatch = useLLGroup(["search", "tile5"], NO_MATCH);
  const categories = useLLGroup(["search", "tile7"], CATEGORIES);
  const recommended = useLLGroup(["search", "tile8"], RECOMMENDED, commonButtons.productRecommendations);
  const search = useSearchPage({
    query: routeQuery,
    imageTransform: CARD_IMAGE,
    recommendedCollection: recommended.collectionHandle,
    onSearched: (searched) => analytics.track(DefaultEvents.SEARCH, searchParams(searched)),
  });
  const { columns, setColumns } = useGridColumns(grid.columns);
  const wishlist = useWishlist();
  const { itemCount } = useCart();
  // Quick Add to Cart on the cards, when Common Buttons turns it on.
  const quickAdd = useQuickAdd(quickAddRoutes(nav));
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SearchHeader01
        llPath="search.tile1"
        {...header}
        value={search.term}
        onChangeText={search.setTerm}
        cartCount={itemCount}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }))}
        onPressCart={() => nav.navigate("Cart")}
      />
      {/* Before anything is typed: the category pills and the row, or the prompt when a PM hides both. */}
      <SuggestionPills01
        llPath="search.tile7"
        {...categories}
        onPress={(handle) => nav.navigate("Collection", { handle })}
        onOpenProduct={(handle) => openProductPage(nav, handle)}
        hide={search.searching || !!categories.hide}
      />
      <ProductRecommendations01
        llPath="search.tile8"
        {...recommended}
        products={search.recommended}
        favoriteIds={wishlist.ids}
        onPressProduct={(product) => openProductPage(nav, product.handle)}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
        hide={search.searching || !!recommended.hide}
      />
      <EmptyState01 llPath="search.tile2" {...prompt} visible={!search.searching && !!categories.hide && !!recommended.hide} />
      <ProductGrid01
        llPath="search.tile3"
        {...grid}
        hidden={!search.searching}
        products={search.products}
        columns={columns}
        favoriteIds={wishlist.ids}
        loading={search.loading}
        loadingMore={search.results.loadingMore}
        error={search.results.error}
        onRetry={search.results.retry}
        onEndReached={search.loadMore}
        onPressProduct={(product, { playVideo }) => openProductPage(nav, product.handle, { playVideo })}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
        bottomInset={insets.bottom}
      >
        <SearchResultsHeader01
          llPath="search.tile4"
          {...results}
          visible={search.resultsShown}
          query={search.query}
          count={search.results.totalCount ?? null}
          filters={search.results.availableFilters}
          selectedFilters={search.results.selectedFilters}
          onApplyFilters={search.results.setFilters}
          onRemoveFilter={search.removeFilter}
          sortId={search.sortId}
          onSelectSort={search.setSortId}
          columns={columns}
          onChangeColumns={setColumns}
        />
        <EmptyState01
          llPath="search.tile5"
          {...noMatch}
          visible={search.noMatch}
          title={(noMatch.title ?? "").split("{query}").join(search.query)}
        />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
