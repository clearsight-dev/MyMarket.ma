import { StyleSheet, View } from "react-native";
import {
  CollectionHeader01,
  ProductGrid01,
  type CollectionHeader01Props,
  type ProductGrid01Props,
} from "@/components/modules";
import { useCollectionTab } from "@/core/hooks/useCollectionTab";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`shoesAndMore.tile<N>`).
const GRID: ProductGrid01Props = { collectionHandle: "shoes-accessories" };
// The grid is only a grid: its heading and filter button are this tile, the grid's child.
// No heading: the Home tab already names the collection (decided 2026-10-08, Head of Engineering: the tabs
// "repeat the collection name for no reason"). The PM can turn it on in the Live Layer.
const HEADER: CollectionHeader01Props = { title: "Shoes & More", showTitle: false };

/** Home tab: Shoes & More. */
export default function ShoesAndMore() {
  const { theme } = useTheme();
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();
  const grid = useLLGroup(["shoesAndMore", "tile1"], GRID, commonButtons.productCards);
  const header = useLLGroup(["shoesAndMore", "tile2"], HEADER);
  const tab = useCollectionTab(grid.collectionHandle, grid.columns);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {/* The grid is the scroller (FlashList): it pages and refreshes itself. The heading scrolls with
          it, as its child. */}
      <ProductGrid01 llPath="shoesAndMore.tile1" {...grid} {...tab.grid}>
        <CollectionHeader01 llPath="shoesAndMore.tile2" {...header} {...tab.header} />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
