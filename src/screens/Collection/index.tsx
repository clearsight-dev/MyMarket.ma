import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { collectionViewParams, DefaultEvents } from "@tiledev/sdk-analytics-core";
import { CARD_IMAGE, useCart, useCollectionPage, useGridColumns, useQuickAdd, useWishlist } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CollectionHeader01,
  ProductGrid01,
  SettingsHeader01,
  type CollectionHeader01Props,
  type ProductGrid01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { useAnalytics, useAppSettings, useLLGroup, useTheme } from "@/core/providers";

type CollectionRoute = RouteProp<{ Collection: { handle?: string } }, "Collection">;

/**
 * One collection's products: a Shop card, a link (`collections/:handle`) or a push opens it. The bar
 * holds back, the collection's title (Shopify's, empty until the first page arrives), favourites and the
 * cart; the grid pages, refreshes, sorts and filters as on the Home tabs (sdk-shopify's
 * `useCollectionPage`, 0.15, "Way 1"). The collection comes from the route, so it isn't a Live Layer
 * field here. Production's `collectionView` goes once per collection, when its first page has products
 * (its `listName` falls back to the handle while there is no title: production meant to, but never did).
 * Back returns to where the shopper came from, or the Shop tab from a link.
 */
export default function Collection() {
  const { theme } = useTheme();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const { handle } = useRoute<CollectionRoute>().params ?? {};
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();
  const header = useLLGroup<SettingsHeader01Props>(["collection", "tile1"], undefined, {
    cartIcon: app.buttons.cartIcon,
    favoritesIcon: app.buttons.wishlistNotSavedIcon,
  });
  const grid = useLLGroup<ProductGrid01Props>(["collection", "tile2"], undefined, {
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
  const heading = useLLGroup<CollectionHeader01Props>(["collection", "tile3"]);
  const products = useCollectionPage({
    handle,
    imageTransform: CARD_IMAGE,
    onView: (collection) => analytics.track(DefaultEvents.COLLECTION_VIEW, collectionViewParams(collection)),
  });
  const { columns, setColumns } = useGridColumns(grid.columns);
  const wishlist = useWishlist();
  const { itemCount } = useCart();
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });
  const title = products.title ?? "";
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="collection.tile1"
        {...header}
        title={title}
        cartCount={itemCount}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Shop" }))}
        onPressCart={() => nav.navigate("Cart")}
        // The bar's favourites star (when its tile shows it): the saved count, and the Favorites tab.
        favoritesCount={wishlist.ids.length}
        onPressFavorites={() => nav.navigate("Tabs", { screen: "Favorites" })}
      />
      {/* The grid is the scroller (FlashList): it pages and refreshes itself. The sort and filter
          buttons scroll with it, as its child. */}
      <ProductGrid01
        llPath="collection.tile2"
        {...grid}
        products={products.products}
        columns={columns}
        favoriteIds={wishlist.ids}
        loading={products.loading}
        loadingMore={products.loadingMore}
        error={products.error}
        onRetry={products.retry}
        onEndReached={products.loadMore}
        onRefresh={products.refresh}
        onPressProduct={(product, { playVideo }) => nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) })}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
        bottomInset={insets.bottom}
      >
        {/* Shown only if a PM turns the heading on: the collection's title, as in the bar. */}
        <CollectionHeader01
          llPath="collection.tile3"
          {...heading}
          title={title}
          filters={products.availableFilters}
          selectedFilters={products.selectedFilters}
          onApplyFilters={products.setFilters}
          onRemoveFilter={products.removeFilter}
          sortId={products.sortId}
          onSelectSort={products.setSortId}
          columns={columns}
          onChangeColumns={setColumns}
        />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
