import AsyncStorage from "@react-native-async-storage/async-storage";
import { configureCartHold, DEFAULT_MESSAGES, useHeldOut } from "@tiledev/sdk-apptile-cart-hold";
import type { Customer } from "@tiledev/sdk-shopify";
import { CART_HOLD, SHOPIFY } from "@/config";
import { showToast } from "@/core/providers";
import { captureError } from "@/core/utils/log";

/**
 * Cart Hold: reserves the stock behind a cart line for the merchant's window
 * (`@tiledev/sdk-apptile-cart-hold`). This is where the app's config, storage, customer, toast and
 * error reporting meet that SDK; no screen configures it. The client is handed to `ShopifyProvider` as
 * its `cartGuard` (App.tsx), so every cart write claims and releases through it.
 */

/** The signed-in customer, for the ledger rows the merchant's "Customer Carts" dashboard reads. */
let customer: Pick<Customer, "id" | "email"> | null = null;

/** Set by `SessionIdentity`, the one place that sees who is signed in. */
export function setCartHoldCustomer(next: Pick<Customer, "id" | "email"> | null): void {
  customer = next;
}

export const cartHold = configureCartHold({
  config: {
    enabled: CART_HOLD.enabled,
    appId: CART_HOLD.appId,
    managerUrl: CART_HOLD.managerUrl,
    reservationUrl: CART_HOLD.reservationUrl,
  },
  shop: { shop: SHOPIFY.storeDomain, countryCode: SHOPIFY.country, languageCode: SHOPIFY.language },
  // Remembers the last hold duration, so a flaky network degrades to a slightly stale window rather
  // than to no hold at all.
  storage: AsyncStorage,
  resolveCustomer: () => (customer ? { id: customer.id, email: customer.email || undefined } : null),
  onRefusal: (reason) => showToast(DEFAULT_MESSAGES[reason], "error"),
  // The SDK leaves out a request that went away rather than failed (a claim aborted at its timeout, a
  // response's blob released as the JS context reloads; SDK move 6), so everything here is reported.
  onError: (error, context) => captureError(error, { at: "cartHold", ...context }),
});

/** For `ShopifyProvider cartGuard`. Read once: the client builds a fresh guard object per access. */
export const cartHoldGuard = cartHold.guard;

/**
 * Whether this variant was just refused as sold out by Cart Hold (every unit held in someone else's
 * cart). Shopify still reports it sellable, so the product page asks this too. Lapses after a minute.
 */
export function useVariantHeldOut(variantId: string | null | undefined): boolean {
  return useHeldOut(cartHold, variantId);
}

/** The same check outside a component: Buy again skips such a size before claiming anything. */
export function isVariantHeldOut(variantId: string): boolean {
  return cartHold.isHeldOut(variantId);
}
