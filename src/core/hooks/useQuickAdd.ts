import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { stockCeiling, useCart, type AttributionSource, type CartLineAttribute, type Product } from "@tiledev/sdk-shopify";
import { useCallback, useRef, useState } from "react";
import { showAddToCartEvent, type AddedFromShow } from "@tiledev/sdk-analytics-core";
import { announceAddToLiveRoom, type LiveRoomAnnouncement } from "@/core/liveRoom";
import { useAnalytics } from "@/core/providers";

/**
 * What credits an add to a show: the Replay screen's (`lineAttributes`, `addedFromShow`,
 * `attributionSource`) and the Live screen's (all four). Every field is optional; without any, an add is
 * the app's own.
 */
export interface ShowCredit {
  /** Put on the cart line (`_replay_id`, `_stream_id`), so the order carries the show. */
  lineAttributes?: CartLineAttribute[];
  /** The show each landed add is reported against (`streamAddToCart` live, `replayAddToCart` for a recording). */
  addedFromShow?: AddedFromShow;
  /**
   * sdk-shopify's attribution source for the cart's `_apptile_attribution` counts (App.tsx turns the
   * SDK's `attribution` on). This hook's own add passes it to `addLine`, and the variant page to
   * `useProductPage({ source })` (`AddToCartInput.source`, SDK move 6, 2026-10-06).
   */
  attributionSource?: AttributionSource;
  /** Tell the live show's room once the add lands (the Live screen's products only). */
  announceToLiveRoom?: LiveRoomAnnouncement;
}

/**
 * The variant page's route params for a product, carrying a show's whole credit (the attribution
 * source too, since SDK move 6, 2026-10-06).
 */
export function variantPageParams(product: Pick<Product, "handle">, credit: ShowCredit) {
  const { lineAttributes, addedFromShow, attributionSource, announceToLiveRoom } = credit;
  return {
    handle: product.handle,
    ...(lineAttributes?.length ? { lineAttributes } : {}),
    ...(addedFromShow ? { addedFromShow } : {}),
    ...(attributionSource ? { attributionSource } : {}),
    ...(announceToLiveRoom ? { announceToLiveRoom } : {}),
  };
}

/**
 * Quick Add to Cart from a product card (the Settings panel's Common Buttons turn it on; decided
 * 2026-10-04, Head of Engineering). A product with one variant, in stock, has nothing to choose, so
 * it is added here, with the stock as the ceiling (the SDK's "Added to cart" toast, or its refusal,
 * follows). Every other product opens the variant page to choose a size. The card has already
 * disabled the button for a product that can't be bought.
 *
 * Every screen with product cards passes `onQuickAdd` and `addingProductIds` to them.
 *
 * **Credited to a show** when the cards are a show's products (the Replay screen's shop sheet and the
 * Live screen's, 2026-10-05): `credit`, or `credit(product)` where it differs by product (a live show's
 * lot numbers). `lineAttributes` go on the line, and an add that lands also sends the show's copy of it
 * for `addedFromShow` (sdk-analytics-core's `showAddToCartEvent`: `streamAddToCart`, or `replayAddToCart`
 * for a recording) and, with `announceToLiveRoom`, tells the live show's room; `attributionSource` is
 * counted in the cart's `_apptile_attribution`. The variant page, when it opens, gets the same and does
 * the same.
 */
export function useQuickAdd(credit: ShowCredit | ((product: Product) => ShowCredit) = {}) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const { addLine } = useCart();
  // Products whose add is in flight: their cards show a spinner and take no second tap.
  const [addingProductIds, setAddingProductIds] = useState<string[]>([]);
  // Read at the tap, so the callback keeps one identity while the screen's show changes.
  const latestCredit = useRef(credit);
  latestCredit.current = credit;

  const quickAdd = useCallback(
    async (product: Product) => {
      const creditNow = latestCredit.current;
      const productCredit = typeof creditNow === "function" ? creditNow(product) : creditNow;
      const { lineAttributes, addedFromShow, attributionSource, announceToLiveRoom } = productCredit;
      const attributes = lineAttributes?.length ? lineAttributes : undefined;
      const [onlyVariant, ...otherVariants] = product.variants;
      if (onlyVariant && otherVariants.length === 0 && onlyVariant.availableForSale) {
        setAddingProductIds((adding) => [...adding, product.id]);
        try {
          const result = await addLine({
            merchandiseId: onlyVariant.id,
            quantity: 1,
            maxQuantity: stockCeiling(onlyVariant),
            attributes,
            ...(attributionSource ? { source: attributionSource } : {}),
          });
          if (result.ok && addedFromShow) {
            const showAdd = showAddToCartEvent(product, onlyVariant, addedFromShow);
            analytics.track(showAdd.name, showAdd.properties);
          }
          // Only a line that landed: the room reads the chip as "it is going".
          if (result.ok && announceToLiveRoom) announceAddToLiveRoom(product.title, announceToLiveRoom);
        } catch {
          // The SDK has already raised its alert for the failed add.
        } finally {
          setAddingProductIds((adding) => adding.filter((id) => id !== product.id));
        }
        return;
      }
      nav.navigate("VariantSelector", variantPageParams(product, productCredit));
    },
    [addLine, nav, analytics],
  );

  return { onQuickAdd: (product: Product) => void quickAdd(product), addingProductIds };
}
