import { useCart, useCustomer, useShopifyEvents, type AuthMethod, type Customer } from "@tiledev/sdk-shopify";
import { authParams, cartAndWishlistEvents, cartCurrency, DefaultEvents, lineItemParams } from "@tiledev/sdk-analytics-core";
import { useCallback, useEffect, useRef } from "react";
// The SDK's hook, the one `@/core/providers` re-exports.
import { useAnalytics } from "@tiledev/sdk-analytics-apptile";
import { customUpdateCartParams, updateCartParams } from "./legacyCartEvents";
import { productFacts } from "./productFacts";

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
 *   `addToCart` and `removeFromCart` are sent here instead (2026-12-28), once per line that grew or shrank, a
 *   stepper's + included, with the units that changed and the product's brand and type, as Leziter's screens send.
 * - Sign-in: `login` + `customerLogIn` on the SDK's `auth:loginSuccess` (a sign-in, never an app open
 *   with a stored session), `logout` on `auth:logout` and `auth:sessionExpired`.
 * - Every event carries the customer's and the cart's gids (`setEventIds`).
 *
 * Identity on the analytics and monitoring tools is `SessionIdentity`'s. Renders nothing.
 */
const CREATION_DATE = `query AccountCreated { customer { creationDate } }`;
/** How recent an account's creation can be for its sign-in to be its sign-up. */
const NEW_ACCOUNT_MS = 10 * 60 * 1000;

export function AnalyticsBridge() {
  const { track, setEventIds } = useAnalytics();
  const { cart } = useCart();
  const { customer, sessionKind, request } = useCustomer();
  const requestRef = useRef(request);
  requestRef.current = request;
  /** The accounts already reported as new this session, so signing out and in again doesn't repeat it. */
  const reportedNew = useRef(new Set<string>());

  /** A sign-in announced before its profile loaded (offline right after it): reported once it has. */
  const loginWaitingForProfile = useRef(false);
  const latestSessionKind = useRef(sessionKind);
  latestSessionKind.current = sessionKind;

  const reportLogin = useCallback(
    (signedIn: Customer, kind: AuthMethod | null) => {
      track(DefaultEvents.LOGIN, authParams(signedIn));
      // The tracking plan's name beside the legacy one: Shopify's sign-in is an emailed code.
      track(DefaultEvents.CUSTOMER_LOGIN, { method: kind === "password" ? "password" : "email", customerId: signedIn.id });
      // A new account (2026-12-07, Firebase's sign_up): Shopify's emailed-code sign-in makes the account at the first
      // sign-in, so an account made in the last few minutes is a sign-up. Its creation date is the Customer Account
      // API's; a password sign-up says so itself (`auth:signup`, below).
      if (kind === "shopify" && !reportedNew.current.has(signedIn.id)) {
        requestRef
          .current<{ customer?: { creationDate?: string } | null }>(CREATION_DATE)
          .then((data) => {
            const created = Date.parse(data?.customer?.creationDate ?? "");
            if (!Number.isFinite(created) || Date.now() - created > NEW_ACCOUNT_MS) return;
            reportedNew.current.add(signedIn.id);
            track(DefaultEvents.CUSTOMER_REGISTERED, { method: "email", customerId: signedIn.id });
          })
          .catch(() => undefined);
      }
    },
    [track],
  );

  useShopifyEvents((event) => {
    for (const sent of cartAndWishlistEvents(event)) {
      // `updateCart` and `customUpdateCart` in the old Apptile app's shape (2026-12-10, legacyCartEvents.ts).
      if (sent.name === DefaultEvents.UPDATE_CART || sent.name === DefaultEvents.CUSTOM_UPDATE_CART) continue;
      // Below, whole.
      if (sent.name === DefaultEvents.ADD_TO_CART || sent.name === DefaultEvents.REMOVE_FROM_CART) continue;
      track(sent.name, sent.properties);
    }
    if (event.type === "cart:add" || event.type === "cart:update" || event.type === "cart:remove") {
      const changes = event.changedLines ?? [];
      const currency = cartCurrency(event.cart ?? null);
      for (const { line, quantityChange } of changes) {
        if (quantityChange === 0) continue;
        const name = quantityChange > 0 ? DefaultEvents.ADD_TO_CART : DefaultEvents.REMOVE_FROM_CART;
        const item = { ...lineItemParams(line, currency), quantity: Math.abs(quantityChange) };
        void productFacts(line.product?.id).then((facts) => track(name, { ...item, ...facts }));
      }
      if (event.type === "cart:add") {
        for (const change of changes) {
          const updated = updateCartParams(change);
          if (updated) track(DefaultEvents.UPDATE_CART, updated);
        }
      }
      track(DefaultEvents.CUSTOM_UPDATE_CART, customUpdateCartParams(event.type, event.cart ?? null, changes));
    }

    if (event.type === "auth:loginSuccess") {
      if (event.customer) reportLogin(event.customer, event.sessionKind ?? null);
      else loginWaitingForProfile.current = true;
      return;
    }
    // A password sign-up (the SDK's signup form): Firebase's sign_up.
    if (event.type === "auth:signup") {
      track(DefaultEvents.CUSTOMER_REGISTERED, { method: "password" });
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
