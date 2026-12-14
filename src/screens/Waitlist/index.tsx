import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { isAuctioned, useCart, useCheckout, useWaitlistPage, useWishlist } from "@tiledev/sdk-shopify";
import { useUnreadNotificationCount } from "@tiledev/sdk-tile-notification";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  StoreHeader01,
  WaitlistGrid01,
  WaitlistHeader01,
  type EmptyState01Props,
  type StoreHeader01Props,
  type WaitlistGrid01Props,
  type WaitlistHeader01Props,
} from "@/components/modules";
import { APP_INFO, useAppSettings, useBrandLogo, useLLGroup, useTheme } from "@/core/providers";

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
const STORE_NAME: StoreHeader01Props = { title: APP_INFO.name };

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const EMPTY: EmptyState01Props = {
  title: "There's nothing in your waitlist.",
  message: "If a product is unavailable, you can add it to your waitlist and be notified when it's restocked.",
  actionLabel: "Explore Products",
};

/**
 * The Waitlist tab: every size the shopper is waiting on, the ones ready to buy first, each card
 * flagged with where it stands (pre-order it, add it now it's back, or wait), with a filter for Status
 * and Price; the empty state when there are none. A card's add opens the grid's own "Success!" sheet;
 * waitlist.tile5 was that sheet as a tile of its own until 2026-10-04 (§6.2 rule 13), and its number
 * isn't reused.
 *
 * sdk-shopify's `useWaitlistPage` (0.15, "Way 1"): kept on the device with each size's details, so the
 * tab draws offline (photos prefetched: the grid's `prefetchPhotos`); every visit fetches stock again,
 * with the stored cards on screen meanwhile (production blanked the tab, B13). A card's footer is the
 * product page's rule (`waitlistActionFor`), with the product page's auction rule (`isAuctioned`: "Being
 * auctioned", no button). Only an add that landed opens "Success!" (B5). The photo opens the product
 * with its video playing (B12). Ready first, then the Status and Price filters, on the phone (C6,
 * 2026-10-08). Remove takes a size off at once.
 */
export default function Waitlist() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  // The store header's counts, logo and routes, the same on every screen that shows it.
  const { itemCount } = useCart();
  const unreadCount = typeof useUnreadNotificationCount === "function" ? useUnreadNotificationCount() : 0;
  // One brand, one logo: the Theme panel's `brand.logo`; without one, the store's name.
  const brandLogo = useBrandLogo();
  const waitlist = useWaitlistPage({ isBlocked: isAuctioned });
  useFocusEffect(waitlist.viewed);
  const wishlist = useWishlist();
  // "Success!"'s Checkout: the sheet closes once the shopper is on their way.
  const checkout = useCheckout({
    onReady: () => {
      nav.navigate("Checkout");
      waitlist.dismissAdded();
    },
    onLapsedHold: () => {
      nav.navigate("Cart", { screen: "CartItems", params: { expired: true } });
      waitlist.dismissAdded();
    },
  });

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();

  const header = useLLGroup<StoreHeader01Props>(["waitlist", "tile1"], undefined, {
    ...STORE_NAME,
    cartIcon: app.buttons.cartIcon,
    wishlistIcon: app.buttons.wishlistNotSavedIcon,
  });
  const grid = useLLGroup<WaitlistGrid01Props>(["waitlist", "tile2"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  // It replaced the "Waitlist · 3 waiting" heading, waitlist.tile3, whose number isn't reused (C6, 2026-10-08).
  const filters = useLLGroup<WaitlistHeader01Props>(["waitlist", "tile6"]);
  const empty = useLLGroup(["waitlist", "tile4"], EMPTY);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01
        llPath="waitlist.tile1"
        {...header}
        logo={brandLogo?.uri}
        logoWidth={brandLogo?.size}
        unreadCount={unreadCount}
        cartCount={itemCount}
        wishlistCount={wishlist.ids.length}
        onPressMenu={() => nav.navigate("Menu")}
        onPressAccount={() => nav.navigate("Account")}
        onPressNotifications={() => nav.navigate("NotificationHistory")}
        onPressSearch={() => nav.navigate("Search")}
        onPressCart={() => nav.navigate("Cart")}
        onPressWishlist={() => nav.navigate("Favorites")}
      />
      <EmptyState01
        llPath="waitlist.tile4"
        {...empty}
        visible={waitlist.status === "empty"}
        onAction={() => nav.navigate("Tabs", { screen: "Home" })}
      />
      {/* The grid is the scroller (FlashList); the filter bar scrolls above it as its child. */}
      <WaitlistGrid01
        llPath="waitlist.tile2"
        {...grid}
        hidden={waitlist.status === "empty"}
        items={waitlist.items}
        favoriteIds={wishlist.ids}
        loading={waitlist.status === "loading"}
        error={waitlist.status === "failed"}
        noMatch={waitlist.noMatch}
        onRetry={waitlist.retry}
        prefetchPhotos
        onPressItem={(item, { playVideo }) => nav.navigate("Product", { handle: item.variant.product.handle, ...(playVideo ? { playVideo: "1" } : {}) })}
        onToggleFavorite={(item) => void wishlist.toggle(item.variant.product.id)}
        onRemove={(item) => waitlist.remove(item.id)}
        onPreorder={(item) => waitlist.preorder(item.id)}
        onAddToCart={(item) => waitlist.addToCart(item.id)}
        addedVariant={waitlist.justAdded}
        checkingOut={checkout.preparing}
        onCloseSheet={waitlist.dismissAdded}
        onCheckout={() => void checkout.start()}
        bottomInset={insets.bottom}
      >
        <WaitlistHeader01
          llPath="waitlist.tile6"
          {...filters}
          count={waitlist.allItems.length}
          shownCount={waitlist.items.length}
          readyCount={waitlist.readyCount}
          waitingCount={waitlist.waitingCount}
          lowestPrice={waitlist.lowestPrice}
          highestPrice={waitlist.highestPrice}
          selectedFilters={waitlist.selectedFilters}
          onApplyFilters={waitlist.setFilters}
          onRemoveFilter={waitlist.removeFilter}
        />
      </WaitlistGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
