import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { hasLapsedHold } from "@tiledev/sdk-apptile-cart-hold";
import { useCheckout, type CheckoutPreparation } from "@tiledev/sdk-shopify";
import { useCallback } from "react";
import { showToast } from "@/core/providers";

/** Where `open` sent the shopper: the Checkout page, the cart (an expired hold), or nowhere. */
export type CheckoutResult = "opened" | "cart" | "none";

const COPY = {
  failed: "Couldn't open checkout. Try again.",
  reservationExpired: "Your reservation expired and the item was released.",
};

/**
 * Every "Proceed to Checkout" (the Cart, the product page, the variant page, the Waitlist) opens the
 * in-app Checkout page for the cart (Shopify's checkout in a web view, built 2026-10-04). Getting the
 * cart ready is sdk-shopify's `useCheckout().prepare` (SDK move 6, 2026-10-06), production's checks in
 * its order:
 *
 * 1. **The cart is read again:** Cart Hold's sweep may already have taken a lapsed line. Nothing left
 *    means the reservation ran out (`empty`): a toast says so and nothing opens. A read that fails
 *    (offline) carries on with the cart already loaded, and Shopify's checkout checks it again itself
 *    (decided 2026-10-06, Head of Engineering: "Carry on"); until then the shopper was told the
 *    reservation had run out.
 * 2. **A lapsed reservation blocks checkout** (`lapsedHold`, Cart Hold's `hasLapsedHold`): Shopify would
 *    empty that line under the shopper mid-checkout. They go to the cart, whose bar explains it
 *    ("Expired items in your cart").
 * 3. **The signed-in shopper is attached** (their token and email), so checkout is theirs, with their
 *    saved details. A failure leaves a guest checkout. The cart's country is sent again with them: the
 *    write replaces the whole identity, and a gift card (store credit) only stays on a cart with a
 *    country (2026-10-05). Meanwhile the cart's attribution lands and its `source_name` stamp is made
 *    sure of (Freckled Poppy's labelling).
 *
 * Then the start is reported, and here the Checkout page opens (`ready`); it records the order when it
 * lands. `open` says where the shopper went: `"opened"` (checkout), `"cart"` (an expired hold), or
 * `"none"`. A caller that is itself a page closes on `"opened"` only: closing on `"cart"` would pop the
 * cart too. `checkingOut` is this screen's own (the SDK's `preparing`).
 */
export function useStartCheckout() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { prepare, preparing } = useCheckout();

  /**
   * Where a prepared checkout goes: the Checkout page, the cart (an expired hold), or a toast. For a
   * caller that prepared the cart itself (the Cart: sdk-shopify `useCartPage().checkout.start()`).
   */
  const go = useCallback(async (preparation: Promise<CheckoutPreparation> | CheckoutPreparation): Promise<CheckoutResult> => {
    const result = await preparation;
    try {
      if (result === "ready") {
        nav.navigate("Checkout");
        return "opened";
      }
      if (result === "lapsedHold") {
        nav.navigate("Cart", { screen: "CartItems", params: { expired: true } });
        return "cart";
      }
    } catch {
      showToast(COPY.failed, "error");
      return "none";
    }
    showToast(result === "empty" ? COPY.reservationExpired : COPY.failed, "error");
    return "none";
  }, [nav]);

  const open = useCallback(() => go(prepare({ hasLapsedHold })), [go, prepare]);

  return { checkingOut: preparing, open, go };
}
