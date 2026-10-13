import type { NavigationProp, ParamListBase } from "@react-navigation/native";
import { showAddToCartEvent, type AddedFromShow, type EventProperties } from "@tiledev/sdk-analytics-core";
import type { AttributionSource, CartLineAttribute, Product, ProductLike, ProductVariant, UseQuickAddOptions } from "@tiledev/sdk-shopify";
import { announceAddToLiveRoom, type LiveRoomAnnouncement } from "@/core/services/liveRoom";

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
  /** sdk-shopify's attribution source for the cart's `_apptile_attribution` counts. */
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
 * What an add that landed tells about its show: the show's copy of the add (sdk-analytics-core's
 * `showAddToCartEvent`: `streamAddToCart`, or `replayAddToCart` for a recording) for `addedFromShow`,
 * and, with `announceToLiveRoom`, the live show's room (its cart chip). Nothing without a show. For a
 * landed add only: the room reads the chip as "it is going".
 */
export function reportShowAdd(
  credit: ShowCredit,
  track: (name: string, properties: EventProperties) => void,
  product: ProductLike,
  variant: ProductVariant | null,
): void {
  if (credit.addedFromShow) {
    const showAdd = showAddToCartEvent(product, variant, credit.addedFromShow);
    track(showAdd.name, showAdd.properties);
  }
  if (credit.announceToLiveRoom) announceAddToLiveRoom(product.title, credit.announceToLiveRoom);
}

/** A show's credit for quick adds: one for every product, or one per product (a live show's lot numbers). */
export interface ShowQuickAdd {
  credit: ShowCredit | ((product: Product) => ShowCredit);
  /** The app's analytics `track`, for the show's copy of each add that lands. */
  track: (name: string, properties: EventProperties) => void;
}

/**
 * Where a product card's Quick Add to Cart goes, for sdk-shopify's `useQuickAdd` (decided 2026-10-04,
 * Head of Engineering): a product with a choice to make opens the variant page; one size for sale is
 * added on the spot by the SDK. With a show's credit (the Replay and Live screens' products,
 * 2026-10-05), the line carries the show, the variant page gets the same credit, and an add that lands
 * also sends the show's copy (sdk-analytics-core's `showAddToCartEvent`: `streamAddToCart`, or
 * `replayAddToCart` for a recording) and, with `announceToLiveRoom`, tells the live show's room. Routes
 * and the app's own reports only: no hook (2026-10-13, "Way 1"; it replaced `useQuickAdd`).
 */
export function quickAddRoutes(nav: NavigationProp<ParamListBase>, show?: ShowQuickAdd): UseQuickAddOptions {
  const creditFor = (product: Product): ShowCredit => {
    if (!show) return {};
    return typeof show.credit === "function" ? show.credit(product) : show.credit;
  };
  return {
    credit: (product) => {
      const { lineAttributes, attributionSource } = creditFor(product);
      return { lineAttributes, source: attributionSource };
    },
    onChooseVariant: (product) => nav.navigate("VariantSelector", variantPageParams(product, creditFor(product))),
    onAdded: (product, variant) => {
      if (show) reportShowAdd(creditFor(product), show.track, product, variant);
    },
  };
}
