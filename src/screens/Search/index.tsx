import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { DefaultEvents, searchParams } from "@tiledev/sdk-analytics-core";
import { CARD_IMAGE, useCart, useGridColumns, useQuickAdd, useSearchPage, useWishlist } from "@tiledev/sdk-shopify";
import { ScrollView, StyleSheet, View } from "react-native";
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

type SearchRoute = RouteProp<{ Search: { query?: string } | undefined }, "Search">;

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const PROMPT: EmptyState01Props = { title: "Looking for something? Start searching!" };
const NO_MATCH: EmptyState01Props = {
  title: "We couldn’t find any results for \"{query}\"",
  message: "But don’t worry! Check out our products to discover something new!",
};
const RECOMMENDED: ProductRecommendations01Props = { title: "Recommended for you" };

/**
 * Search: the field, then one of four states. Before anything is typed, the store's start page: category
 * pills (each opens its collection) and a row of one collection's products, each the store's own (its Live
 * Layer); the prompt only when a PM hides both. With matches, "Showing Results for …", the count and a filter, over the results. With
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
  const app = useAppSettings();

  const header = useLLGroup<SearchHeader01Props>(["search", "tile1"], undefined, { cartIcon: app.buttons.cartIcon });
  const prompt = useLLGroup(["search", "tile2"], PROMPT);
  const grid = useLLGroup<ProductGrid01Props>(["search", "tile3"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
    photosPerCard: app.productPhotos.photosPerCard,
  });
  const results = useLLGroup<SearchResultsHeader01Props>(["search", "tile4"]);
  const noMatch = useLLGroup(["search", "tile5"], NO_MATCH);
  const categories = useLLGroup<SuggestionPills01Props>(["search", "tile7"]);
  const recommended = useLLGroup(["search", "tile8"], RECOMMENDED, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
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
      {/* Before anything is typed: the category pills and the row, or the prompt when a PM hides both, in their own
          scroller, so the start page scrolls and a tap on its blank space or a drag puts the keyboard away; gone while
          a term is searched, so the results have the screen (WS 2dcc24f). */}
      <ScrollView
        testID="search-start"
        style={[styles.start, search.searching && styles.gone]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom }}
      >
      <SuggestionPills01
        llPath="search.tile7"
        {...categories}
        onPress={(handle) => nav.navigate("Collection", { handle })}
        onOpenProduct={(handle) => nav.navigate("Product", { handle: handle })}
        hide={search.searching || !!categories.hide}
      />
      <ProductRecommendations01
        llPath="search.tile8"
        {...recommended}
        products={search.recommended}
        favoriteIds={wishlist.ids}
        onPressProduct={(product) => nav.navigate("Product", { handle: product.handle })}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
        hide={search.searching || !!recommended.hide}
      />
      <EmptyState01 llPath="search.tile2" {...prompt} visible={!search.searching && !!categories.hide && !!recommended.hide} />
      </ScrollView>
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
          title={typeof noMatch.title === "string" ? noMatch.title.split("{query}").join(search.query) : undefined}
        />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  start: { flex: 1 },
  gone: { display: "none" },
});
