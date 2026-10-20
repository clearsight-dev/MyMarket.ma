import { useFocusEffect, useIsFocused, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useLiveRail } from "@tiledev/sdk-apptile-live-selling";
import { CARD_IMAGE, useCollectionPage, useGridColumns, useQuickAdd, useWishlist } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import {
  CollectionHeader01,
  LiveSalesRail01,
  ProductGrid01,
  type CollectionHeader01Props,
  type LiveSalesRail01Props,
  type ProductGrid01Props,
} from "@/components/modules";
import { useAppSettings, useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`home.tile<N>`).
// Amore's "Past Streams" rail: words under the photo, the date, and See all to the Live tab.
const LIVE_SALES: LiveSalesRail01Props = {
  title: "Past Streams",
  cardStyle: "below",
  timeFormat: "date",
  cardWidthFraction: 0.36,
  cardRadius: 10,
  showAction: true,
};
const GRID: ProductGrid01Props = { collectionHandle: "all" };
// The grid is only a grid: its heading and filter button are this tile, the grid's child.
// No heading: the Home tab already names the collection (decided 2026-10-08, Head of Engineering: the tabs
// "repeat the collection name for no reason"). The PM can turn it on in the Live Layer.
const HEADER: CollectionHeader01Props = { title: "Featured", showTitle: false };

/**
 * The first Home tab, Featured: recorded and live shows, then the collection grid.
 *
 * The rail is sdk-apptile-live-selling's `useLiveRail` (0.11, "Way 1"): the show on air, playing muted
 * on its card while Home is on show and the show isn't in the bubble (found 2026-10-05: only the poster
 * showed), and the recordings; rehearsals a shopper can't see are never on it. Each visit reads the show
 * on air again, and the grid's pull reads the rail too (found 2026-10-05: it read only the grid). The
 * grid is sdk-shopify's `useCollectionPage`, as on every Home tab.
 */
export default function Home() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  const rail = useLiveRail({ screenOnShow: useIsFocused() });
  useFocusEffect(rail.viewed);
  const onAir = rail.onAir;

  // The Settings panel's app-wide values: each tile's default for these words, icons and photos.
  const app = useAppSettings();

  const liveSales = useLLGroup(["home", "tile1"], LIVE_SALES);
  const grid = useLLGroup(["home", "tile2"], GRID, {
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
  const header = useLLGroup(["home", "tile4"], HEADER);
  // sdk-shopify's collection page (0.15, "Way 1"): its products, paged, in the shopper's order and
  // filters; the shopper's products per row (every grid with the switch together); favourites; Quick Add.
  const products = useCollectionPage({ handle: grid.collectionHandle, imageTransform: CARD_IMAGE });
  const { columns, setColumns } = useGridColumns(grid.columns);
  const wishlist = useWishlist();
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {/* The grid is the scroller (FlashList); the live rail and the heading scroll above it as its
          children. */}
      <ProductGrid01
        llPath="home.tile2"
        {...grid}
        products={products.products}
        columns={columns}
        favoriteIds={wishlist.ids}
        loading={products.loading}
        loadingMore={products.loadingMore}
        error={products.error}
        onRetry={products.retry}
        onEndReached={products.loadMore}
        // One pull reads the grid and the live rail.
        onRefresh={() => {
          products.refresh();
          void rail.refresh();
        }}
        onPressProduct={(product, { playVideo }) => nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) })}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
      >
        <LiveSalesRail01
          llPath="home.tile1"
          {...liveSales}
          live={onAir}
          videoActive={rail.videoActive}
          replays={rail.replays}
          onPressLive={() => onAir && nav.navigate("Live", { streamId: onAir.streamingId })}
          onPressReplay={(replay) => nav.navigate("Replay", { feedId: replay.id })}
          onPressAction={() => nav.navigate("Tabs", { screen: "LiveTab" })}
        />
        <CollectionHeader01
          llPath="home.tile4"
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
