import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import {
  featuredFirst,
  firstNameOf,
  liveAttributionSourceFor,
  liveCartAttributesFor,
  useLiveSession,
  useLiveShow,
  type LiveStream,
} from "@tiledev/sdk-apptile-live-selling";
import { formatMoney, productShareUrl, useQuickAdd, useWishlist, type Product } from "@tiledev/sdk-shopify";
import { useCallback, useMemo } from "react";
import { Platform, Share } from "react-native";
import type { LiveCartChip, LiveFeaturedProduct, LiveSoldChip } from "@/components/modules";
import { useAnalytics } from "@/core/providers";
import { isAuctioned } from "@/core/utils/auction";
import { quickAddRoutes, variantPageParams, type ShowCredit } from "@/navigation/variantPage";

type LiveRoute = RouteProp<{ Live: { streamId?: string } | undefined }, "Live">;

/**
 * Everything an add from a live show carries, for one product (Freckled Poppy's `performAdd`): the
 * line's `_stream_id` (`liveCartAttributesFor`), the 0.8 attribution source (`liveAttributionSourceFor`),
 * the show for `streamAddToCart` (`streamType: "live-stream"`, old Amore's), and the room's announcement
 * with the lot's number. **Only while the show's record says it is live** (the SDK's own gate): after
 * it ends an add is the app's own, and there is no room to tell. Pure: `useLiveShop` reads it at the tap.
 */
export function liveShowCredit(show: Pick<LiveStream, "streamingId" | "status"> | null, lotNumber: string | null): ShowCredit {
  const lineAttributes = liveCartAttributesFor(show);
  if (!show || lineAttributes.length === 0) return {};
  return {
    lineAttributes,
    addedFromShow: { streamType: "live-stream", streamId: show.streamingId },
    attributionSource: liveAttributionSourceFor(show) ?? undefined,
    announceToLiveRoom: { lotNumber },
  };
}

/**
 * The variant page's route params for a lot on an auction show (decided 2026-10-05, Head of Engineering:
 * "Size sheet over show"): the product's details with the product page's auction notice and no Add to
 * Cart. No live credit and no announcement: nothing can be added from it, as the shopper bids from the
 * show.
 */
export function auctionLotPageParams(product: Pick<Product, "handle">) {
  return { handle: product.handle, beingAuctioned: true };
}

/**
 * The phone's share sheet with a product's link (the product page's and Replay's share): its page on
 * the store (`productShareUrl`). iOS takes the link as `url`, Android as text. Nothing without a link.
 */
export async function shareProduct(product: Product): Promise<void> {
  const url = productShareUrl(product);
  if (!url) return;
  try {
    await Share.share(Platform.OS === "ios" ? { url } : { message: url });
  } catch {
    // Dismissed, or no share sheet (the web preview without the browser's share).
  }
}

/**
 * The Live screen's shopping (phase 3 of the "Live player plan": shop and cart; docs/ARCHITECTURE.md
 * "Live shop today"), so the screen stays plain tiles. Reads the app's live session, as `useLivePage`
 * does, for the show the route names.
 *
 * - **The featured product** (`LiveProductCard01`): the session's `activeProduct`, with its lot number
 *   (`sellId`; the SDK re-reads the record when the host features a lot, so a number issued at show time
 *   arrives; the card shows it only when the Live Layer turns it on). A tap on the card opens the
 *   product (`openProduct`, below); share opens the phone's share sheet with the product's link
 *   (`shareProduct`, old Amore's). On an auction show: where bidding starts, no Buy and no lot badge,
 *   no share (decided 2026-10-05, Head of Engineering: "Share icon should be hidden for live
 *   auctions"), and "Waiting for the next lot…" while nothing is featured; the round's bid, state and
 *   leader are `useLiveAuction`'s.
 * - **The Shop button** (`LiveShopButton01`) and its sheet: every product on the show, the featured one
 *   first and marked (the SDK's `featuredFirst`), each with its lot number. A pick opens the product (`openProduct`); quick add as
 *   everywhere. On an auction show too: there its sheet lists the lots instead (`useLiveAuction`, phase
 *   4), and a pick opens the lot.
 * - **What a tap on a product opens** (`openProduct`; decided 2026-10-05, Head of Engineering: "Size
 *   sheet over show"): the variant page over the playing show. On a live show it is for buying, with the
 *   live credit. On an auction show it is the lot's details in auction mode (`auctionLotPageParams`): the
 *   product page's auction notice, no Add to Cart, no credit and no announcement; the shopper bids from
 *   the show.
 * - **Buying goes through the variant page** (`VariantSelector`), over the playing show, as Replay's
 *   products do; no product sheet of the Live screen's own. Every add from here carries the live credit
 *   (`liveShowCredit`) and, once it lands, is announced to the room (`announceToLiveRoom`, handled by
 *   the variant page and quick add with `announceAddToLiveRoom`). Signed out, shopping is open, as
 *   Freckled Poppy's; Cart Hold claims through the cart's guard, as for every add.
 * - **The room's chips:** "just sold" (`session.sold`, `LiveSoldChips01`) and "added to cart"
 *   (`session.cartAnnouncements`, `LiveCartChips01`, not on an auction show, as Freckled Poppy's). A
 *   name the room sent is shown by its first word (the SDK's `firstNameOf`); the SDK hands out no name
 *   as an email.
 * - **Nothing shows** until the session holds this show's record (`useLiveShow`). It never holds a
 *   rehearsal the shopper can't see (the SDK's `hiddenShows`). The web preview's session is always
 *   "ended" with no show, so none of these tiles draw there.
 */
