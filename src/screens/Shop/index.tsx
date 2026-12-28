import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart, useWishlist } from "@tiledev/sdk-shopify";
import { useUnreadNotificationCount } from "@tiledev/sdk-tile-notification";
import { ScrollView, StyleSheet, View } from "react-native";
import {
  CollectionsCarousel01,
  CollectionsGrid01,
  StoreHeader01,
  type CollectionsCarousel01Props,
  type CollectionsGrid01Props,
  type StoreHeader01Props,
} from "@/components/modules";
import { APP_INFO, useAppSettings, useBrandLogo, useLLGroup, useTheme } from "@/core/providers";
import { tabPage } from "@/navigation/tabPage";

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
const STORE_NAME: StoreHeader01Props = { title: APP_INFO.name };

/**
 * Shop tab: the store's landing under the store header, a grid of collections over a row of collections,
 * each list the store's own (picked in the dashboard, published in its Live Layer). Every card and circle
 * opens its collection's page (decided 2026-10-05, Head of Engineering: "every grid card has to open PLP").
 * See docs/ARCHITECTURE.md "Shop today".
 */
export default function Shop() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  // The store header's counts, logo and routes, the same on every screen that shows it.
  const { itemCount } = useCart();
  const wishlist = useWishlist();
  const unreadCount = typeof useUnreadNotificationCount === "function" ? useUnreadNotificationCount() : 0;
  // One brand, one logo: the Theme panel's `brand.logo`; without one, the store's name.
  const brandLogo = useBrandLogo();
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();
  const header = useLLGroup<StoreHeader01Props>(["shop", "tile1"], undefined, {
    ...STORE_NAME,
    cartIcon: app.buttons.cartIcon,
    wishlistIcon: app.buttons.wishlistNotSavedIcon,
  });
  // Numbers start at 38: tile2–37 were earlier layouts' rows until 2026-10-05, and a tile number is never
  // reused (§6.4).
  const shopAll = useLLGroup<CollectionsGrid01Props>(["shop", "tile38"]);
  const byCollections = useLLGroup<CollectionsCarousel01Props>(["shop", "tile39"]);

  const openCollection = (handle: string) => nav.navigate("Collection", { handle });

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01
        llPath="shop.tile1"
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
      <ScrollView showsVerticalScrollIndicator={false}>
        <CollectionsGrid01 llPath="shop.tile38" {...shopAll} onPress={openCollection} />
        <CollectionsCarousel01 llPath="shop.tile39" {...byCollections} onPress={openCollection} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
