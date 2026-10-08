import { useRoute, type RouteProp } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CollectionHeader01,
  ProductGrid01,
  SettingsHeader01,
  type CollectionHeader01Props,
  type ProductGrid01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { useCollectionPage } from "@/core/hooks/useCollectionPage";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`collection.tile<N>`). Production's bar had no line under it;
// Amore's has the favourites star before the cart, and its heading a Sort button beside the filter (2026-10-05).
const HEADER: SettingsHeader01Props = { showDivider: false, showFavorites: true };
const GRID: ProductGrid01Props = {};
/**
 * Amore's collection cards show whole photos (2026-10-05). Under the app's Product Photos rather than
 * in `GRID`, so a fit set there for every card reaches this page too (2026-10-08): a screen's own
 * default would outrank it.
 */
const WHOLE_PHOTOS: ProductGrid01Props = { imageFit: "contain" };
// The collection's title is in the bar above, so the heading over the grid shows only its buttons.
const HEADING: CollectionHeader01Props = { showTitle: false };

type CollectionRoute = RouteProp<{ Collection: { handle?: string } }, "Collection">;

/**
 * One collection's products: a Shop card, a link (`collections/:handle`) or a push opens it. The bar
 * holds back, the collection's title, favourites and the cart; the grid pages, refreshes, sorts and
 * filters as on the Home tabs. The collection comes from the route, so it isn't a Live Layer field here.
 */
export default function Collection() {
  const { theme } = useTheme();
  const { handle } = useRoute<CollectionRoute>().params ?? {};
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();
  const header = useLLGroup(["collection", "tile1"], HEADER, commonButtons.headers);
  const grid = useLLGroup(["collection", "tile2"], GRID, { ...WHOLE_PHOTOS, ...commonButtons.productCards });
  const heading = useLLGroup(["collection", "tile3"], HEADING);
  const page = useCollectionPage(handle, grid.columns);
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01 llPath="collection.tile1" {...header} {...page.headerBar} />
      {/* The grid is the scroller (FlashList): it pages and refreshes itself. The sort and filter
          buttons scroll with it, as its child. */}
      <ProductGrid01 llPath="collection.tile2" {...grid} {...page.grid} bottomInset={insets.bottom}>
        <CollectionHeader01 llPath="collection.tile3" {...heading} {...page.heading} />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
