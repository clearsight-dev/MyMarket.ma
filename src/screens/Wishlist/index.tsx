import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart, useCustomer, useFavoritesPage, useQuickAdd, useWishlist } from "@tiledev/sdk-shopify";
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
import { EmptyWishlistPicture, LoadingPicture } from "@/components/states";
import { APP_INFO, useAppSettings, useBrandLogo, useLLGroup, useTheme } from "@/core/providers";
import { tabPage } from "@/navigation/tabPage";
import { useCardCart } from "@/core/services/cardCart";
import { useWishlistSharing } from "@/integrations/shopperProfile";

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
const STORE_NAME: StoreHeader01Props = { title: APP_INFO.name };

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADING: ListHeader01Props = {
  title: "Wishlist",
  countLabel: "{count} saved",
  actionLabel: "Share",
  actionNote: "Anyone with your link can see this list.",
  secondaryActionLabel: "Stop sharing",
};
/** Before the link in the share sheet. */
const SHARE_MESSAGE = "My wishlist:";
const EMPTY: EmptyState01Props = {
  title: "Your wishlist is empty.",
  message: "Tap the heart on a product you like, and it will show up in the list here!",
  actionLabel: "Explore Products",
};

/**
 * The Wishlist tab (the D2C base's name for Favorites, with hearts; 2026-10-26): every product the
 * shopper saved, anywhere in the app, newest first, as the product grid with its heading and count; the
 * empty state when there are none. Its device storage is the Favorites list's, unchanged.
 *
 * sdk-shopify's `useFavoritesPage` (0.15, "Way 1"): the wishlist, kept on the device with each saved
 * product, so the tab draws offline (and each card's photo goes to the image cache as soon as the list
 * has it: the grid's `prefetchPhotos`); every heart in the app writes to it. A spinner while saved
 * products are filled in (again on each visit with any missing), and Retry if that fails; production
 * spun forever in both cases.
 */
export default function Wishlist() {
  const { theme } = useTheme();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  // The store header's counts, logo and routes, the same on every screen that shows it.
  const { itemCount } = useCart();
  const unreadCount = typeof useUnreadNotificationCount === "function" ? useUnreadNotificationCount() : 0;
  // One brand, one logo: the Theme panel's `brand.logo`; without one, the store's name.
  const brandLogo = useBrandLogo();
  const favorites = useFavoritesPage();
  useFocusEffect(favorites.viewed);
  const wishlist = useWishlist();
  // Quick Add to Cart on the cards, when Common Buttons turns it on.
  const cardCart = useCardCart();
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();

  const header = useLLGroup<StoreHeader01Props>(["wishlist", "tile1"], undefined, {
    ...STORE_NAME,
    cartIcon: app.buttons.cartIcon,
    wishlistIcon: app.buttons.wishlistNotSavedIcon,
  });
  const grid = useLLGroup<ProductGrid01Props>(["wishlist", "tile2"], undefined, {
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
  const heading = useLLGroup(["wishlist", "tile3"], HEADING);
  const { loggedIn } = useCustomer();
  const sharing = useWishlistSharing();
  const canShare = loggedIn && sharing.available && favorites.products.length > 0;
  const empty = useLLGroup(["wishlist", "tile4"], EMPTY);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01
        llPath="wishlist.tile1"
        {...header}
        logo={brandLogo?.uri}
        logoWidth={brandLogo?.size}
        unreadCount={unreadCount}
        cartCount={itemCount}
        wishlistCount={wishlist.ids.length}
        onPressMenu={() => nav.navigate("Tabs", tabPage("CollectionsList"))}
        onPressAccount={() => nav.navigate("Tabs", tabPage("Account"))}
        onPressNotifications={() => nav.navigate("NotificationHistory")}
        onPressSearch={() => nav.navigate("Search")}
        onPressCart={() => nav.navigate("Cart")}
        onPressWishlist={() => nav.navigate("Wishlist")}
      />
      <EmptyState01
        llPath="wishlist.tile4"
        {...empty}
        illustration={<EmptyWishlistPicture />}
        visible={favorites.status === "empty"}
        onAction={() => nav.navigate("Tabs", tabPage("Home"))}
      />
      {/* The grid is the scroller (FlashList); the heading scrolls above it as its child. */}
      <ProductGrid01
        llPath="wishlist.tile2"
        {...grid}
        hidden={favorites.status === "empty"}
        products={favorites.products}
        favoriteIds={wishlist.ids}
        loading={favorites.status === "loading"}
        loadingPicture={<LoadingPicture page="plp" />}
        error={favorites.status === "failed"}
        onRetry={favorites.retry}
        prefetchPhotos
        onPressProduct={(product, { playVideo }) => nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) })}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={[...quickAdd.addingProductIds, ...cardCart.changingProductIds]}
        cartQuantities={cardCart.quantities}
        onChangeQuantity={cardCart.change}
      >
        <ListHeader01
          llPath="wishlist.tile3"
          {...heading}
          count={favorites.products.length}
          // Share, for a signed-in shopper with something saved, where the SDK and the store have sharing.
          {...(canShare ? { onPressAction: () => void sharing.share(SHARE_MESSAGE), actionBusy: sharing.busy } : {})}
          {...(sharing.shared ? { onPressSecondaryAction: () => void sharing.stop() } : {})}
          {...(sharing.error ? { subtitle: sharing.error } : {})}
        />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
