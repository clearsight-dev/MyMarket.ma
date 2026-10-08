import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import {
  formatMoney,
  parsePriceFilterInput,
  stockCeiling,
  useCart,
  useShopify,
  useWaitlist,
  useWishlist,
  waitlistActionFor,
  type StandaloneVariant,
} from "@tiledev/sdk-shopify";
import { useCallback, useMemo, useState } from "react";
import { WAITLIST_READY_FILTER, WAITLIST_WAITING_FILTER, type WaitlistGridItem } from "@/components/modules";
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
 * Ready for you: a size the shopper can buy now, or already has in the cart ("In your cart" counts as
 * ready: decided 2026-10-08, Head of Engineering). Everything else still waits, a size being auctioned
 * included (the same day: "Waiting, note Being auctioned").
 */
export function isReady(action: WaitlistGridItem["action"]) {
  return action === "preorder" || action === "addToCart" || action === "inCart";
}

/** Sizes ready for you first (C6, 2026-10-08), each group in the order given (the waitlist's, newest first). */
export function readyFirst<T extends { action: WaitlistGridItem["action"] }>(cards: T[]): T[] {
  return [...cards.filter((card) => isReady(card.action)), ...cards.filter((card) => !isReady(card.action))];
}

/** A size's price as a number, for the price filter. None for a price that isn't one. */
function priceAmountOf(variant: StandaloneVariant): number | null {
  const amount = Number(variant.price.amount);
  return Number.isFinite(amount) ? amount : null;
}

/**
 * The sizes the shopper's filters leave, in the order given. Status keeps the ticked groups (none
 * ticked keeps both); price keeps a size within the range, either end open. A filter it doesn't know
 * is ignored rather than emptying the grid.
 */
export function filterWaitlist<T extends { action: WaitlistGridItem["action"]; priceAmount: number | null }>(items: T[], selectedFilters: string[]): T[] {
  const wantsReady = selectedFilters.includes(WAITLIST_READY_FILTER);
  const wantsWaiting = selectedFilters.includes(WAITLIST_WAITING_FILTER);
  const price = selectedFilters.map(parsePriceFilterInput).find((range) => range !== null) ?? null;
  return items.filter((item) => {
    if (wantsReady !== wantsWaiting && isReady(item.action) !== wantsReady) return false;
    if (price && item.priceAmount !== null) {
      if (price.min !== undefined && item.priceAmount < price.min) return false;
      if (price.max !== undefined && item.priceAmount > price.max) return false;
    }
    return true;
  });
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
 *
 * The C6 layout (decided 2026-10-08, Head of Engineering): sizes the shopper can buy now come first, and
 * the header's filter sheet narrows the list by Status (Ready for you, Waiting) and Price, here on the
 * phone (`filterWaitlist`). Remove takes a size off at once, with no undo (the same day: "just remove it").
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
  // The shopper's filters (C6, decided 2026-10-08): applied here, on the phone, never sent anywhere.
  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);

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
  // Every size, ready ones first (C6, 2026-10-08), each group newest first as stored.
  const allItems = useMemo(() => {
    const cards = loadedVariants.map((variant) => {
      const addedAtMs = addedAt.get(variant.id) ?? 0;
      return {
        id: variant.id,
        title: variant.product.title,
        variantTitle: variant.title,
        price: formatMoney(variant.price),
        priceAmount: priceAmountOf(variant),
        imageUrl: photoOf(variant),
        hasVideo: variant.product.hasVideo,
        addedOn: addedAtMs ? DATE.format(addedAtMs) : null,
        action: cardActionFor(variant, cart),
        favorite: favorites.has(variant.product.id),
        busy: busy === variant.id,
      } satisfies WaitlistGridItem & { priceAmount: number | null };
    });
    return readyFirst(cards);
  }, [loadedVariants, addedAt, favorites, busy, cart]);
  const items = useMemo<WaitlistGridItem[]>(
    () => filterWaitlist(allItems, selectedFilters).map(({ priceAmount: _priceAmount, ...card }) => card),
    [allItems, selectedFilters],
  );
  const prices = allItems.map((card) => card.priceAmount).filter((amount): amount is number => amount !== null);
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
      // The filters leave nothing, though there are sizes: the grid says so under the header.
      noMatch: allItems.length > 0 && items.length === 0,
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
    header: {
      count: allItems.length,
      shownCount: items.length,
      readyCount: allItems.filter((card) => isReady(card.action)).length,
      waitingCount: allItems.filter((card) => !isReady(card.action)).length,
      lowestPrice: prices.length ? Math.min(...prices) : null,
      highestPrice: prices.length ? Math.max(...prices) : null,
      selectedFilters,
      filterSheetVisible,
      onPressFilter: () => setFilterSheetVisible(true),
      onCloseFilterSheet: () => setFilterSheetVisible(false),
      onApplyFilters: (selected: string[]) => {
        setSelectedFilters(selected);
        setFilterSheetVisible(false);
      },
      onRemoveFilter: (input: string) => setSelectedFilters((current) => current.filter((selected) => selected !== input)),
    },
    empty: {
      visible: empty,
      onAction: () => nav.navigate("Tabs", { screen: "Home" }),
    },
  };
}
