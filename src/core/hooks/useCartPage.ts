import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { requestCartSync } from "@tiledev/sdk-apptile-cart-sync";
import { formatMoney, useCartPage as useCartPageModel, type Money } from "@tiledev/sdk-shopify";
import { useCallback } from "react";
import { useLL } from "@/core/providers";
import { captureError } from "@/core/utils/log";
import { useStartCheckout } from "./useStartCheckout";
import { useStoreCreditOnCart } from "./useStoreCreditOnCart";

/**
 * The Cart tab's tiles, from sdk-shopify's `useCartPage` (0.14.0; the rules moved there from this hook on
 * 2026-10-12): the lines, the order note, store credit, the summary and checkout. This hook only maps
 * the page onto `CartLineList01`, `CartOrderNote01` and `CartSummaryBar01` (money as text, the product
 * route, the Live Layer's discount code), and adds Amore's own: lines oldest first, Cart Assist on every
 * visit, store credit's words (`useStoreCreditOnCart`).
 *
 * What the SDK does, with the cart extensions set in App.tsx (`CART_EXTENSIONS`):
 * - **+ on a reserved line adds the unit as a line of its own,** with its own reservation clock (Cart
 *   Hold's extension), as production did. Lines show oldest first, so it lands at the bottom, and the
 *   list scrolls to it (`scrollToLineId`; decided 2026-10-09, Head of Engineering). Otherwise + and −
 *   change the line; − at 1 removes it. + is off at the stock limit, never for a pre-order.
 * - **A pre-order line** says what checkout takes for it now and what is charged when it ships.
 * - **A giveaway prize** (stamped `_isGiveawayItem`: live selling's extension; "Stamp only", 2026-10-08)
 *   has the gift badge, no controls and no reservation. It reads "FREE", with the full price struck
 *   through, once paid for: repriced to nothing, or covered by the cart's giveaway codes ("Giveaway codes
 *   cover all prizes", 2026-10-08).
 * - **When a reservation runs out** the cart is read again at 1, 30, 60, 90, 120 and 150 seconds.
 * - **The app's discount code** (`settings.cart.appDiscountCode`) is applied once per cart.
 * - **The summary** (Option A, 2026-10-08): the subtotal less pre-order amounts charged later; the whole
 *   cart's discounts (not one off shipping), named by their codes; the store credit on its own row; the
 *   total, before tax.
 * - **Checkout** waits for a note still saving, reports `initiateCheckout` (and `streamCheckout` for a
 *   cart holding a show's units: sdk-analytics-core, through AnalyticsBridge), then prepares the cart;
 *   `useStartCheckout().go` opens the Checkout page or explains why not.
 * - `viewCart` on every visit. The "Expired items in your cart" dialog opens from the route's `expired`.
 */
export function useCartPage(options: { expired?: boolean } = {}) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const appDiscountCode = useLL<string>(["settings", "cart", "appDiscountCode"]);
  const page = useCartPageModel({
    // Shopify lists a cart's newest line first; the Cart shows the oldest first, so a line added here
    // lands at the bottom and the list stays where the shopper is (decided 2026-10-09, Head of
    // Engineering: "adding a line should add at bottom not at top", "Stay where it is").
    lineOrder: "oldestFirst",
    appDiscountCode,
    onError: (error, context) => captureError(error, context),
  });
  const storeCredit = useStoreCreditOnCart(page.cart);
  const startCheckout = useStartCheckout();
  const { viewed } = page;

  useFocusEffect(
    useCallback(() => {
      viewed();
      // Cart Assist on every visit, as production: another device may have changed the cart.
      requestCartSync();
    }, [viewed]),
  );

  const { amounts } = page;
  const empty = page.status === "empty";
  const noLines = page.lines.length === 0;

  return {
    empty: { visible: empty, onAction: () => nav.navigate("Tabs", { screen: "Home" }) },
    lines: {
      // The list's own spinner while the cart is first read; hidden once it's known to be empty.
      hidden: empty,
      loading: page.status === "loading",
      items: page.lines.map((item) => ({
        id: item.id,
        title: item.line.product?.title ?? item.line.merchandise.title,
        variantTitle: item.line.merchandise.title,
        imageUrl: item.line.merchandise.image?.url ?? null,
        // A prize costs what the store repriced it to (usually nothing); every other line, its unit price.
        price: formatMoney(item.unitPrice),
        costsNothing: !!item.prize?.costsNothing,
        fullPrice: moneyOrNull(item.prize?.fullPrice),
        quantity: item.quantity,
        canIncrease: item.canIncrease,
        preOrder: !!item.preOrder,
        preOrderDueNow: moneyOrNull(item.preOrder?.dueNow),
        preOrderDueLater: moneyOrNull(item.preOrder?.dueLater),
        reservedUntil: item.holdExpiresAt ? new Date(item.holdExpiresAt).toISOString() : null,
        giveaway: !!item.prize,
        busy: item.busy,
      })),
      scrollToLineId: page.justAddedLineId,
      onIncrease: page.increase,
      onDecrease: page.decrease,
      onRemove: page.remove,
      onPressItem: (id: string) => {
        const handle = page.lines.find((item) => item.id === id)?.line.product?.handle;
        if (handle) nav.navigate("Product", { handle });
      },
    },
    note: { hidden: noLines, note: page.note.value, onSave: page.note.save },
    storeCredit,
    summary: {
      hidden: noLines,
      subtotal: amounts.subtotalNow ? formatMoney(amounts.subtotalNow) : "",
      discount: moneyOrNull(amounts.orderDiscount),
      discountCodes: amounts.orderDiscountCodes,
      credit: moneyOrNull(amounts.storeCredit),
      total: moneyOrNull(amounts.totalNow) ?? undefined,
      checkingOut: page.checkout.starting,
      checkoutDisabled: noLines,
      onCheckout: () => void startCheckout.go(page.checkout.start()),
      expiredVisible: !!options.expired,
      onCloseExpired: () => nav.setParams({ expired: undefined }),
    },
  };
}

function moneyOrNull(money: Money | null | undefined): string | null {
  return money ? formatMoney(money) : null;
}
