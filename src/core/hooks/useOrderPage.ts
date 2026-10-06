import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { formatMoney, useCart, useOrder, type Money } from "@tiledev/sdk-shopify";
import { useCallback, useState } from "react";
import { isVariantHeldOut } from "@/core/cartHold";
import { showToast } from "@/core/providers";
import { shortDate } from "@/core/utils/dates";

const COPY = {
  allAdded: "Added to cart",
  someAdded: "Added {added} to your cart. {skipped} not available right now.",
  noneAdded: "These items aren't available right now.",
};

const money = (value: Money | null | undefined) => (value ? formatMoney(value) : null);

/**
 * Everything the Order screen wires: one order (sdk-shopify's `useOrder`, for either sign-in) as a
 * native summary, its name, date and status, items and totals, with "View on Shopify" for tracking,
 * returns and the rest (decided 2026-10-04, Head of Engineering), and Buy again on a bar pinned under
 * the page (redesigned 2026-10-05).
 *
 * - **The status card** heads the page with the order's name (the bar says "Order Details", a Live
 *   Layer field), and holds the page's first load and its error (Retry); the other tiles wait for the
 *   order. Each visit refreshes it with the page kept.
 * - **Buy again** adds the order's items back through the cart's own stock rules (production ignored
 *   stock) and Cart Hold's: a size Cart Hold marked fully reserved in the last minute is skipped, a
 *   line gets what Cart Hold still has free, and Cart Hold stays quiet so one toast says what happened
 *   (decided 2026-10-04, Head of Engineering). The cart opens once anything was added, as production.
 * - **Back** returns to Order History, or there when the page opened straight from a link.
 */
export function useOrderPage(id: string | undefined) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const page = useOrder(id);
  const { itemCount } = useCart();
  const [buyingAgain, setBuyingAgain] = useState(false);
  const { order, refresh } = page;

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  async function buyAgain() {
    setBuyingAgain(true);
    try {
      const { added, skipped } = await page.buyAgain({ skipVariant: isVariantHeldOut });
      if (!added) {
        showToast(COPY.noneAdded, "error");
        return;
      }
      showToast(skipped ? COPY.someAdded.replace("{added}", String(added)).replace("{skipped}", String(skipped)) : COPY.allAdded);
      nav.navigate("Cart");
    } finally {
      setBuyingAgain(false);
    }
  }

  const ready = !!order;
  return {
    header: {
      cartCount: itemCount,
      onBack: () => (nav.canGoBack() ? nav.goBack() : nav.navigate("OrderHistory")),
      onPressCart: () => nav.navigate("Cart"),
    },
    status: {
      loading: page.loading && !ready,
      error: !ready && !page.loading && (page.notFound || !!page.error),
      onRetry: () => void refresh(),
      progress: order?.progress ?? "confirmed",
      date: shortDate(order?.processedAt),
      cancelledDate: order?.cancelledAt ? shortDate(order.cancelledAt) : undefined,
      statusPageUrl: order?.statusPageUrl ?? undefined,
      orderName: order?.name ?? "",
    },
    buyAgain: {
      hidden: !ready,
      disabled: !order?.lineItems.length,
      busy: buyingAgain,
      onPress: () => void buyAgain(),
    },
    items: {
      hidden: !ready,
      items: (order?.lineItems ?? []).map((line, index) => ({
        id: `${line.variantId ?? line.title}-${index}`,
        title: line.title,
        variantTitle: line.variantTitle,
        quantity: line.quantity,
        imageUrl: line.imageUrl,
        unitPrice: money(line.unitPrice),
        total: money(line.totalPrice) ?? "",
      })),
    },
    totals: {
      hidden: !ready,
      itemCount: order?.itemCount ?? 0,
      subtotal: money(order?.subtotal),
      discount: money(order?.totalDiscount),
      discountCodes: order?.discountCodes ?? [],
      shipping: money(order?.totalShipping),
      shippingIsFree: !!order?.totalShipping && Number(order.totalShipping.amount) === 0,
      tax: money(order?.totalTax),
      refunded: money(order?.totalRefunded),
      total: money(order?.totalPrice),
      currencyCode: order?.totalPrice.currencyCode ?? "",
    },
  };
}
