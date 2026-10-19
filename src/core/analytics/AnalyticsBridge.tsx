import { useCart, useCustomer, useShopifyEvents, type AuthMethod, type Customer } from "@tiledev/sdk-shopify";
import { authParams, cartAndWishlistEvents, DefaultEvents } from "@tiledev/sdk-analytics-core";
import { useCallback, useEffect, useRef } from "react";
// The SDK's hook, the one `@/core/providers` re-exports.
import { useAnalytics } from "@tiledev/sdk-analytics-apptile";

/**
 * What the app does, as analytics events, from one place inside `ShopifyProvider` (production's
 * `AnalyticsBridge`). `ShopifyProvider` raises an event for every cart, wishlist and sign-in change it
 * makes, whichever screen asked, so listening there covers paths that don't exist yet.
 *
 * - Cart and wishlist: sdk-analytics-core's `cartAndWishlistEvents` (SDK move 7): `updateCart` +
 *   `addToCart` for the line that grew, `removeFromCart` for the line that went or shrank (a stepper's −, sdk-analytics-core 0.3.3), and on every write
 *   `updateCartQuantity` (OneSignal's Abandoned Cart tag) and `customUpdateCart` (the platform's
 *   abandoned-cart automations); `addToWishlist` / `removeFromWishlist` with the product. Each event
 *   says what changed (sdk-shopify 0.10), so nothing waits for the cart or diffs it.
 * - Sign-in: `login` + `customerLogIn` on the SDK's `auth:loginSuccess` (a sign-in, never an app open
 *   with a stored session), `logout` on `auth:logout` and `auth:sessionExpired`.
 * - Every event carries the customer's and the cart's gids (`setEventIds`).
 *
 * Identity on the analytics and monitoring tools is `SessionIdentity`'s. Renders nothing.
 */
export function AnalyticsBridge() {
  const { track, setEventIds } = useAnalytics();
  const { cart } = useCart();
  const { customer, sessionKind } = useCustomer();

  /** A sign-in announced before its profile loaded (offline right after it): reported once it has. */
  const loginWaitingForProfile = useRef(false);
  const latestSessionKind = useRef(sessionKind);
  latestSessionKind.current = sessionKind;

  const reportLogin = useCallback(
    (signedIn: Customer, kind: AuthMethod | null) => {
      track(DefaultEvents.LOGIN, authParams(signedIn));
      // The tracking plan's name beside the legacy one: Shopify's sign-in is an emailed code.
      track(DefaultEvents.CUSTOMER_LOGIN, { method: kind === "password" ? "password" : "email", customerId: signedIn.id });
    },
    [track],
  );

  useShopifyEvents((event) => {
    for (const sent of cartAndWishlistEvents(event)) track(sent.name, sent.properties);

    if (event.type === "auth:loginSuccess") {
      if (event.customer) reportLogin(event.customer, event.sessionKind ?? null);
      else loginWaitingForProfile.current = true;
      return;
    }
    // At once: the customer's id is still on every event until the sign-out re-renders.
    if (event.type === "auth:logout" || event.type === "auth:sessionExpired") {
      loginWaitingForProfile.current = false;
      track(DefaultEvents.LOGOUT, {});
    }
  });

  // A sign-in announced before its profile loaded is reported once the profile arrives.
  useEffect(() => {
    if (!customer || !loginWaitingForProfile.current) return;
    loginWaitingForProfile.current = false;
    reportLogin(customer, latestSessionKind.current);
  }, [customer, reportLogin]);

  // Every event carries who and which basket. Null clears it: after a checkout the old cart became an
  // order, and a signed-out shopper is nobody.
  useEffect(() => {
    setEventIds({ cartId: cart?.id ?? null });
  }, [cart?.id, setEventIds]);
  useEffect(() => {
    setEventIds({ customerId: customer?.id ?? null });
  }, [customer?.id, setEventIds]);

  return null;
}
