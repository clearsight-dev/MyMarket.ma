import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import {
  CollectionHeader01,
  CollectionsGrid01,
  ProductGrid01,
  type CollectionHeader01Props,
  type CollectionsGrid01Props,
  type ProductGrid01Props,
} from "@/components/modules";
import { useCollectionTab } from "@/core/hooks/useCollectionTab";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`tops.tile<N>`).
const GRID: ProductGrid01Props = { collectionHandle: "tops" };
// The grid is only a grid: its heading and filter button are this tile, the grid's child.
// No heading: the Home tab already names the collection (decided 2026-10-08, Head of Engineering: the tabs
// "repeat the collection name for no reason"). The PM can turn it on in the Live Layer.
const HEADER: CollectionHeader01Props = { title: "Tops", showTitle: false };
// Amore's shelves above the tab's products, each card the collection's photo in Shopify (2026-10-05).
const SHELVES: CollectionsGrid01Props = {
  title: "Tops",
  items: [
    { title: "All", collectionHandle: "tops", imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/3e3cf1dd13f1417180d1bc31dc89ac63.jpg?v=1736408155" },
    { title: "T-Shirts", collectionHandle: "t-shirts", imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/6e5126512a814504a54c7a8f628dadd1-Max.jpg?v=1671019051" },
    { title: "Cardigans", collectionHandle: "cardigans", imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/7edd538fbd124dc4a9137484eaf1041c-Max.jpg?v=1671025248" },
    { title: "Sweaters", collectionHandle: "sweater-pullover", imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/5f159b3fa31c47b1a6647d87b03bac4a-Max.jpg?v=1671024806" },
  ],
};

/** Home tab: Tops: its shelves (each opens that collection), then its products. */
export default function Tops() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();
  const grid = useLLGroup(["tops", "tile1"], GRID, commonButtons.productCards);
  const header = useLLGroup(["tops", "tile2"], HEADER);
  const shelves = useLLGroup(["tops", "tile3"], SHELVES);
  const tab = useCollectionTab(grid.collectionHandle, grid.columns);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {/* The grid is the scroller (FlashList): it pages and refreshes itself. The shelves and the heading
          scroll with it, as its children. */}
      <ProductGrid01 llPath="tops.tile1" {...grid} {...tab.grid}>
        <CollectionsGrid01 llPath="tops.tile3" {...shelves} onPress={(handle) => nav.navigate("Collection", { handle })} />
        <CollectionHeader01 llPath="tops.tile2" {...header} {...tab.header} />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
