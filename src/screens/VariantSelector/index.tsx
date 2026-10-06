import { useRoute, type RouteProp } from "@react-navigation/native";
import type { AttributionSource, CartLineAttribute } from "@tiledev/sdk-shopify";
import { ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ProductDescription01,
  ProductPageBottomBar01,
  ProductPhotoStrip01,
  ProductTitle01,
  VariantSelector01,
  type EmptyState01Props,
  type ProductDescription01Props,
  type ProductPageBottomBar01Props,
  type ProductPhotoStrip01Props,
  type ProductTitle01Props,
  type VariantSelector01Props,
} from "@/components/modules";
import type { AddedFromShow } from "@tiledev/sdk-analytics-core";
import type { LiveRoomAnnouncement } from "@/core/liveRoom";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useVariantSelectorPage } from "@/core/hooks/useVariantSelectorPage";
import { SheetPage } from "@/core/layout/SheetPage";
import { useLLGroup } from "@/core/providers";

// Live Layer defaults, one per tile instance (`variantSelector.tile<N>`), laid out as Freckled Poppy's
// product sheet (2026-10-05, Head of Engineering). The header: the chosen variant's photo, the title at
// the sheet's size and the favourite star, under the sheet's close button. No share button on it (no
// `onShare`): this page is for choosing and adding.
const TITLE: ProductTitle01Props = {
  spacing: { paddingTop: 12, paddingRight: 16, paddingLeft: 16 },
  titleTypography: { fontSize: 15.75, fontWeight: "600" },
};
const VARIANTS: VariantSelector01Props = {};
const DESCRIPTION: ProductDescription01Props = {};
const PHOTO_STRIP: ProductPhotoStrip01Props = {};
// The sheet's footer: the price, then the button right under it, with no line between.
const BOTTOM_BAR: ProductPageBottomBar01Props = { showPriceDivider: false };
const LOAD_ERROR: EmptyState01Props = {
  icon: "alert-circle-outline",
  title: "Couldn't load this product",
  message: "Check your connection and try again.",
  actionLabel: "Close",
};

const COPY = { closeLabel: "Close" };

/**
 * `lineAttributes`, `addedFromShow` and `attributionSource` credit the adds to a show (the Replay and
 * Live screens' products; `attributionSource` is the cart's `_apptile_attribution` count), and
 * `announceToLiveRoom` tells a live show's room about each add that lands (the Live screen's): all
 * optional, and without them the page adds as it always has. `beingAuctioned` (the Live screen's, for a
 * lot on an auction show) shows the auction notice and no add.
 */
type VariantSelectorRoute = RouteProp<
  {
    VariantSelector: {
      handle: string;
      variantId?: string;
      lineAttributes?: CartLineAttribute[];
      addedFromShow?: AddedFromShow;
      attributionSource?: AttributionSource;
      announceToLiveRoom?: LiveRoomAnnouncement;
      beingAuctioned?: boolean;
    };
  },
  "VariantSelector"
>;

/**
 * The variant page: choose a variant and add it, from anywhere, without leaving the screen (a product
 * card's quick add, a Replay's products; Clips' Buy until Clips was removed, 2026-10-05). A sheet over the screen it
 * opened from, with the product page's title, options, description and bottom bar (decided 2026-10-04, Head of Engineering: docs/ARCHITECTURE.md §6.2
 * rule 13), laid out as Freckled Poppy's product sheet (2026-10-05): the variant's photo and the star
 * in the header, and a strip of the product's photos under the description, each opening the full-screen
 * photo gallery (2026-10-05). Wiring is `useVariantSelectorPage`.
 */
export default function VariantSelector() {
  const insets = useSafeAreaInsets();
  const { handle, variantId, lineAttributes, addedFromShow, attributionSource, announceToLiveRoom, beingAuctioned } =
    useRoute<VariantSelectorRoute>().params;
  // Read before the page: with two buttons the bar shows an add itself, so "Success!" doesn't open.
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();
  const bottomBar = useLLGroup(["variantSelector", "tile4"], BOTTOM_BAR, commonButtons.productPageBottomBar);
  const page = useVariantSelectorPage({
    handle,
    variantId,
    lineAttributes,
    addedFromShow,
    attributionSource,
    announceToLiveRoom,
    beingAuctioned,
    showSuccessSheet: bottomBar.layout !== "twoButtons",
  });

  const title = useLLGroup(["variantSelector", "tile1"], TITLE, commonButtons.favoriteStars);
  const picker = useLLGroup(["variantSelector", "tile2"], VARIANTS);
  const description = useLLGroup(["variantSelector", "tile3"], DESCRIPTION);
  const photoStrip = useLLGroup(["variantSelector", "tile8"], PHOTO_STRIP);
  const loadError = useLLGroup(["variantSelector", "tile7"], LOAD_ERROR);

  return (
    <SheetPage onClose={page.close} closeLabel={COPY.closeLabel}>
      <ScrollView style={styles.scroller} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <ProductTitle01 llPath="variantSelector.tile1" {...title} {...page.productTitle} />
        <VariantSelector01 llPath="variantSelector.tile2" {...picker} {...page.variantPicker} />
        <ProductDescription01 llPath="variantSelector.tile3" {...description} {...page.description} />
        <ProductPhotoStrip01
          llPath="variantSelector.tile8"
          {...photoStrip}
          {...page.photoStrip}
          // The full-screen photo gallery's controls and thumbnail bar clear the status bar and home indicator.
          topInset={insets.top}
          bottomInset={insets.bottom}
        />
        <EmptyState01 llPath="variantSelector.tile7" {...loadError} {...page.loadError} />
      </ScrollView>
      <ProductPageBottomBar01 llPath="variantSelector.tile4" {...bottomBar} {...page.bottomBar} bottomInset={insets.bottom} />
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  // As tall as its tiles, shrinking to scroll once the sheet reaches its height limit, so the bar stays pinned.
  scroller: { flexShrink: 1 },
  body: { paddingBottom: 16 },
});
