import { StackActions, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import {
  sizedImageUrl,
  useProductPage,
  type AttributionSource,
  type CartLineAttribute,
  type ProductLike,
  type ProductVariant,
} from "@tiledev/sdk-shopify";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { InteractionManager } from "react-native";
import type { StripPhoto, ZoomPhoto } from "@/components/modules";
import { showAddToCartEvent, type AddedFromShow } from "@tiledev/sdk-analytics-core";
import { announceAddToLiveRoom, type LiveRoomAnnouncement } from "@/core/liveRoom";
import { useAnalytics } from "@/core/providers";
import { isAuctioned } from "@/core/utils/auction";
import { CARD_IMAGE, PRODUCT_PAGE_IMAGE } from "@/core/utils/images";
import { useProductPurchase } from "./useProductPurchase";
import { useQuickAdd } from "./useQuickAdd";
import { useStartCheckout } from "./useStartCheckout";

/** The photo beside the title and the "Success!" sheet's: up to 96pt wide at 3×. */
const THUMB_PIXELS = 288;
/** The photo strip's cards: up to 160pt wide at 3×. */
const STRIP_PIXELS = 480;
/** The full-screen photo gallery, as the product page's: Shopify never upscales, so this is the original wherever that is smaller. */
const ZOOM_PIXELS = 2048;
/** The full-screen photo gallery's thumbnail bar, as the product page's: up to 80pt at 3×. */
const ZOOM_THUMBNAIL_PIXELS = 240;

/** A photo at the strip's size: the copy its card draws, and the one the full-screen gallery grows out of. */
const stripImageUrl = (posterUrl: string) => sizedImageUrl(posterUrl, STRIP_PIXELS) ?? posterUrl;

/**
 * Everything the variant page wires, so the screen stays plain tiles. The page is for choosing a
 * variant and adding it (docs/ARCHITECTURE.md §6.2 rule 13): the product page's own logic
 * (`useProductPage` + `useProductPurchase`) in a sheet any screen opens with
 * `navigate("VariantSelector", { handle, variantId? })`.
 *
 * - **An add** opens the bottom bar's "Success!" sheet with the one-button bar; the two-button bar
 *   shows the add itself (`showSuccessSheet: false`).
 * - **Closing "Success!"** (Continue Shopping, its close button) closes the page too: the shopper is
 *   done here and goes back to where they were. Checkout does the same once it opens.
 * - **View Cart** and **joining the waitlist** close the page; View Cart then opens the cart.
 * - A product that can't be read shows the load error, whose button closes the page.
 * - **Laid out as Freckled Poppy's product sheet** (2026-10-05): the chosen variant's photo beside the
 *   title, the favourite star (the product page's, `useProductPage().favorite`), and a strip of the
 *   product's photos. The strip waits for the full product (the preview has no gallery), holding its
 *   place meanwhile, and shows only with two photos or more: the title's photo is the first.
 * - **A tap on a strip photo opens the full-screen photo gallery** on it (2026-10-05, Head of
 *   Engineering: "I should be able to open photo in zoom mode similar to slider in PDP"): the strip's own
 *   copy of the product page's gallery. `zoomPhotos` are built as the product page builds its gallery's
 *   (stills only, 2048 to zoom into, 240 for the thumbnails), except that each grows out of the strip's
 *   480 copy, the one already in memory. The gallery is a Modal inside the strip, not a route: the page
 *   stays the route on top, so a Live or Replay screen under it still counts it as a sheet over it and
 *   the show plays on.
 * - **Credited to a show** when the screen that opened it says so (the Replay screen, 2026-10-05):
 *   `lineAttributes` go on every line this page adds (the SDK's `replayCartAttributesFor`, so the order
 *   carries `_replay_id`), and every add that lands also sends the show's copy for `addedFromShow`
 *   (`showAddToCartEvent`: `replayAddToCart` from a recording, `streamAddToCart` live; SDK move 7),
 *   beside the ordinary `addToCart`. `attributionSource` goes with every add too (sdk-shopify's
 *   `useProductPage({ source })`, SDK move 6), so the cart's `_apptile_attribution` counts the units
 *   for the show. Without them the page adds as it always has.
 * - **Told to the live room** when the Live screen opens it (`announceToLiveRoom`, its lot number):
 *   every add that lands is announced to the show's room (`announceAddToLiveRoom`), which every phone
 *   watching shows as a cart chip. A refused add is never announced. The Live screen also passes the
 *   live credit above (`_stream_id`, `streamType: "live-stream"`); docs/ARCHITECTURE.md "Live shop today".
 * - **A lot on an auction show** (`beingAuctioned`, set only by the Live screen; decided 2026-10-05,
 *   Head of Engineering: "Size sheet over show"): the product's details with the product page's auction
 *   notice, the title's badge and the bar's "This item is being auctioned", and no Add to Cart, whatever
 *   the product's tags say. The shopper bids from the show. The Live screen passes no credit and no
 *   announcement with it, and nothing can be added from here, so nothing is credited or announced.
 */
export function useVariantSelectorPage({
  handle,
  variantId,
  showSuccessSheet,
  lineAttributes,
  addedFromShow,
  attributionSource,
  announceToLiveRoom,
  beingAuctioned = false,
}: {
  handle: string;
  variantId?: string;
  showSuccessSheet: boolean;
  /** Put on every line this page adds (e.g. `_replay_id`, `_stream_id`). */
  lineAttributes?: CartLineAttribute[];
  /** The show each add is credited to in analytics (`streamAddToCart` live, `replayAddToCart` for a recording). */
  addedFromShow?: AddedFromShow;
  /** Where each add came from (a live show, a replay), for the cart's `_apptile_attribution`. */
  attributionSource?: AttributionSource;
  /** Tell the live show's room about every add that lands (the Live screen's products). */
  announceToLiveRoom?: LiveRoomAnnouncement;
  /** A lot on an auction show (the Live screen's): the auction notice and no add, as the product page shows a product under auction. */
  beingAuctioned?: boolean;
}) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const [successSheetVisible, setSuccessSheetVisible] = useState(false);
  const close = useCallback(() => nav.goBack(), [nav]);
  // "You May Also Like" is read once the sheet has slid up, so it costs the opening nothing.
  const [sheetOpened, setSheetOpened] = useState(false);
  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => setSheetOpened(true));
    return () => task.cancel();
  }, []);
  // Add to Cart on "You May Also Like" (when Common Buttons turns it on): this sheet, for that product.
  const quickAdd = useQuickAdd();
  // What an add was of, for its show event: the add's callback is handed over before the page has it.
  const chosen = useRef<{ product: ProductLike | null; variant: ProductVariant | null }>({ product: null, variant: null });

  const productPage = useProductPage(handle, {
    imageTransform: PRODUCT_PAGE_IMAGE,
    // The product page's auction rule (the `SEARCH-BLOCKED` tag); a lot on an auction show is always under auction.
    isBlocked: beingAuctioned ? () => true : isAuctioned,
    initialVariantId: variantId,
    // Under the description (2026-10-08): the product page's "You May Also Like", in the grids' card size.
    recommendations: { enabled: sheetOpened, imageTransform: CARD_IMAGE },
    attributes: lineAttributes?.length ? lineAttributes : undefined,
    source: attributionSource,
    onAdded: () => {
      const { product, variant } = chosen.current;
      if (addedFromShow && product) {
        const showAdd = showAddToCartEvent(product, variant, addedFromShow);
        analytics.track(showAdd.name, showAdd.properties);
      }
      // `onAdded` is the SDK's landed add only (a refusal is `onRefused`): the room reads the chip as "it is going".
      if (announceToLiveRoom && product) announceAddToLiveRoom(product.title, announceToLiveRoom);
      if (showSuccessSheet) setSuccessSheetVisible(true);
    },
  });
  const purchase = useProductPurchase(productPage, { onJoinedWaitlist: close });
  const startCheckout = useStartCheckout();
  const { shown: displayedProduct, selection, status } = productPage;
  chosen.current = { product: displayedProduct, variant: selection.variant ?? null };
  const photoUrl = sizedImageUrl(selection.variant?.image?.url ?? productPage.media.firstImageUrl, THUMB_PIXELS);
  // The strip's photos and the same photos for its full-screen gallery: stills only, in the gallery's order.
  const stripPhotos = useMemo<{ photos: StripPhoto[]; zoomPhotos: ZoomPhoto[] }>(() => {
    const stills = productPage.media.items.flatMap((item) => (item.kind === "image" && item.posterUrl ? [{ item, posterUrl: item.posterUrl }] : []));
    // The strip leads the sheet (2026-10-08; the title's photo is off), so it shows one photo too.
    if (stills.length < 1) return { photos: [], zoomPhotos: [] };
    return {
      photos: stills.map(({ item, posterUrl }) => ({ id: item.id, url: stripImageUrl(posterUrl), alt: item.alt })),
      zoomPhotos: stills.map(({ item, posterUrl }) => ({
        id: item.id,
        // The strip's own copy, already in memory: the photo grows out of its card from it at once.
        previewUrl: stripImageUrl(posterUrl),
        url: sizedImageUrl(posterUrl, ZOOM_PIXELS) ?? posterUrl,
        thumbUrl: sizedImageUrl(posterUrl, ZOOM_THUMBNAIL_PIXELS) ?? posterUrl,
        width: item.width,
        height: item.height,
        alt: item.alt,
      })),
    };
  }, [productPage.media.items]);

  async function checkout() {
    const result = await startCheckout.open();
    if (result === "none") return;
    setSuccessSheetVisible(false);
    // Checkout opened: the shopper is done here. Sent to the cart instead: the page stays under it.
    if (result === "opened") close();
  }

  return {
    close,
    productTitle: {
      title: displayedProduct?.title,
      auctioned: status === "blocked",
      lowStock: selection.lowStock,
      imageUrl: photoUrl,
      isFavorite: productPage.favorite.isFavorite,
      onToggleFavorite: displayedProduct ? () => void productPage.favorite.toggle() : undefined,
    },
    variantPicker: { groups: selection.optionStates, onSelect: selection.setOption },
    description: { blocks: productPage.description.blocks },
    recommendations: {
      ...quickAdd,
      products: productPage.recommendations.products,
      // That product's page, in this sheet's place: back returns to the screen under the sheet.
      onPressProduct: (product: { handle: string }) => nav.dispatch(StackActions.replace("Product", { handle: product.handle })),
    },
    photoStrip: {
      photos: stripPhotos.photos,
      zoomPhotos: stripPhotos.zoomPhotos,
      // The full product, which brings the gallery, is still on its way.
      loading: !productPage.product && !productPage.notFound && !productPage.error,
    },
    bottomBar: {
      ...purchase.bottomBar,
      onViewCart: () => {
        close();
        nav.navigate("Cart");
      },
      sheetVisible: successSheetVisible,
      sheetTitle: displayedProduct?.title,
      sheetPrice: purchase.price,
      sheetImageUrl: photoUrl,
      checkingOut: startCheckout.checkingOut,
      onCloseSheet: () => {
        setSuccessSheetVisible(false);
        close();
      },
      onCheckout: () => void checkout(),
    },
    loadError: {
      visible: !displayedProduct && (productPage.notFound || !!productPage.error),
      onAction: close,
    },
  };
}
