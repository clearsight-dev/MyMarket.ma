import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart, useWishlist } from "@tiledev/sdk-shopify";
import { NOTIFICATION_HISTORY_URL } from "@/config";
import { WORDMARK_ASPECT_RATIO, WORDMARK_URI } from "@/config/wordmark";
import { useUnreadNotificationCount } from "@/core/hooks/notifications";
import { useBrandLogo } from "@/core/providers";

/**
 * Everything a `StoreHeader01` is wired to, the same on every screen that shows it (Home, Favorites,
 * Waitlist): the brand logo, the cart and unread counts, and where each button goes. The screen
 * spreads it after the tile's Live Layer values.
 */
export function useStoreHeader() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { itemCount } = useCart();
  const wishlist = useWishlist();
  const unreadCount = useUnreadNotificationCount({ historyUrl: NOTIFICATION_HISTORY_URL, storage: AsyncStorage });
  const brandLogo = useBrandLogo();
  // One brand, one logo: always the Theme panel's `brand.logo`, else the bundled wordmark.
  const logo = brandLogo?.uri
    ? { logo: brandLogo.uri, logoWidth: brandLogo.size }
    : { logo: WORDMARK_URI, logoAspectRatio: WORDMARK_ASPECT_RATIO };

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
