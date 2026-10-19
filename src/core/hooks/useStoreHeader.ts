import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart, useWishlist } from "@tiledev/sdk-shopify";
import { NOTIFICATION_HISTORY_URL } from "@/config";
import { useUnreadNotificationCount } from "@/core/hooks/notifications";
import { useBrandLogo } from "@/core/providers";

/**
 * Everything a `StoreHeader01` is wired to, the same on every screen that shows it (Home, Favorites,
 * Waitlist): the brand logo, the cart and unread counts, and where each button goes. The screen
 * spreads it after the tile's Live Layer values.
 *
 * The logo is the Theme panel's `brand.logo` only (decided 2026-10-19, ENG-928): until a store publishes
 * one, the header shows the store's name (its `title`, app.json's name unless the PM gives another).
 * The base bundles no logo of its own.
 */
export function useStoreHeader() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { itemCount } = useCart();
  const wishlist = useWishlist();
  const unreadCount = useUnreadNotificationCount({ historyUrl: NOTIFICATION_HISTORY_URL, storage: AsyncStorage });
  const brandLogo = useBrandLogo();
  // One brand, one logo: the Theme panel's `brand.logo`; without one, the store's name.
  const logo = brandLogo?.uri ? { logo: brandLogo.uri, logoWidth: brandLogo.size } : {};

  return {
    ...logo,
    unreadCount,
    cartCount: itemCount,
    onPressAccount: () => nav.navigate("Account"),
    onPressNotifications: () => nav.navigate("NotificationHistory"),
    onPressSearch: () => nav.navigate("Search"),
    onPressCart: () => nav.navigate("Cart"),
    // The wishlist button (off unless the header shows it): the saved products' count, and Favorites.
    wishlistCount: wishlist.ids.length,
    onPressWishlist: () => nav.navigate("Favorites"),
  };
}
