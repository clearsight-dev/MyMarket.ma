import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { holdExpiresAt, isHeld, useRefreshAfterHoldExpiry } from "@tiledev/sdk-apptile-cart-hold";
import { requestCartSync } from "@tiledev/sdk-apptile-cart-sync";
import {
  formatMoney,
  quantityInCart,
  showsInCart,
  stockCeiling,
  useAppDiscountCode,
  useCart,
  withinCeiling,
  type Cart,
  type CartLine,
  type Money,
} from "@tiledev/sdk-shopify";
import { useCallback, useRef, useState } from "react";
import { cartHasShows, checkoutParams, DefaultEvents, streamCheckoutParams } from "@tiledev/sdk-analytics-core";
import { useAnalytics, useLL } from "@/core/providers";
import { isGiveawayPrizeLine, prizeLinePrice, prizesCoveredByGiveawayCodes } from "@tiledev/sdk-apptile-live-selling";
import { GIVEAWAY_PRIZE_KEY } from "@/core/liveSelling";
import { captureError } from "@/core/utils/log";
import { useStartCheckout } from "./useStartCheckout";
import { useStoreCreditOnCart } from "./useStoreCreditOnCart";

/**
 * A line stamped with Amore's prize key (`_isGiveawayItem` only: the SDK's default reads both spellings):
 * it stays one, whatever its price says (production's B9). **The stamp alone** (decided 2026-10-08, Head of
 * Engineering: "Stamp only"): until then a line whose variant was in the wins ledger was a prize too, and a
 * giveaway win often names no variant, so the SDK took the product's first one for it, and a shopper who
 * then bought another size of that product saw it as a prize.
 */
const isGiveawayLine = (line: CartLine) => isGiveawayPrizeLine(line, { keys: [GIVEAWAY_PRIZE_KEY] });

/**
 * Everything the Cart tab wires: the lines, the order note, store credit, the summary and checkout.
 * sdk-shopify's `useCart` does every write; Cart Hold's guard claims and releases around them.
 * Store credit (Apply, Remove, the pre-order rule, its words) is `useStoreCreditOnCart`.
 *
 * - **+ on a reserved line adds the unit as a line of its own,** with its own reservation clock, as
 *   production did (Cart Hold's increase keeps the first line's clock). Lines show oldest first, so it
 *   lands at the bottom, and the list scrolls to it (`scrollToLineId`; 2026-10-09). Otherwise + and − change the
 *   line; − at 1 removes it. + is off at the stock limit, never for a pre-order.
 * - **A pre-order line** (bought on a selling plan) says what checkout takes for it now and what is
 *   charged when it ships: sdk-shopify's `line.sellingPlan`, both for the whole line (Shopify answers
 *   per unit; the SDK multiplies). Its price stays the unit price, as on every line.
 * - **A giveaway prize** (stamped `_isGiveawayItem`) has the gift badge, no controls and no reservation.
 *   It reads "FREE", with the full price struck through, once it is paid for: the store has repriced
 *   the line to nothing, or the cart's giveaway codes cover the prizes' full price wherever Shopify put
 *   them. Otherwise it shows what the line costs (the stamp proves a prize, never a price). Shopify
 *   spreads a giveaway's code over every line of its size, so a paid line of the prize's size took $10
 *   of a $20 code and the prize line read $10 (found 2026-10-08; decided the same day, Head of
 *   Engineering: "Giveaway codes cover all prizes"). A $0 line is no longer one by price alone
 *   (production's B9, which caught a line a 100% code had zeroed). The checks and the price are
 *   sdk-apptile-live-selling's (`isGiveawayPrizeLine`, `prizeLinePrice`, `prizesCoveredByGiveawayCodes`).
 * - **When a reservation runs out** the cart is read again at 1, 30, 60, 90, 120 and 150 seconds, as
 *   production, so the swept line goes: sdk-apptile-cart-hold's `useRefreshAfterHoldExpiry` (SDK move 6,
 *   2026-10-06).
 * - **The app's discount code** (`settings.cart.appDiscountCode`) is applied once per cart, kept with
 *   the codes already on it (`applyDiscountCodes` replaces the set): sdk-shopify's `useAppDiscountCode`
 *   (SDK move 6). A write that fails is logged.
 * - **The summary** (decided 2026-10-08, Head of Engineering, Option A): the subtotal; then what comes off
 *   it, each from what Shopify says it is (sdk-shopify 0.12's `cart.discounts`, not one off shipping, named
 *   by its codes; the store credit's gift cards on its own row); and the total, before tax, on Checkout.
 * - **Checkout** waits for a note still saving, reports `initiateCheckout` (and `streamCheckout` beside it
 *   when the cart's `_apptile_attribution` holds a show's units: sdk-shopify's `showsInCart`, Freckled
 *   Poppy's event, SDK move 7), then `useStartCheckout` (its expired-hold check sends the shopper back
 *   here with `expired`).
 * - `viewCart` on every visit. The "Expired items in your cart" dialog opens from the route's `expired`.
 */
