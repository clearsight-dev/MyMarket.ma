import { useIsFocused } from "@react-navigation/native";
import { useCustomer, useCustomerTags } from "@tiledev/sdk-shopify";
import type { Cart, Money } from "@tiledev/sdk-shopify";
import { useEffect, useState } from "react";

/** The customer tag Shopify puts on a shopper for the 24 hours after an order (SUP-937): free shipping on what they add. */
const WINDOW_TAG = "APPTILETILEFREESH";

export type FreeShippingWindow = "tagged" | "untagged" | "unknown";

/**
 * Whether the signed-in shopper is inside the 24-hour free-shipping window (SUP-937 decision 2). "Unknown is not
 * untagged": while a stored session restores or the tags are unread, `unknown` (the bar draws nothing); a signed-out
 * shopper is `untagged`. A read that SETTLED and failed is `untagged` too (the threshold states, not a bar that never
 * comes). The hook has no error field, so a failure is read off `refresh()`: it never rejects and resolves with the
 * store's state, and only a state for THIS customer that is still not known counts (with no customer set the store
 * answers signed-out at once, which is not a settled read). The flag is keyed by customer and cleared when the customer
 * changes, so neither another account nor the same one signing back in inherits it; a late answer for a customer who has
 * gone is dropped.
 */
export function useFreeShippingWindow(): FreeShippingWindow {
  const { customerId, known, hasTag, refresh } = useCustomerTags({ active: useIsFocused() });
  const { restoring } = useCustomer();
  const [failedFor, setFailedFor] = useState<string | null>(null);
  // The failure was that session's read: once the customer changes (signed out included), it is gone, so the same
  // shopper signing back in waits for the new read rather than inheriting "untagged" from the old one (SUP-947 audit #1).
  if (failedFor !== null && failedFor !== customerId) setFailedFor(null);
  useEffect(() => {
    if (!customerId || known || restoring) return;
    let current = true;
    void refresh().then((resolved) => {
      if (current && resolved.customerId === customerId && !resolved.known) setFailedFor(customerId);
    });
    return () => {
      current = false;
    };
  }, [customerId, known, restoring, refresh]);
  if (!known) return customerId && failedFor === customerId ? "untagged" : "unknown";
  return hasTag(WINDOW_TAG) ? "tagged" : "untagged";
}

const cents = (money: Money | null | undefined) => Math.round(Number(money?.amount ?? 0) * 100);

/**
 * What the free-shipping bar counts toward its threshold (SUP-937 decision 3): the cart's subtotal, pre-orders
 * at full price in, less the cart-level discounts that are not off shipping. Not the SDK's
 * `subtotalNow`, which takes pre-orders off. Null when there is no cart.
 */
export function freeShippingAmount(cart: Cart | null | undefined): Money | null {
  if (!cart) return null;
  const orderDiscounts = (cart.discounts ?? []).filter((discount) => !discount.onShipping);
  const left = cents(cart.cost.subtotalAmount) - orderDiscounts.reduce((sum, discount) => sum + cents(discount.amount), 0);
  return { amount: (left / 100).toFixed(2), currencyCode: cart.cost.subtotalAmount.currencyCode };
}
