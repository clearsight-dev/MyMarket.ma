import { useIsFocused, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useClips, useLiveSelling, type ClipItem } from "@tiledev/sdk-apptile-live-selling";
import {
  formatMoney,
  productShareUrl,
  shopify,
  sizedImageUrl,
  useCart,
  useShopify,
  type Product,
} from "@tiledev/sdk-shopify";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Platform, Share } from "react-native";
import type { ClipReelItem } from "@/components/modules";
import { CARD_IMAGE } from "@/core/utils/images";

/** The product bar's photo: 56pt wide at 3×. */
const THUMB_PIXELS = 168;

/** The clip's product: the first the collection lists for it. */
const productIdOf = (clip: ClipItem) => clip.productIds[0] ?? null;

/**
 * Everything the Clips page wires, so the screen stays plain tiles (ported from the earlier app's Clips
 * tab, 2026-10-18; opened now from a rail of clips, `ClipsRail01`, on the clip tapped).
 *
 * - **The reel** is the live-selling gateway's video collection (`useClips`): which clips, in what
 *   order, the video each plays and its poster. The merchant curates it in the dashboard.
 * - **Each clip's product** comes from Shopify, in one read for the whole reel (`shopify.products.byIds`).
 *   A clip whose product the store no longer has is left out: there is nothing to buy from it.
 * - **Playback:** only while the page is on screen; one mute setting for the reel, starting muted.
 * - **Buy** opens the variant page (`VariantSelector`): the product page's tiles in a sheet over the reel.
 * - **Share** sends the product's link, the product page's (`productShareUrl`).
 * - **Close** goes back to where the shopper came from.
 */
export function useClipsPage() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const isFocused = useIsFocused();
  const { ready: liveSellingReady } = useLiveSelling();
  const { ready: shopifyReady } = useShopify();
  const { clips, loading: loadingClips, error: clipsError, refresh: refreshClips } = useClips();
  const { itemCount } = useCart();

  // `useClips` starts reading only once the live-selling SDK is ready, and says `loading` only from
  // then: until it has read once, an empty reel is still loading, not "No clips yet.".
  const [clipsReadStarted, setClipsReadStarted] = useState(false);
  useEffect(() => {
    if (loadingClips) setClipsReadStarted(true);
  }, [loadingClips]);

  // The clips' products by id: `null` for one the store no longer has. Kept across reads, so a
  // refreshed reel only waits for products it hasn't seen.
  const [productsById, setProductsById] = useState<Map<string, Product | null>>(new Map());
  const [productsFailed, setProductsFailed] = useState(false);
  const [productReadCount, setProductReadCount] = useState(0);
  const productIds = useMemo(() => [...new Set(clips.map(productIdOf).filter((id): id is string => !!id))], [clips]);
  const missingIds = productIds.filter((id) => !productsById.has(id));
  const missingKey = missingIds.join(",");

  useEffect(() => {
    if (!shopifyReady || !missingKey) return;
    const ids = missingKey.split(",");
    let stillMounted = true;
    setProductsFailed(false);
    shopify.products
      // The grids' card size: the product store keeps this as the product's card image.
      .byIds(ids, { imageTransform: CARD_IMAGE, keepMissing: true })
      .then((found) => {
        if (!stillMounted) return;
        setProductsById((known) => {
          const next = new Map(known);
          ids.forEach((id, index) => next.set(id, found[index] ?? null));
          return next;
        });
      })
      .catch(() => {
        if (stillMounted) setProductsFailed(true);
      });
    return () => {
      stillMounted = false;
    };
  }, [shopifyReady, missingKey, productReadCount]);

  const reel = useMemo<ClipReelItem[]>(
    () =>
      clips.flatMap((clip) => {
        const productId = productIdOf(clip);
        const product = productId ? productsById.get(productId) : null;
        if (!product) return [];
        return [
          {
            id: clip.id,
            videoUrl: clip.videoUrl,
            posterUrl: clip.posterUrl,
            startMs: clip.startMs,
            endMs: clip.endMs,
            product: {
              title: product.title,
              price: formatMoney(product.priceRange.min),
              imageUrl: sizedImageUrl(product.featuredImage?.url ?? product.images[0]?.url, THUMB_PIXELS),
            },
          },
        ];
      }),
    [clips, productsById],
  );
  const productOfClip = useCallback(
    (clipId: string) => {
      const clip = clips.find((candidate) => candidate.id === clipId);
      const productId = clip ? productIdOf(clip) : null;
      return productId ? (productsById.get(productId) ?? null) : null;
    },
    [clips, productsById],
  );

  const [muted, setMuted] = useState(true);

  async function share(clip: ClipReelItem) {
    const url = productShareUrl(productOfClip(clip.id));
    if (!url) return;
    try {
      // The link is the payload: iOS takes it as `url`, Android as text.
      await Share.share(Platform.OS === "ios" ? { url } : { message: url });
    } catch {
      // A dismissed share sheet rejects on some platforms.
    }
  }

  const waitingForProducts = missingIds.length > 0 && !productsFailed;
  const hasReel = reel.length > 0;

  return {
    hasReel,
    isFocused,
    reel: {
      clips: reel,
      loading: !liveSellingReady || !clipsReadStarted || loadingClips || waitingForProducts,
      error: !!clipsError || productsFailed,
      paused: !isFocused,
      muted,
      onToggleMute: () => setMuted((wasMuted) => !wasMuted),
      onShare: (clip: ClipReelItem) => void share(clip),
      onBuy: (clip: ClipReelItem) => {
        const product = productOfClip(clip.id);
        if (!product) return;
        nav.navigate("VariantSelector", { handle: product.handle });
      },
      onRetry: () => {
        if (productsFailed) setProductReadCount((count) => count + 1);
        void refreshClips();
      },
    },
    header: {
      cartCount: itemCount,
      onClose: () => nav.goBack(),
      onCart: () => nav.navigate("Cart"),
    },
  };
}
