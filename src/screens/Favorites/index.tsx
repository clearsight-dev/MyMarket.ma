import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useFavoritesPage, useQuickAdd, useWishlist } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import {
  EmptyState01,
  ListHeader01,
  ProductGrid01,
  StoreHeader01,
  type EmptyState01Props,
  type ListHeader01Props,
  type ProductGrid01Props,
  type StoreHeader01Props,
} from "@/components/modules";
import { APP_NAME } from "@/config";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useStoreHeader } from "@/core/hooks/useStoreHeader";
import { useLLGroup, useTheme } from "@/core/providers";
import { openProductPage } from "@/navigation/productPage";
import { quickAddRoutes } from "@/navigation/variantPage";

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
const STORE_NAME: StoreHeader01Props = { title: APP_NAME };

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADING: ListHeader01Props = { title: "Favorites", countLabel: "{count} saved" };
const EMPTY: EmptyState01Props = {
  title: "There's nothing in your favorites.",
  message: "If there's a product you like, tap the star, and it will show up in the list here!",
  actionLabel: "Explore Products",
};

/**
 * The Favorites tab: every product the shopper starred, anywhere in the app, newest first, as the
 * product grid with its heading and count; the empty state when there are none.
 *
 * sdk-shopify's `useFavoritesPage` (0.15, "Way 1"): the wishlist, kept on the device with each saved
 * product, so the tab draws offline (and each card's photo goes to the image cache as soon as the list
 * has it: the grid's `prefetchPhotos`); every star in the app writes to it. A spinner while saved
 * products are filled in (again on each visit with any missing), and Retry if that fails; production
 * spun forever in both cases.
 */
export default function Favorites() {
  const { theme } = useTheme();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const storeHeader = useStoreHeader();
  const favorites = useFavoritesPage();
  useFocusEffect(favorites.viewed);
  const wishlist = useWishlist();
  // Quick Add to Cart on the cards, when Common Buttons turns it on.
  const quickAdd = useQuickAdd(quickAddRoutes(nav));

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();

  const header = useLLGroup<StoreHeader01Props>(["favorites", "tile1"], undefined, { ...STORE_NAME, ...commonButtons.storeHeader });
  const grid = useLLGroup<ProductGrid01Props>(["favorites", "tile2"], undefined, commonButtons.productCards);
  const heading = useLLGroup(["favorites", "tile3"], HEADING);
  const empty = useLLGroup(["favorites", "tile4"], EMPTY);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01 llPath="favorites.tile1" {...header} {...storeHeader} />
      <EmptyState01
        llPath="favorites.tile4"
        {...empty}
        visible={favorites.status === "empty"}
        onAction={() => nav.navigate("Tabs", { screen: "Home" })}
      />
      {/* The grid is the scroller (FlashList); the heading scrolls above it as its child. */}
      <ProductGrid01
        llPath="favorites.tile2"
        {...grid}
        hidden={favorites.status === "empty"}
        products={favorites.products}
        favoriteIds={wishlist.ids}
        loading={favorites.status === "loading"}
        error={favorites.status === "failed"}
        onRetry={favorites.retry}
        prefetchPhotos
        onPressProduct={(product, { playVideo }) => openProductPage(nav, product.handle, { playVideo })}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
      >
        <ListHeader01 llPath="favorites.tile3" {...heading} count={favorites.products.length} />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
