import { useRoute, type RouteProp } from "@react-navigation/native";
import type { AttributionSource, CartLineAttribute } from "@tiledev/sdk-shopify";
import { ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ProductDescription01,
  ProductPageBottomBar01,
  ProductPhotoStrip01,
  ProductRecommendations01,
  ProductTitle01,
  VariantSelector01,
  type EmptyState01Props,
  type ProductDescription01Props,
  type ProductPageBottomBar01Props,
  type ProductPhotoStrip01Props,
  type ProductRecommendations01Props,
  type ProductTitle01Props,
  type VariantSelector01Props,
} from "@/components/modules";
import type { AddedFromShow } from "@tiledev/sdk-analytics-core";
import type { LiveRoomAnnouncement } from "@/core/liveRoom";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useVariantSelectorPage } from "@/core/hooks/useVariantSelectorPage";
import { SheetPage } from "@/core/layout/SheetPage";
import { useLLGroup } from "@/core/providers";

// Live Layer defaults, one per tile instance (`variantSelector.tile<N>`), laid out as the Add to Bag sheet
// of the 2026-10-08 listing (decided by the Head of Engineering from a recording of another store's app,
// with this page's description and "You May Also Like" kept): the product's photos first, tall, the next
// one peeking in, with a dot per photo; the title; the options as square boxes, the chosen one outlined
// and sold-out ones crossed out; the description; "You May Also Like"; and the dark bar pinned at the
// foot. Until then: Freckled Poppy's product sheet (2026-10-05), the variant's photo beside the title.
// No share button (no `onShare`): this page is for choosing and adding.
const PHOTO_STRIP: ProductPhotoStrip01Props = {
  imageAspectRatio: "2:3",
  cardWidth: 180,
  cardRadius: 0,
  showDots: true,
  spacing: { paddingTop: 8, paddingRight: 0, paddingLeft: 0 },
};
const TITLE: ProductTitle01Props = {
  showImage: false,
  spacing: { paddingTop: 14, paddingRight: 16, paddingLeft: 16 },
  titleTypography: { fontSize: 16, fontWeight: "400" },
};
const VARIANTS: VariantSelector01Props = {
  chipRadius: 0,
  chipHeight: 44,
  selectedStyle: "outlined",
  soldOutStyle: "crossedOut",
  accentColor: "colors.text",
};
const DESCRIPTION: ProductDescription01Props = {};
const RECOMMENDATIONS: ProductRecommendations01Props = {};
// The sheet's footer: the price, then the button right under it, with no line between; the button dark,
// square-cornered and its words in capitals (ADD TO BAG), whatever words Common Buttons gives it.
const BOTTOM_BAR: ProductPageBottomBar01Props = {
  showPriceDivider: false,
  buttonColor: "colors.text",
  buttonTextColor: "colors.background",
  buttonRadius: 2,
  labelTypography: { textTransform: "uppercase", letterSpacing: 0.5 },
};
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
  const recommended = useLLGroup(["variantSelector", "tile9"], RECOMMENDATIONS, commonButtons.productRecommendations);
  const loadError = useLLGroup(["variantSelector", "tile7"], LOAD_ERROR);

  return (
    <SheetPage onClose={page.close} closeLabel={COPY.closeLabel}>
      <ScrollView style={styles.scroller} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <ProductPhotoStrip01
          llPath="variantSelector.tile8"
          {...photoStrip}
          {...page.photoStrip}
          // The full-screen photo gallery's controls and thumbnail bar clear the status bar and home indicator.
          topInset={insets.top}
          bottomInset={insets.bottom}
        />
        <ProductTitle01 llPath="variantSelector.tile1" {...title} {...page.productTitle} />
        <VariantSelector01 llPath="variantSelector.tile2" {...picker} {...page.variantPicker} />
        <ProductDescription01 llPath="variantSelector.tile3" {...description} {...page.description} />
        <ProductRecommendations01 llPath="variantSelector.tile9" {...recommended} {...page.recommendations} />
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
