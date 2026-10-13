import type { NavigationProp, ParamListBase } from "@react-navigation/native";
import type { CheckoutOutcomes } from "@tiledev/sdk-shopify";

/** Where the shopper went: the Checkout page, or the Cart to see a reservation that ran out. */
export type CheckoutDestination = "checkout" | "cart";

/**
 * Where every "Proceed to Checkout" goes once sdk-shopify's `useCheckout(outcomes).start()` has the
 * cart ready (the Cart, the product page, the variant page, the Waitlist): the in-app Checkout page
 * (Shopify's checkout in a web view), or the Cart when a line's reservation ran out, whose bar explains
 * it ("Expired items in your cart"). An empty cart and a failure are the SDK's alerts
 * (`checkout.reservationExpired`, `checkout.couldNotStart`). `then` runs once the shopper was sent on,
 * for a sheet or page that started it and closes (a caller that is itself a page closes on
 * `"checkout"` only: closing on `"cart"` would pop the cart too). Routes only: no hook (2026-10-13,
 * "Way 1"; it replaced `useStartCheckout`).
 */
export function checkoutRoutes(
  nav: NavigationProp<ParamListBase>,
  then?: (to: CheckoutDestination) => void,
): CheckoutOutcomes {
  return {
    onReady: () => {
      nav.navigate("Checkout");
      then?.("checkout");
    },
    onLapsedHold: () => {
      nav.navigate("Cart", { screen: "CartItems", params: { expired: true } });
      then?.("cart");
    },
  };
}
