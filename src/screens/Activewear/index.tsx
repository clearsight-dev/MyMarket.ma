import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { CARD_IMAGE, useCollectionPage, useGridColumns, useQuickAdd, useWishlist } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import {
  CollectionHeader01,
  CollectionsGrid01,
  ProductGrid01,
  type CollectionHeader01Props,
  type CollectionsGrid01Props,
  type ProductGrid01Props,
} from "@/components/modules";
import { useAppSettings, useLLGroup, useTheme } from "@/core/providers";

/** Home tab: Activewear: its shelves (each opens that collection), then its products. */
export default function Activewear() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();
  const grid = useLLGroup<ProductGrid01Props>(["activewear", "tile1"], undefined, {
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
  const header = useLLGroup<CollectionHeader01Props>(["activewear", "tile2"]);
  const shelves = useLLGroup<CollectionsGrid01Props>(["activewear", "tile3"]);
  // sdk-shopify's collection page (0.15, "Way 1"): its products, paged, in the shopper's order and
  // filters; the shopper's products per row (every grid with the switch together); favourites; Quick Add.
  const products = useCollectionPage({ handle: grid.collectionHandle, imageTransform: CARD_IMAGE });
  const { columns, setColumns } = useGridColumns(grid.columns);
  const wishlist = useWishlist();
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {/* The grid is the scroller (FlashList): it pages and refreshes itself. The shelves and the heading
          scroll with it, as its children. */}
      <ProductGrid01
        llPath="activewear.tile1"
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
      >
        <CollectionsGrid01 llPath="activewear.tile3" {...shelves} onPress={(handle) => nav.navigate("Collection", { handle })} />
        <CollectionHeader01
          llPath="activewear.tile2"
          {...header}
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