export function useCartPage(options: { expired?: boolean } = {}) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const { cart, loading, addLine, updateLine, removeLine, updateNote, refresh } = useCart();
  const storeCredit = useStoreCreditOnCart(cart);
  const startCheckout = useStartCheckout();
  const appDiscountCode = useLL<string>(["settings", "cart", "appDiscountCode"]);
  const [busyLineIds, setBusyLineIds] = useState<ReadonlySet<string>>(NO_LINES);
  const noteSaving = useRef<Promise<boolean> | null>(null);

  const cartRef = useRef<Cart | null>(cart);
  cartRef.current = cart;

  useFocusEffect(
    useCallback(() => {
      analytics.track(DefaultEvents.VIEW_CART, checkoutParams(cartRef.current));
      // Cart Assist on every visit, as production: another device may have changed the cart.
      requestCartSync();
    }, [analytics]),
  );

  // The app's discount code, once per cart and code.
  useAppDiscountCode(appDiscountCode, { onError: (error) => captureError(error, { at: "cart.appDiscountCode" }) });

  // Read the cart again after the next reservation runs out.
  useRefreshAfterHoldExpiry(cart?.lines, refresh);

  async function withLineBusy(lineId: string, write: () => Promise<unknown>) {
    setBusyLineIds((current) => new Set(current).add(lineId));
    try {
      await write();
    } finally {
      setBusyLineIds((current) => {
        const next = new Set(current);
        next.delete(lineId);
        return next;
      });
    }
  }

  const lineById = (id: string) => cart?.lines.find((line) => line.id === id) ?? null;
  // The line a + on a reserved line just added, which the list scrolls to.
  const [justAddedLineId, setJustAddedLineId] = useState<string | null>(null);

  function increase(id: string) {
    const line = lineById(id);
    if (!line) return;
    if (isHeld(line) && !line.sellingPlanId) {
      const linesBefore = new Set((cart?.lines ?? []).map((cartLine) => cartLine.id));
      void withLineBusy(id, async () => {
        const result = await addLine({ merchandiseId: line.merchandise.id, quantity: 1, maxQuantity: stockCeiling(line.merchandise) });
        // The new line, at the bottom: the list scrolls to it (decided 2026-10-09, Head of Engineering).
        const addedLine = result.ok ? result.cart?.lines.find((cartLine) => !linesBefore.has(cartLine.id)) : undefined;
        if (addedLine) setJustAddedLineId(addedLine.id);
      });
      return;
    }
    void withLineBusy(id, () => updateLine(id, line.quantity + 1));
  }

  function decrease(id: string) {
    const line = lineById(id);
    if (!line) return;
    void withLineBusy(id, () => (line.quantity <= 1 ? removeLine(id) : updateLine(id, line.quantity - 1)));
  }

  function remove(id: string) {
    void withLineBusy(id, () => removeLine(id));
  }

  async function saveNote(note: string | null) {
    const saving = updateNote(note).then(
      () => true,
      (error) => {
        captureError(error, { at: "cart.note" });
        return false;
      },
    );
    noteSaving.current = saving;
    try {
      return await saving;
    } finally {
      if (noteSaving.current === saving) noteSaving.current = null;
    }
  }

  async function checkout() {
    if (noteSaving.current) await noteSaving.current;
    const cartAtCheckout = cartRef.current;
    analytics.track(DefaultEvents.INITIATE_CHECKOUT, checkoutParams(cartAtCheckout));
    // The shows' copy, beside it, only for a cart holding a show's units.
    const shows = showsInCart(cartAtCheckout);
    if (cartHasShows(shows)) analytics.track(DefaultEvents.STREAM_CHECKOUT, streamCheckoutParams(cartAtCheckout, shows));
    await startCheckout.open();
  }

  const lines = cart?.lines ?? [];
  // Shown oldest first, so a line added here (+ on a reserved line adds one) lands at the bottom and
  // the list stays where the shopper is (decided 2026-10-09, Head of Engineering: "adding a line
  // should add at bottom not at top", "Stay where it is"). Shopify lists a cart's newest line first
  // (seen on the iPhone that day: a product-page add landed at the top).
  const linesOldestFirst = [...lines].reverse();
  const empty = !loading && lines.length === 0;
  const subtotal = cart?.cost.subtotalAmount;
  // The summary counts what checkout charges now: a pre-order (Pre-authorize) line is charged nothing until
  // it ships, so a cart of only those shows $0.00 (decided 2026-10-08, Head of Engineering: "its amount
  // should show 0 ... as they are charged 0 at that moment"). Shopify's subtotal and total count it in full.
  const deferred = amountChargedWhenShipped(cart);
  const subtotalNow = lessDeferred(subtotal, deferred);
  // What comes off after the subtotal, each from what Shopify says it is (decided 2026-10-08 with the footer's
  // store credit row, Head of Engineering): the whole cart's discounts (a line's own are already off the
  // subtotal) but not one off shipping (the store's automatic FREESHIP sits on every cart before any shipping
  // is charged), and the store credit's gift cards. The total is never Shopify's `totalAmount`, which may or
  // may not count a gift card (old Amore saw both); it is before tax, as the ⓘ's note says.
  const orderDiscounts = (cart?.discounts ?? []).filter((discount) => !discount.onShipping);
  const orderDiscountCents = orderDiscounts.reduce((sum, discount) => sum + centsOf(discount.amount), 0);
  const creditCents = (cart?.appliedGiftCards ?? []).reduce((sum, card) => sum + centsOf(card.presentmentAmountUsed), 0);
  const currencyCode = subtotalNow?.currencyCode;
  const asMoney = (cents: number) => (currencyCode ? formatMoney({ amount: (cents / 100).toFixed(2), currencyCode }) : null);
  const totalNow = subtotalNow ? asMoney(Math.max(0, centsOf(subtotalNow) - orderDiscountCents - creditCents)) : null;
  // The codes behind the order discount, by name; an automatic one has none.
  const orderDiscountCodes = [...new Set(orderDiscounts.map((discount) => discount.code).filter((code): code is string => !!code))];
  // Every prize is paid for when the cart's giveaway codes cover their full price, wherever Shopify put them.
  const prizesPaidByCodes = prizesCoveredByGiveawayCodes(lines, { keys: [GIVEAWAY_PRIZE_KEY] });

  return {
    empty: { visible: empty, onAction: () => nav.navigate("Tabs", { screen: "Home" }) },
    lines: {
      // The list's own spinner while the cart is first read; hidden once it's known to be empty.
      hidden: !loading && lines.length === 0,
      loading: loading && lines.length === 0,
      items: linesOldestFirst.map((line) => {
        const giveaway = isGiveawayLine(line);
        const preOrder = !!line.sellingPlanId;
        // What checkout takes for the line now and what is charged when it ships (the SDK's, for the
        // whole line); unknown on a cart read before the SDK asked for them.
        const plan = line.sellingPlan;
        const expiry = giveaway ? null : holdExpiresAt(line);
        const prize = prizeLinePrice(line);
        return {
          id: line.id,
          title: line.product?.title ?? line.merchandise.title,
          variantTitle: line.merchandise.title,
          imageUrl: line.merchandise.image?.url ?? null,
          // A prize costs what the store repriced it to (usually nothing); every other line, its unit price.
          price: formatMoney(giveaway ? prize.nowPerUnit : line.merchandise.price),
          costsNothing: giveaway && (prize.costsNothing || prizesPaidByCodes),
          fullPrice: giveaway && (prize.repriced || prizesPaidByCodes) ? formatMoney(line.merchandise.price) : null,
          quantity: line.quantity,
          canIncrease: preOrder || withinCeiling(stockCeiling(line.merchandise), quantityInCart(cart, line.merchandise.id)),
          preOrder,
          preOrderDueNow: plan?.checkoutCharge ? formatMoney(plan.checkoutCharge) : null,
          preOrderDueLater: plan?.remainingBalance ? formatMoney(plan.remainingBalance) : null,
          reservedUntil: expiry ? new Date(expiry).toISOString() : null,
          giveaway,
          busy: busyLineIds.has(line.id),
        };
      }),
      scrollToLineId: justAddedLineId,
      onIncrease: increase,
      onDecrease: decrease,
      onRemove: remove,
      onPressItem: (id: string) => {
        const handle = lineById(id)?.product?.handle;
        if (handle) nav.navigate("Product", { handle });
      },
    },
    note: { hidden: lines.length === 0, note: cart?.note ?? null, onSave: saveNote },
    storeCredit,
    summary: {
      hidden: lines.length === 0,
      subtotal: subtotalNow ? formatMoney(subtotalNow) : "",
      discount: orderDiscountCents > 0 ? asMoney(orderDiscountCents) : null,
      discountCodes: orderDiscountCodes,
      credit: creditCents > 0 ? asMoney(creditCents) : null,
      total: totalNow ?? undefined,
      checkingOut: startCheckout.checkingOut,
      checkoutDisabled: lines.length === 0,
      onCheckout: () => void checkout(),
      expiredVisible: !!options.expired,
      onCloseExpired: () => nav.setParams({ expired: undefined }),
    },
  };
}

