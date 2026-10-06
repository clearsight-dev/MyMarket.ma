import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { formatMoney, useCustomer, useOrders } from "@tiledev/sdk-shopify";
import { useCallback, useState } from "react";
import { shortDate } from "@/core/utils/dates";
import { useSignIn } from "./useSignIn";

/**
 * Everything the OrderHistory screen wires: the signed-in customer's orders (sdk-shopify's
 * `useOrders`, for either sign-in), newest first, a page at a time.
 *
 * - **Signed out:** the sign-in prompt. **No orders:** the empty state, whose button goes shopping.
 * - **While the stored session is read** the list shows its spinner, so a returning shopper never
 *   sees the sign-in prompt first.
 * - **Each visit refreshes** with the list kept on screen (production replaced it with a spinner every
 *   time); pull to refresh too. The next page loads half a screen from the end (production stopped at
 *   25 orders).
 * - **A row** opens that order's page.
 */
export function useOrderHistoryPage() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const customer = useCustomer();
  const history = useOrders();
  const signIn = useSignIn();
  const [refreshing, setRefreshing] = useState(false);

  const { loggedIn } = customer;
  const { refresh } = history;
  useFocusEffect(
    useCallback(() => {
      if (loggedIn) void refresh();
    }, [loggedIn, refresh]),
  );

  async function pullToRefresh() {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }

  const signedOut = !customer.loggedIn && !customer.restoring;
  const noOrders = customer.loggedIn && !history.loading && !history.error && history.orders.length === 0;
  return {
    header: { onBack: () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Account")) },
    signedOut: { visible: signedOut, onAction: () => void signIn.start() },
    empty: { visible: noOrders, onAction: () => nav.navigate("Tabs", { screen: "Home" }) },
    list: {
      hidden: signedOut || noOrders,
      items: history.orders.map((order) => ({
        id: order.id,
        name: order.name,
        date: shortDate(order.processedAt),
        progress: order.progress,
        total: formatMoney(order.totalPrice),
      })),
      loading: customer.restoring || history.loading,
      loadingMore: history.loadingMore,
      error: !!history.error && history.orders.length === 0,
      onRetry: () => void refresh(),
      refreshing,
      onRefresh: () => void pullToRefresh(),
      onEndReached: () => {
        if (history.hasMore && !history.loading && !history.loadingMore) history.loadMore();
      },
      onPressOrder: (id: string) => nav.navigate("Order", { id }),
    },
  };
}
