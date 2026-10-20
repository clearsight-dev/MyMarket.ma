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

// Live Layer defaults, one per tile instance (`activewear.tile<N>`).
const GRID: ProductGrid01Props = { collectionHandle: "active-tops" };
// The grid is only a grid: its heading and filter button are this tile, the grid's child.
// No heading: the Home tab already names the collection (decided 2026-10-08, Head of Engineering: the tabs
// "repeat the collection name for no reason"). The PM can turn it on in the Live Layer.
const HEADER: CollectionHeader01Props = { title: "Activewear", showTitle: false };
// Amore's shelves above the tab's products, each card the collection's photo in Shopify (2026-10-05).
const SHELVES: CollectionsGrid01Props = {
  title: "Activewear",
  items: [
    { title: "Tops", collectionHandle: "active-tops", imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/f81dced40bda4ab4b792bfee4428f2aa-Max.jpg?v=1736408138" },
    { title: "Bottoms", collectionHandle: "active-bottoms", imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/741db4fa53b844839df0e916ca65bfda-Max.jpg?v=1671024488" },
    { title: "Sets", collectionHandle: "active-sets", imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/9bdffc40d8c5405ebbc459cd60d61df6-Max.jpg?v=1736408171" },
  ],
};

/** Home tab: Activewear: its shelves (each opens that collection), then its products. */
export default function Activewear() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  // The Settings panel's app-wide values: each tile's default for these words, icons and photos.
  const app = useAppSettings();
  const grid = useLLGroup(["activewear", "tile1"], GRID, {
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
  const header = useLLGroup(["activewear", "tile2"], HEADER);
  const shelves = useLLGroup(["activewear", "tile3"], SHELVES);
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
