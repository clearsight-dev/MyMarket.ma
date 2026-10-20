import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { DefaultEvents, searchParams } from "@tiledev/sdk-analytics-core";
import { CARD_IMAGE, useCart, useGridColumns, useQuickAdd, useSearchPage, useWishlist } from "@tiledev/sdk-shopify";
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
import { useAnalytics, useAppSettings, useLLGroup, useTheme } from "@/core/providers";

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
    { title: "Tops", collectionHandle: "tops" },
    { title: "T-Shirts", collectionHandle: "t-shirts" },
    { title: "Active Tops", collectionHandle: "active-tops" },
    { title: "Active Bottoms", collectionHandle: "active-bottoms" },
    { title: "Cardigans", collectionHandle: "cardigans" },
    { title: "Shoes & Accessories", collectionHandle: "shoes-accessories" },
    { title: "Sale", collectionHandle: "sale" },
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

  // The Settings panel's app-wide values: each tile's default for these words, icons and photos.
  const app = useAppSettings();

  const header = useLLGroup(["search", "tile1"], HEADER, { cartIcon: app.buttons.cartIcon });
  const prompt = useLLGroup(["search", "tile2"], PROMPT);
  const grid = useLLGroup(["search", "tile3"], GRID, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    showQuickAdd: app.buttons.allowQuickAdd,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const results = useLLGroup(["search", "tile4"], RESULTS);
  const noMatch = useLLGroup(["search", "tile5"], NO_MATCH);
  const categories = useLLGroup(["search", "tile7"], CATEGORIES);
  const recommended = useLLGroup(["search", "tile8"], RECOMMENDED, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    showQuickAdd: app.buttons.allowQuickAdd,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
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
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });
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
        hide={search.searching || !!categories.hide}
      />
      <ProductRecommendations01
        llPath="search.tile8"
        {...recommended}
        products={search.recommended}
        onPressProduct={(product) => nav.navigate("Product", { handle: product.handle })}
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
        onPressProduct={(product, { playVideo }) => nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) })}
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
