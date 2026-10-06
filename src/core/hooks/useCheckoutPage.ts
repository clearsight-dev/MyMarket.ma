import { StackActions, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useMarkCartCheckedOut } from "@tiledev/sdk-apptile-cart-sync";
import { showsInCart, useCart, useCheckout, type Cart } from "@tiledev/sdk-shopify";
import { useEffect, useRef } from "react";
import { cartHasShows, DefaultEvents, purchaseParams, streamPurchaseParams } from "@tiledev/sdk-analytics-core";
import { cartSync } from "@/core/cartSync";
import { showToast, useAnalytics } from "@/core/providers";

const COPY = { reservationExpired: "Your reservation expired and the item was released." };

/**
 * Everything the Checkout page wires: Shopify's hosted checkout for the cart (or for the auction wins,
 * whose checkout has its own link) in the page's web view, and what happens when the order lands.
 *
 * - **The order lands** when the web view reaches a page Shopify shows once the order is placed: the
 *   thank-you page, one-page checkout's `/confirmation` or the order status page, never an old order
 *   opened from the account menu (sdk-shopify's `isOrderPlacedUrl`; the tile detects it, once).
 *   For the shopping cart: `purchase` (production's params), `streamPurchase` beside it when the cart's
 *   `_apptile_attribution` holds a show's units (sdk-shopify's `showsInCart`, Freckled Poppy's event, SDK
 *   move 7), and Cart Assist told the cart is spent. Then
 *   Order Confirmed replaces this page, so Back doesn't return to a finished checkout, and only then
 *   sdk-shopify's `reportOrderPlaced`, which announces the order and starts a fresh cart (production
 *   never called it).
 * - **The auction wins' checkout** (`checkoutUrl` from Items You Won) reports `purchase` with
 *   `source: "auctionWins"` and leaves the shopping cart alone: production also marked the shopping cart
 *   spent there, so the next sync emptied it.
 * - **The cart empties while checkout is open** (Cart Hold's sweep took a lapsed line): production's
 *   toast says the reservation ran out, and the page says the cart is empty.
 */
export function useCheckoutPage(params: { checkoutUrl?: string; source?: "auctionWins" } = {}) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const { cart } = useCart();
  const { reportOrderPlaced } = useCheckout();
  // Cart Assist: the signed-in shopper's cart marked spent, on the phone and on Apptile's side.
  const markCheckedOut = useMarkCartCheckedOut(cartSync);
  const winsCheckout = !!params.checkoutUrl;

  // Order Confirmed tells this order from the one before by when the checkout opened.
  const openedAt = useRef(Date.now()).current;
  const cartRef = useRef<Cart | null>(cart);
  cartRef.current = cart;
  const orderLanded = useRef(false);

  // The reservation ran out under an open checkout.
  const hadLines = useRef(false);
  const lineCount = cart?.lines.length ?? 0;
  useEffect(() => {
    if (winsCheckout || orderLanded.current) return;
    if (lineCount > 0) {
      hadLines.current = true;
    } else if (hadLines.current) {
      hadLines.current = false;
      showToast(COPY.reservationExpired, "error");
    }
  }, [lineCount, winsCheckout]);

  function orderPlaced() {
    if (orderLanded.current) return;
    orderLanded.current = true;
    const placed = cartRef.current;
    analytics.track(DefaultEvents.PURCHASE, winsCheckout ? { source: params.source ?? "auctionWins" } : purchaseParams(placed));
    // The shows' copy of the sale, built before the cart is reset (the last moment its lines exist).
    const shows = showsInCart(placed);
    if (!winsCheckout && cartHasShows(shows)) analytics.track(DefaultEvents.STREAM_PURCHASE, streamPurchaseParams(placed, shows));
    if (!winsCheckout) void markCheckedOut(placed?.id ?? null);
    nav.dispatch(StackActions.replace("OrderConfirmed", { checkoutOpenedAt: openedAt }));
    // After leaving: the fresh cart's link would otherwise reload this page's checkout for a moment.
    if (!winsCheckout) void reportOrderPlaced().catch(() => undefined);
  }

  return {
    header: { onBack: () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" })) },
    webView: {
      // An emptied cart keeps its link, and Shopify serves a dead page for it: the tile's empty message
      // instead, as production. The wins' own link stands alone (the shopping cart may well be empty).
      url: params.checkoutUrl ?? (lineCount > 0 ? cart?.checkoutUrl ?? null : null),
      onOrderPlaced: orderPlaced,
    },
  };
}
