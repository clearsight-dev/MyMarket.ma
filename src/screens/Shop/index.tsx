import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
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
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useStoreHeader } from "@/core/hooks/useStoreHeader";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`shop.tile<N>`). No bell here, as in production.
const HEADER: StoreHeader01Props = { title: APP_NAME, showNotifications: false };
// Amore's Shop landing (amore-ui-kit `SHOP_SECTIONS`): its department grid and collections row, with
// Amore's own photos. Numbers start at 38: tile2–37 were earlier layouts' rows until 2026-10-05, and a
// tile number is never reused (§6.4).
const SHOP_ALL: CollectionsGrid01Props = {
  title: "SHOP ALL:",
  items: [
    {
      type: "collection",
      id: "gid://shopify/Collection/430458667323",
      handle: "active-tops",
      title: "Activewear",
      image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/f81dced40bda4ab4b792bfee4428f2aa-Max.jpg?v=1736408138",
    },
    {
      type: "collection",
      id: "gid://shopify/Collection/430453424443",
      handle: "tops",
      title: "Tops",
      image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/3e3cf1dd13f1417180d1bc31dc89ac63.jpg?v=1736408155",
    },
    {
      type: "collection",
      id: "gid://shopify/Collection/430457192763",
      handle: "shoes-accessories",
      title: "Shoes + Accessories",
      image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/4ac3d61330c249a9bb00d2bb655a492a-Max.jpg?v=1736408094",
    },
    {
      type: "collection",
      id: "gid://shopify/Collection/443693957435",
      handle: "sale",
      title: "Sale",
      image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/817c28bdb7dc4671891af6ab2c031916-Max.jpg?v=1736408125",
    },
  ],
};
const BY_COLLECTIONS: CollectionsCarousel01Props = {
  title: "Shop by Collections",
  items: [
    {
      type: "collection",
      id: "gid://shopify/Collection/492626903355",
      handle: "all",
      title: "Featured",
      image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/f8940461ffff4b529e2bb4ad14c8a26d.jpg?v=1671020754",
    },
    {
      type: "collection",
      id: "gid://shopify/Collection/442027835707",
      handle: "most-popular",
      title: "Most Popular",
      image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/bbed36512caf41fa991dfa4b566f34f5-Max.jpg?v=1671022366",
    },
    {
      type: "collection",
      id: "gid://shopify/Collection/430458732859",
      handle: "active-sets",
      title: "Active Sets",
      image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/9bdffc40d8c5405ebbc459cd60d61df6-Max.jpg?v=1736408171",
    },
    {
      type: "collection",
      id: "gid://shopify/Collection/430458700091",
      handle: "active-bottoms",
      title: "Active Bottoms",
      image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/741db4fa53b844839df0e916ca65bfda-Max.jpg?v=1671024488",
    },
    {
      type: "collection",
      id: "gid://shopify/Collection/496417603899",
      handle: "storm-breaker",
      title: "Storm Breaker",
      image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/storm-breaker.png?v=1766593694",
    },
    {
      type: "collection",
      id: "gid://shopify/Collection/441624985915",
      handle: "neutrals",
      title: "Neutrals",
      image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/b93ad8583ea54524bf07323b07d20057-Max.jpg?v=1671019956",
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
  const storeHeader = useStoreHeader();
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();
  const header = useLLGroup(["shop", "tile1"], HEADER, commonButtons.storeHeader);
  const shopAll = useLLGroup(["shop", "tile38"], SHOP_ALL);
  const byCollections = useLLGroup(["shop", "tile39"], BY_COLLECTIONS);

  const openCollection = (handle: string) => nav.navigate("Collection", { handle });

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01 llPath="shop.tile1" {...header} {...storeHeader} />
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
