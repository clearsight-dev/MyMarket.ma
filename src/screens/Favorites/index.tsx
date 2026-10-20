import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart, useFavoritesPage, useQuickAdd, useWishlist } from "@tiledev/sdk-shopify";
import { useUnreadNotificationCount } from "@tiledev/sdk-tile-notification";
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
import { useAppSettings, useBrandLogo, useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`favorites.tile<N>`).
const HEADER: StoreHeader01Props = { title: APP_NAME };
const GRID: ProductGrid01Props = {};
// The grid is only a grid: its heading and count are this tile, the grid's child.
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
  // The store header's counts, logo and routes, the same on every screen that shows it.
  const { itemCount } = useCart();
  const unreadCount = useUnreadNotificationCount();
  const logo = useBrandLogo();
  const favorites = useFavoritesPage();
  useFocusEffect(favorites.viewed);
  const wishlist = useWishlist();
  // Quick Add to Cart on the cards, when Common Buttons turns it on.
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });

  // The Settings panel's app-wide values: each tile's default for these words, icons and photos.
  const app = useAppSettings();

  const header = useLLGroup(["favorites", "tile1"], HEADER, { cartIcon: app.buttons.cartIcon });
  const grid = useLLGroup(["favorites", "tile2"], GRID, {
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
  const heading = useLLGroup(["favorites", "tile3"], HEADING);
  const empty = useLLGroup(["favorites", "tile4"], EMPTY);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01
        llPath="favorites.tile1"
        {...header}
        logo={logo.uri}
        logoWidth={logo.size}
        logoAspectRatio={logo.aspectRatio}
        unreadCount={unreadCount}
        cartCount={itemCount}
        onPressAccount={() => nav.navigate("Account")}
        onPressNotifications={() => nav.navigate("NotificationHistory")}
        onPressSearch={() => nav.navigate("Search")}
        onPressCart={() => nav.navigate("Cart")}
      />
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
        onPressProduct={(product, { playVideo }) => nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) })}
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
