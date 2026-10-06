import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import {
  formatMoney,
  stockCeiling,
  useCart,
  useShopify,
  useWaitlist,
  useWishlist,
  waitlistActionFor,
  type StandaloneVariant,
} from "@tiledev/sdk-shopify";
import { useCallback, useMemo, useState } from "react";
import type { WaitlistGridItem } from "@/components/modules";
import { isAuctioned } from "@/core/utils/auction";
import { cardPhotoUrl } from "@/core/utils/images";
import { usePrefetchPhotos } from "./usePrefetchPhotos";
import { useStartCheckout } from "./useStartCheckout";

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });


const photoOf = (variant: StandaloneVariant) => variant.image?.url ?? variant.product.featuredImage?.url ?? null;

/**
 * The card's footer: sdk-shopify's `waitlistActionFor`, with the product page's auction rule. An add the
 * stock check would refuse is never offered (a unit must be left beyond what the cart holds). A product
 * under auction can't be bought here: the card says "Being auctioned" (decided 2026-10-06, Head of
 * Engineering), with no button.
 */
export function cardActionFor(variant: StandaloneVariant, cart: Parameters<typeof waitlistActionFor>[1]): WaitlistGridItem["action"] {
  const action = waitlistActionFor(variant, cart, { blocked: isAuctioned(variant.product) });
  return action === "blocked" ? "auctioned" : action;
}

/**
 * Everything the Waitlist tab wires, so the screen stays plain tiles. The list is sdk-shopify's
 * waitlist: kept on the device with each size's details (`WAITLIST` in src/config), so the tab draws
 * offline. Every visit fetches stock again, as production did, with the stored cards on screen
 * meanwhile (production blanked the tab with a spinner each time, B13).
 *
 * A card's footer is sdk-shopify's `waitlistActionFor` (SDK move 6, 2026-10-06), the product page's rule:
 * "Preauthorize Now" for a size sold out (a known count of 0 or less) and enrolled in pre-order, "Add
 * to Cart" for one back in stock (decided 2026-10-03; production kept saying "Waiting for restock"),
 * "In your cart" when the cart already holds every unit, else "Waiting for restock". Two decisions of
 * 2026-10-06 (Head of Engineering), where the Waitlist's own rule had differed from the product page's:
 * untracked stock with a plan is "Add to Cart", not a pre-order; and a product under auction (`isAuctioned`,
 * `SEARCH-BLOCKED`) can't be bought here ("Auction notice wins"): the card says "Being auctioned"
 * (decided the same day), with no button, whatever its stock or plan.
 * Either button adds one to the cart, and only an add that landed opens "Success!" (production opened
 * it on a Cart Hold refusal too, B5). The photo opens the product with its video playing (B12).
 */
export function useWaitlistPage() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { ready } = useShopify();
  const waitlist = useWaitlist();
  const wishlist = useWishlist();
  const { addLine, cart } = useCart();
  const startCheckout = useStartCheckout();
  const { refresh } = waitlist;
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [added, setAdded] = useState<StandaloneVariant | null>(null);

  // Stored order, newest first. A size the store no longer has (`null`) is left out; one never fetched
  // (`undefined`: an earlier app's entry, offline since) waits for the next fetch.
  const loadedVariants = useMemo(
    () => waitlist.items.map((item) => item.variant).filter((variant): variant is StandaloneVariant => !!variant),
    [waitlist.items],
  );
  const addedAt = useMemo(() => new Map(waitlist.items.map((item) => [item.variantId, item.addedAt])), [waitlist.items]);
  const hasUnloadedItems = waitlist.items.some((item) => item.variant === undefined);

  const fetchStock = useCallback(() => {
    setFailed(false);
    refresh().catch(() => setFailed(true));
  }, [refresh]);
  useFocusEffect(
    useCallback(() => {
      if (ready) fetchStock();
    }, [ready, fetchStock]),
  );

  const favorites = useMemo(() => new Set(wishlist.ids), [wishlist.ids]);
  const items = useMemo<WaitlistGridItem[]>(
    () =>
      loadedVariants.map((variant) => {
        const addedAtMs = addedAt.get(variant.id) ?? 0;
        return {
          id: variant.id,
          title: variant.product.title,
          variantTitle: variant.title,
          price: formatMoney(variant.price),
          imageUrl: photoOf(variant),
          hasVideo: variant.product.hasVideo,
          addedOn: addedAtMs ? DATE.format(addedAtMs) : null,
          action: cardActionFor(variant, cart),
          favorite: favorites.has(variant.product.id),
          busy: busy === variant.id,
        };
      }),
    [loadedVariants, addedAt, favorites, busy, cart],
  );
  usePrefetchPhotos(useMemo(() => loadedVariants.map((variant) => cardPhotoUrl(photoOf(variant))), [loadedVariants]));

  const variantOf = (item: WaitlistGridItem) => loadedVariants.find((variant) => variant.id === item.id);

  async function addToCart(item: WaitlistGridItem, preorder: boolean) {
    const variant = variantOf(item);
    if (!variant || busy) return;
    setBusy(variant.id);
    try {
      const result = await addLine({
        merchandiseId: variant.id,
        quantity: 1,
        // The plan is what makes checkout authorise the payment rather than take it. Otherwise the
        // stock is the ceiling: Shopify would cap an add past it silently, and "Success!" would lie.
        ...(preorder && variant.sellingPlan ? { sellingPlanId: variant.sellingPlan.id } : { maxQuantity: stockCeiling(variant) }),
      });
      if (result.ok) setAdded(variant);
    } catch {
      // The SDK has already raised its alert for the failed add.
    } finally {
      setBusy(null);
    }
  }

  const empty = ready && loadedVariants.length === 0 && !hasUnloadedItems;

  return {
    grid: {
      hidden: empty,
      items,
      loading: !ready || (loadedVariants.length === 0 && hasUnloadedItems && !failed),
      error: loadedVariants.length === 0 && hasUnloadedItems && failed,
      onRetry: fetchStock,
      onPressItem: (item: WaitlistGridItem, { playVideo }: { playVideo: boolean }) => {
        const variant = variantOf(item);
        if (variant) nav.navigate("Product", { handle: variant.product.handle, ...(playVideo ? { playVideo: "1" } : {}) });
      },
      onToggleFavorite: (item: WaitlistGridItem) => {
        const variant = variantOf(item);
        if (variant) void wishlist.toggle(variant.product.id);
      },
      onRemove: (item: WaitlistGridItem) => void waitlist.remove(item.id),
      onPreorder: (item: WaitlistGridItem) => void addToCart(item, true),
      onAddToCart: (item: WaitlistGridItem) => void addToCart(item, false),
      // The grid's "Success!" sheet, once a card's add landed.
      sheetVisible: !!added,
      sheetTitle: added?.product.title,
      sheetPrice: added ? formatMoney(added.price) : undefined,
      // The card's own photo, already in cache.
      sheetImageUrl: added ? cardPhotoUrl(photoOf(added)) : null,
      checkingOut: startCheckout.checkingOut,
      onCloseSheet: () => setAdded(null),
      onCheckout: async () => {
        if ((await startCheckout.open()) !== "none") setAdded(null);
      },
    },
    heading: { count: loadedVariants.length },
    empty: {
      visible: empty,
      onAction: () => nav.navigate("Tabs", { screen: "Home" }),
    },
  };
}
