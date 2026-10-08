import { useFocusEffect } from "@react-navigation/native";
import {
  centsToMoney,
  formatMoney,
  typedAmountToCents,
  useCartStoreCredit,
  type Cart,
  type CartStoreCreditStatus,
  type Money,
  type TileCreditErrorCode,
} from "@tiledev/sdk-shopify";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CartStoreCredit01Props, CartStoreCredit01State } from "@/components/modules";
import { showToast, useLL } from "@/core/providers";

/** Where the store-credit words live in the Live Layer: the Settings panel's "Store Credit Alerts". */
export const STORE_CREDIT_COPY_PATH = ["settings", "alerts", "storeCredit"] as const;
/** The longest word a published field may hold, as every alert (§7.7). */
const MAX_COPY_LENGTH = 200;

/**
 * Old Amore's words (amore-ui-kit src/core/services/storeCredit.ts `creditErrorMessage`, its cart's
 * pre-order note and toasts), each a Live Layer field under `settings.alerts.storeCredit`.
 * `cartRefused` is new: old Amore had no code for a card the cart didn't take.
 */
export const STORE_CREDIT_COPY = {
  applied: "{amount} store credit applied",
  removed: "Store credit removed",
  // The pre-order strip's reason (decided 2026-10-08, Head of Engineering, with the cart footer's Option A).
  // Old Amore's "Store credit isn't applicable for pre-order items." didn't say it was this cart.
  preOrder: "Can't be applied: your cart has a pre-order item",
  unauthorized: "Please sign in again to use your store credit.",
  forbidden: "Store credit is not available on this account.",
  notFound: "We could not find your store credit balance.",
  validation: "That amount cannot be redeemed. Try a different one.",
  insufficientBalance: "That is more than your available credit.",
  conflict: "This redemption is already being processed.",
  rateLimited: "Too many attempts. Please wait a moment and try again.",
  shopifyUpstream: "The store is not responding. Please try again shortly.",
  network: "No connection. Check your network and try again.",
  internal: "Something went wrong. Please try again.",
  cartRefused: "Your credit couldn't be added to this cart. Please try again.",
};
export type StoreCreditCopy = typeof STORE_CREDIT_COPY;

/** Each error code's field. */
const ERROR_COPY: Record<TileCreditErrorCode, keyof StoreCreditCopy> = {
  unauthorized: "unauthorized",
  forbidden: "forbidden",
  not_found: "notFound",
  validation: "validation",
  insufficient_balance: "insufficientBalance",
  conflict: "conflict",
  rate_limited: "rateLimited",
  shopify_upstream: "shopifyUpstream",
  network: "network",
  internal: "internal",
  cart_refused: "cartRefused",
};

/** The two toasts: a published empty string turns one off, as for every alert (§7.7). */
const TOASTS = new Set<keyof StoreCreditCopy>(["applied", "removed"]);

/**
 * The published words laid over old Amore's. Text only, up to 200 characters. An empty error or note
 * falls back to the default (an error always says something, and a turned-off Apply always says why);
 * an empty toast is no toast.
 */
export function storeCreditCopy(published: unknown): StoreCreditCopy {
  const fields = published && typeof published === "object" ? (published as Record<string, unknown>) : {};
  const copy = { ...STORE_CREDIT_COPY };
  for (const key of Object.keys(copy) as (keyof StoreCreditCopy)[]) {
    const value = fields[key];
    if (typeof value !== "string") continue;
    if (value.trim() === "" && !TOASTS.has(key)) continue;
    copy[key] = value.slice(0, MAX_COPY_LENGTH);
  }
  return copy;
}

const cents = (money: Money | null | undefined) => Math.round((Number.parseFloat(money?.amount ?? "0") || 0) * 100);
const fill = (template: string, key: string, value: string) => template.split(`{${key}}`).join(value);