export function useLiveShop() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const streamId = useRoute<LiveRoute>().params?.streamId ?? "";
  // The SDK's session: it changes only on the room's events, never on a clock ("Live auctions today").
  const session = useLiveSession<Product>();
  const wishlist = useWishlist();

  // The session's record once it is this show's: right after the pin it can still hold the last show's.
  const { show, onAir, capabilities } = useLiveShow(streamId);
  const hidden = !show;
  const isAuction = capabilities.canBid;

  // ─── The products ──────────────────────────────────────────────────────────────────────────────
  const featured = show ? session.activeProduct : null;
  const featuredProduct = featured?.raw ?? null;
  const featuredId = featuredProduct?.id ?? null;
  /** The show's Shopify products, the featured one first: the shopper who taps Shop wants what the host holds up. */
  const products = useMemo(
    () => featuredFirst(session.products.flatMap((lot) => (lot.raw ? [lot.raw] : [])), featuredId),
    [session.products, featuredId],
  );
  /** Each product's lot number, by product id: the number the host reads out. */
  const lotNumbers = useMemo<Record<string, string>>(
    () => Object.fromEntries(session.products.flatMap((lot) => (lot.raw && lot.sellId ? [[lot.raw.id, lot.sellId]] : []))),
    [session.products],
  );
  const auctionProductIds = useMemo(() => products.filter(isAuctioned).map((product) => product.id), [products]);

  // ─── Buying ────────────────────────────────────────────────────────────────────────────────────
  const creditFor = useCallback((product: Product) => liveShowCredit(show, lotNumbers[product.id] ?? null), [show, lotNumbers]);
  const analytics = useAnalytics();
  const quickAdd = useQuickAdd(quickAddRoutes(nav, { credit: creditFor, track: analytics.track }));
  const openVariantPage = useCallback(
    (product: Product) => nav.navigate("VariantSelector", variantPageParams(product, creditFor(product))),
    [nav, creditFor],
  );
  const openLotPage = useCallback((product: Product) => nav.navigate("VariantSelector", auctionLotPageParams(product)), [nav]);
  /** A tap on a product, on the card or in the Shop sheet: a lot's details on an auction show, else the variant page to buy it. */
  const openProduct = isAuction ? openLotPage : openVariantPage;

  // ─── The featured card ─────────────────────────────────────────────────────────────────────────
  // The lot's opening bid, joined onto the product from the record by the SDK.
  const startingBid = isAuction && featured ? (featured.baseBidPrice ?? null) : null;
  const featuredCard = useMemo<LiveFeaturedProduct | null>(
    () =>
      featuredProduct
        ? {
            id: featuredProduct.id,
            title: featuredProduct.title,
            price: formatMoney(featuredProduct.priceRange.min),
            imageUrl: featuredProduct.featuredImage?.url ?? featuredProduct.images[0]?.url ?? null,
            // No lot badge on an auction lot: a bidder bids, they don't buy by the number (Freckled Poppy's).
            lotNumber: isAuction ? null : (featured?.sellId ?? null),
            startingBid:
              startingBid != null ? formatMoney({ amount: String(startingBid), currencyCode: featuredProduct.priceRange.min.currencyCode }) : null,
          }
        : null,
    [featuredProduct, featured?.sellId, isAuction, startingBid],
  );

  // ─── The room's chips ──────────────────────────────────────────────────────────────────────────
  const soldChips = useMemo<LiveSoldChip[]>(
    () => session.sold.map((card) => ({ id: card.id, quantity: card.quantity, productName: card.productName, lotNumber: card.sellId })),
    [session.sold],
  );
  const cartChips = useMemo<LiveCartChip[]>(
    () =>
      session.cartAnnouncements.map((card) => ({
        id: card.id,
        name: firstNameOf(card.userName),
        productTitle: card.productTitle,
        lotNumber: card.sellId,
      })),
    [session.cartAnnouncements],
  );

  return {
    productCard: {
      visible: !hidden,
      product: featuredCard,
      // An auction has gaps between lots: the slot keeps its place rather than leave the frame empty.
      betweenLots: isAuction && !featuredProduct && onAir,
      canBuy: !isAuction,
      // No share on an auction show (decided 2026-10-05, Head of Engineering).
      canShare: !isAuction,
      favorite: !!featuredProduct && wishlist.has(featuredProduct.id),
      onOpenProduct: () => {
        if (featuredProduct) openProduct(featuredProduct);
      },
      onToggleFavorite: () => {
        if (featuredProduct) void wishlist.toggle(featuredProduct);
      },
      onShare: () => {
        if (featuredProduct) void shareProduct(featuredProduct);
      },
    },
    shopButton: {
      // On an auction show too: there its sheet lists the lots (`useLiveAuction`'s `shopButton.lots`).
      visible: !hidden,
      products,
      onScreenProductId: featuredId,
      lotNumbers,
      favoriteIds: wishlist.ids,
      auctionProductIds,
      onPressProduct: openProduct,
      onToggleFavorite: (product: Product) => void wishlist.toggle(product),
      onQuickAdd: quickAdd.add,
      addingProductIds: quickAdd.addingProductIds,
    },
    soldChips: { visible: !hidden, chips: soldChips },
    // An auction sells by bidding: its room has no carts to announce (Freckled Poppy's).
    cartChips: { visible: !hidden && !isAuction, chips: cartChips },
  };
}
