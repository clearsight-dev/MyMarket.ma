import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart } from "@tiledev/sdk-shopify";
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
import { APP_NAME } from "@/config";
import { useAppSettings, useBrandLogo, useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`shop.tile<N>`). No bell here, as in production.
const HEADER: StoreHeader01Props = { title: APP_NAME, showNotifications: false };
// Amore's Shop landing (amore-ui-kit `SHOP_SECTIONS`): its department grid and collections row, with
// Amore's own photos. Numbers start at 38: tile2–37 were earlier layouts' rows until 2026-10-05, and a
// tile number is never reused (§6.4).
const SHOP_ALL: CollectionsGrid01Props = {
  title: "SHOP ALL:",
  items: [
    {
      title: "Activewear",
      collectionHandle: "active-tops",
      imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/f81dced40bda4ab4b792bfee4428f2aa-Max.jpg?v=1736408138",
    },
    {
      title: "Tops",
      collectionHandle: "tops",
      imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/3e3cf1dd13f1417180d1bc31dc89ac63.jpg?v=1736408155",
    },
    {
      title: "Shoes + Accessories",
      collectionHandle: "shoes-accessories",
      imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/4ac3d61330c249a9bb00d2bb655a492a-Max.jpg?v=1736408094",
    },
    {
      title: "Sale",
      collectionHandle: "sale",
      imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/817c28bdb7dc4671891af6ab2c031916-Max.jpg?v=1736408125",
    },
  ],
};
const BY_COLLECTIONS: CollectionsCarousel01Props = {
  title: "Shop by Collections",
  items: [
    {
      title: "Featured",
      collectionHandle: "all",
      imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/f8940461ffff4b529e2bb4ad14c8a26d.jpg?v=1671020754",
    },
    {
      title: "Most Popular",
      collectionHandle: "most-popular",
      imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/bbed36512caf41fa991dfa4b566f34f5-Max.jpg?v=1671022366",
    },
    {
      title: "Active Sets",
      collectionHandle: "active-sets",
      imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/9bdffc40d8c5405ebbc459cd60d61df6-Max.jpg?v=1736408171",
    },
    {
      title: "Active Bottoms",
      collectionHandle: "active-bottoms",
      imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/741db4fa53b844839df0e916ca65bfda-Max.jpg?v=1671024488",
    },
    {
      title: "Storm Breaker",
      collectionHandle: "storm-breaker",
      imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/storm-breaker.png?v=1766593694",
    },
    {
      title: "Neutrals",
      collectionHandle: "neutrals",
      imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/b93ad8583ea54524bf07323b07d20057-Max.jpg?v=1671019956",
    },
  ],
};

/**
 * Shop tab: Amore's landing under the store header, its department grid ("SHOP ALL:") over its
 * collections row ("Shop by Collections"). Every card and circle opens its collection's page
 * (decided 2026-10-05, Head of Engineering: "every grid card has to open PLP"). The cards come from
 * this screen's defaults; a PM edits them through a list control later (docs/ARCHITECTURE.md "Shop today").
 */
export default function Shop() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  // The store header's counts, logo and routes, the same on every screen that shows it.
  const { itemCount } = useCart();
  const unreadCount = useUnreadNotificationCount();
  const logo = useBrandLogo();
  // The Settings panel's app-wide values: each tile's default for these words, icons and photos.
  const app = useAppSettings();
  const header = useLLGroup(["shop", "tile1"], HEADER, { cartIcon: app.buttons.cartIcon });
  const shopAll = useLLGroup(["shop", "tile38"], SHOP_ALL);
  const byCollections = useLLGroup(["shop", "tile39"], BY_COLLECTIONS);

  const openCollection = (handle: string) => nav.navigate("Collection", { handle });

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01
        llPath="shop.tile1"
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