const NO_LINES: ReadonlySet<string> = new Set();

/**
 * What the cart's pre-order lines leave to be charged when they ship (each line's plan says it, for the
 * whole line), so the summary can count what checkout takes now. A pre-order line whose amount wasn't
 * read falls back on Shopify's `checkoutChargeAmount` (the subtotal less everything deferred); with
 * neither, null: the summary keeps Shopify's full figures rather than guess (the SDK treats a missing
 * amount as unknown, never 0).
 */
export function amountChargedWhenShipped(cart: Cart | null | undefined): number | null {
  if (!cart) return 0;
  let later = 0;
  for (const line of cart.lines) {
    if (!line.sellingPlanId) continue;
    const remaining = line.sellingPlan?.remainingBalance;
    if (!remaining) {
      const dueNow = cart.cost.checkoutChargeAmount;
      if (!dueNow) return null;
      return Math.max(0, Number(cart.cost.subtotalAmount.amount) - Number(dueNow.amount));
    }
    later += Number(remaining.amount);
  }
  return Number.isFinite(later) ? later : null;
}

/** An amount less what's charged later, never below zero; unchanged when that isn't known. */
/** An amount in cents, counted whole so $0.10 three times is $0.30; nothing for a missing or unreadable one. */
function centsOf(money: Money | null | undefined): number {
  const cents = Math.round(Number(money?.amount ?? 0) * 100);
  return Number.isFinite(cents) ? cents : 0;
}

function lessDeferred(money: Money | undefined, deferred: number | null): Money | undefined {
  if (!money || deferred === null || deferred <= 0) return money;
  return { amount: Math.max(0, Number(money.amount) - deferred).toFixed(2), currencyCode: money.currencyCode };
}
