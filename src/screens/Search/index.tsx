import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { DefaultEvents, searchParams } from "@tiledev/sdk-analytics-core";
import { CARD_IMAGE, useCart, useGridColumns, useQuickAdd, useSearchPage, useWishlist } from "@tiledev/sdk-shopify";
import { useState } from "react";
import { Keyboard, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ProductCarousel01,
  ProductGrid01,
  SearchHeader01,
  SearchResultsHeader01,
  SearchSuggestions01,
  SuggestionPills01,
  type EmptyState01Props,
  type ProductCarousel01Props,
  type ProductGrid01Props,
  type SearchHeader01Props,
  type SearchResultsHeader01Props,
  type SearchSuggestions01Props,
  type SuggestionPills01Props,
} from "@/components/modules";
import { EmptySearchPicture, LoadingPicture } from "@/components/states";
import { useAnalytics, useAppSettings, useLLGroup, useTheme } from "@/core/providers";
import { useSearchSuggestions } from "@/core/services/searchSuggestions";
import { useCardCart } from "@/core/services/cardCart";
import { openWebPage } from "@/core/services/storeLinks";
import { tabPage } from "@/navigation/tabPage";

type SearchRoute = RouteProp<{ Search: { query?: string } | undefined }, "Search">;

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const PROMPT: EmptyState01Props = { title: "Looking for something? Start searching!" };
const NO_MATCH: EmptyState01Props = {
  title: "We couldn’t find any results for \"{query}\"",
  message: "But don’t worry! Check out our products to discover something new!",
};
const SUGGESTIONS: SearchSuggestions01Props = { title: "Suggestions", productsTitle: "Products", searchForLabel: "Search for “{query}”" };
const RECOMMENDED: ProductCarousel01Props = { title: "Recommended for you" };

/**
 * Search, opened from the headers' magnifier: back, the field, then one of four states. Before anything is typed, the store's start page: category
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
  const suggesting = useLLGroup(["search", "tile9"], SUGGESTIONS);
  // Words being typed, searched only on Search, a suggestion or the last row: until then they only ask for
  // suggestions. Null when nothing is being typed.
  const [typing, setTyping] = useState<string | null>(null);
  const suggestions = useSearchSuggestions(suggesting.hide ? null : typing);
  const [openedWith, setOpenedWith] = useState(routeQuery);
  if (openedWith !== routeQuery) {
    // Opened again with other words (a link, a push): those are the search.
    setOpenedWith(routeQuery);
    setTyping(null);
  }
  const type = (words: string) => {
    // With the suggestions hidden in the dashboard, or the field emptied, the search follows the field.
    if (suggesting.hide || !words.trim()) {
      setTyping(null);
      search.setTerm(words);
    } else setTyping(words);
  };
  const searchFor = (words: string) => {
    Keyboard.dismiss();
    setTyping(null);
    search.setTerm(words);
  };
  // Asked for, not searched yet (the search waits a moment): the results' outline, not the start page.
  const starting = !search.searching && !!search.term?.trim();
  const searching = search.searching || starting;
  const { columns, setColumns } = useGridColumns(grid.columns);
  const wishlist = useWishlist();
  const { itemCount } = useCart();
  // Quick Add to Cart on the cards, when Common Buttons turns it on.
  const cardCart = useCardCart();
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SearchHeader01
        llPath="search.tile1"
        {...header}
        value={typing ?? search.term}
        onChangeText={type}
        onSubmit={() => (typing?.trim() ? searchFor(typing) : Keyboard.dismiss())}
        // Opened from a page: back to it. Opened by a link, with nothing under it: Home.
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", tabPage("Home")))}
        cartCount={itemCount}
        onPressCart={() => nav.navigate("Cart")}
      />
      <View style={styles.root}>
      {/* Before anything is typed: the category pills and the row, or the prompt when a PM hides both, in their own
          scroller, so the start page scrolls and a tap on its blank space or a drag puts the keyboard away; gone while
          a term is searched, so the results have the screen. */}
      <ScrollView
        testID="search-start"
        style={[styles.start, searching && styles.gone]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom }}
      >
      <SuggestionPills01
        llPath="search.tile7"
        {...categories}
        onPress={(handle) => nav.navigate("Collection", { handle })}
        onSearch={searchFor}
        onOpenProduct={(handle) => nav.navigate("Product", { handle: handle })}
        hide={searching || !!categories.hide}
      />
      <ProductCarousel01
        llPath="search.tile8"
        {...recommended}
        products={search.recommended}
        favoriteIds={wishlist.ids}
        onPressProduct={(product) => nav.navigate("Product", { handle: product.handle })}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onPressViewAll={() => nav.navigate("Collection", { handle: recommended.collectionHandle ?? "" })}
        onQuickAdd={quickAdd.add}
        addingProductIds={[...quickAdd.addingProductIds, ...cardCart.changingProductIds]}
        cartQuantities={cardCart.quantities}
        onChangeQuantity={cardCart.change}
        hide={searching || !!recommended.hide}
      />
      <EmptyState01 llPath="search.tile2" {...prompt} illustration={<EmptySearchPicture />} visible={!searching && !!categories.hide && !!recommended.hide} />
      </ScrollView>
      <ProductGrid01
        llPath="search.tile3"
        {...grid}
        hidden={!searching}
        products={search.products}
        columns={columns}
        favoriteIds={wishlist.ids}
        loading={search.loading || starting}
        loadingPicture={<LoadingPicture page="search" />}
        emptyPicture={<EmptySearchPicture />}
        loadingMore={search.results.loadingMore}
        error={search.results.error}
        onRetry={search.results.retry}
        onEndReached={search.loadMore}
        onPressProduct={(product, { playVideo }) => nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) })}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={[...quickAdd.addingProductIds, ...cardCart.changingProductIds]}
        cartQuantities={cardCart.quantities}
        onChangeQuantity={cardCart.change}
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
          illustration={<EmptySearchPicture />}
          visible={search.noMatch}
          title={typeof noMatch.title === "string" ? noMatch.title.split("{query}").join(search.query) : undefined}
        />
      </ProductGrid01>
        {/* Over the page while words are typed. */}
        <SearchSuggestions01
          llPath="search.tile9"
          {...suggesting}
          {...suggestions}
          term={typing ?? ""}
          onPickTerm={searchFor}
          onOpenCollection={(handle) => nav.navigate("Collection", { handle })}
          onOpenProduct={(handle) => nav.navigate("Product", { handle })}
          onOpenPage={openWebPage}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  start: { flex: 1 },
  gone: { display: "none" },
});
