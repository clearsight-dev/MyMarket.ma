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
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useFavoritesPage } from "@/core/hooks/useFavoritesPage";
import { useStoreHeader } from "@/core/hooks/useStoreHeader";
import { useLLGroup, useTheme } from "@/core/providers";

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
 * product grid with its heading and count; the empty state when there are none. Wiring is
 * `useFavoritesPage`; the list is sdk-shopify's wishlist.
 */
export default function Favorites() {
  const { theme } = useTheme();
  const storeHeader = useStoreHeader();
  const favorites = useFavoritesPage();

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();

  const header = useLLGroup(["favorites", "tile1"], HEADER, commonButtons.headers);
  const grid = useLLGroup(["favorites", "tile2"], GRID, commonButtons.productCards);
  const heading = useLLGroup(["favorites", "tile3"], HEADING);
  const empty = useLLGroup(["favorites", "tile4"], EMPTY);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01 llPath="favorites.tile1" {...header} {...storeHeader} />
      <EmptyState01 llPath="favorites.tile4" {...empty} {...favorites.empty} />
      {/* The grid is the scroller (FlashList); the heading scrolls above it as its child. */}
      <ProductGrid01 llPath="favorites.tile2" {...grid} {...favorites.grid}>
        <ListHeader01 llPath="favorites.tile3" {...heading} {...favorites.heading} />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