/** "$" for USD: the shop's own way of writing money, with the number taken out. */
export function currencySymbolFor(currencyCode: string): string {
  if (!currencyCode) return "";
  return formatMoney({ amount: "0.00", currencyCode }).replace(/[\d.,'\s]/g, "");
}

/**
 * What the amount sheet opens with: what the cart still owes (its subtotal, less the gift cards already
 * on it), no more than the balance. Empty when that is nothing.
 */
export function prefillFor(cart: Cart | null, balance: Money | null): string {
  if (!cart) return "";
  const owed = cents(cart.cost?.subtotalAmount) - cart.appliedGiftCards.reduce((sum, card) => sum + cents(card.presentmentAmountUsed), 0);
  const amount = Math.min(Math.max(owed, 0), balance ? cents(balance) : 0);
  return amount > 0 ? centsToMoney(amount) : "";
}

/** A pre-order line (a selling plan): store credit can't go on this cart while it holds one (old Amore). */
export const holdsPreOrder = (cart: Cart | null) => !!cart?.lines.some((line) => !!line.sellingPlanId);

/** The SDK's status as the tile's state; null hides the tile. */
export function tileStateFor(status: CartStoreCreditStatus, balance: Money | null): CartStoreCredit01State | null {
  switch (status) {
    case "hidden":
      return null;
    case "ready":
      return balance && cents(balance) > 0 ? "ready" : "nothingToApply";
    case "atCheckout":
      return "useAtCheckout";
    case "error":
      return "couldNotLoad";
    default:
      return status;
  }
}

export interface StoreCreditPanelInput {
  status: CartStoreCreditStatus;
  balance: Money | null;
  applied: Money | null;
  errorCode: TileCreditErrorCode | null;
  cart: Cart | null;
  copy: StoreCreditCopy;
}

/** Everything the tile shows, from the SDK's state and the cart (no callbacks). */
export function storeCreditPanel({ status, balance, applied, errorCode, cart, copy }: StoreCreditPanelInput): Partial<CartStoreCredit01Props> {
  const state = tileStateFor(status, balance);
  const empty = !cart || cart.lines.length === 0;
  if (!state || empty) return { hidden: true };
  // The wallet's balance as the service reports it, credit on the cart or not (decided 2026-10-05, Head
  // of Engineering): it only moves once an order uses the credit; "−$X applied" sits beside it.
  const shownBalance = balance;
  return {
    hidden: false,
    state,
    balance: shownBalance ? formatMoney(shownBalance) : null,
    applied: applied ? formatMoney(applied) : null,
    errorText: errorCode ? copy[ERROR_COPY[errorCode] ?? "internal"] : null,
    disabledNote: holdsPreOrder(cart) ? copy.preOrder : null,
    prefillAmount: prefillFor(cart, balance),
    currencySymbol: currencySymbolFor(cart.cost?.subtotalAmount?.currencyCode ?? balance?.currencyCode ?? ""),
  };
}

/**
 * Store credit on the Cart tab, for `CartStoreCredit01`: sdk-shopify's `useCartStoreCredit` (Tile
 * Credit here, `storeCredit.source: "tile"` in App.tsx), with the app's rules on top:
 *
 * - **Read again each time the Cart shows** (old Amore's ENG-610), besides the SDK's own reads (mount,
 *   another shopper, the app coming back, after Apply and Remove).
 * - **A pre-order line turns Apply off**: the tile shows a strip, "Can't be applied: your cart has a
 *   pre-order item" (old Amore's rule: credit can't go on a cart that holds one). Remove stays.
 * - **The amount the shopper types** is read by `typedAmountToCents` (the same reader the sheet uses to
 *   turn Apply on), so "1,500.00" is 1500. No upper limit here: the service answers with its own.
 * - **The balance shown is the wallet's full balance,** credit on the cart or not ($50 with $20 applied
 *   reads "$50.00 available" beside "−$20.00 applied"; decided 2026-10-05, Head of Engineering): the
 *   service's balance only moves once an order uses the credit (redeeming only reserves it).
 * - **Errors show in the tile** (in the sheet while it's open, under the row otherwise), worded by their
 *   code. **Success is a toast:** "$20.00 store credit applied" (what the credit takes off the cart) and
 *   "Store credit removed". Every word is a Live Layer field (`settings.alerts.storeCredit`).
 */
export function useStoreCreditOnCart(cart: Cart | null): Partial<CartStoreCredit01Props> {
  const credit = useCartStoreCredit();
  const copy = storeCreditCopy(useLL<unknown>(STORE_CREDIT_COPY_PATH));
  // Set when an Apply lands; the toast waits for the cart to show what the credit takes off.
  const [appliedToastDue, setAppliedToastDue] = useState(false);

  const refresh = credit.refresh;
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const appliedWords = credit.applied ? formatMoney(credit.applied) : "";
  useEffect(() => {
    if (!appliedToastDue || credit.status !== "applied" || !appliedWords) return;
    setAppliedToastDue(false);
    if (copy.applied) showToast(fill(copy.applied, "amount", appliedWords), "success");
  }, [appliedToastDue, credit.status, appliedWords, copy.applied]);

  const preOrder = holdsPreOrder(cart);
  const { apply, remove } = credit;
  const onApply = useCallback(
    async (amountText: string) => {
      const amountCents = typedAmountToCents(amountText);
      if (preOrder || amountCents === null || amountCents <= 0) return;
      if (await apply(amountCents)) setAppliedToastDue(true);
    },
    [apply, preOrder],
  );
  const removed = copy.removed;
  const onRemove = useCallback(async () => {
    if ((await remove()) && removed) showToast(removed, "success");
  }, [remove, removed]);

  const panel = useMemo(
    () =>
      storeCreditPanel({
        status: credit.status,
        balance: credit.balance,
        applied: credit.applied,
        errorCode: credit.error?.code ?? null,
        cart,
        copy,
      }),
    // `copy` is rebuilt each render from the published words; its fields are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [credit.status, credit.balance, credit.applied, credit.error, cart, JSON.stringify(copy)],
  );

  return useMemo(
    () => (panel.hidden ? panel : { ...panel, onApply: (text: string) => void onApply(text), onRemove: () => void onRemove() }),
    [panel, onApply, onRemove],
  );
}
