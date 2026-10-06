import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { formatMoney, useCart, useCustomer, useStoreCredit, useStoreCreditHistory } from "@tiledev/sdk-shopify";
import { useCallback, useMemo, useState } from "react";
import { monthAndDay, monthAndYear } from "@/core/utils/dates";
import { useSignIn } from "./useSignIn";

/**
 * Everything the StoreCredit screen wires: the balance (sdk-shopify's `useStoreCredit`, as Account's
 * row), the activity behind it (`useStoreCreditHistory`, from the same source: Tile Credit's ledger in
 * this app), the sign-in prompt when signed out, and the header bar.
 *
 * - **Signed out:** the empty state with Sign In, which opens the app's sign-in (`useSignIn`).
 * - **While the stored session is read** the card and the list show their spinners, so a returning
 *   shopper never sees the sign-in prompt first.
 * - **Signed in:** the balance and the newest page of activity, both refreshed each time the page
 *   shows (it stays in the stack, and a balance from the first visit goes stale), and on a pull. A
 *   failed refresh keeps what is shown; with nothing shown, the card says it couldn't load and the list
 *   offers Retry. The next page loads half a screen from the end.
 * - **A source this shopper can't read** (Shopify's store credit for an email-and-password session, App
 *   Store review's): the card's "couldn't load" line, and no activity list.
 * - **No activity yet:** the list says so, and its button goes shopping.
 * - **Back** returns to where the shopper was, or Home when opened straight from the
 *   `store-credit` link, as production.
 */
export function useStoreCreditPage() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const customer = useCustomer();
  const credit = useStoreCredit();
  const history = useStoreCreditHistory();
  const signIn = useSignIn();
  const { itemCount } = useCart();
  const [refreshing, setRefreshing] = useState(false);

  const { loggedIn } = customer;
  const refreshCredit = credit.refresh;
  const refreshHistory = history.refresh;
  useFocusEffect(
    useCallback(() => {
      if (!loggedIn) return;
      void refreshCredit();
      void refreshHistory();
    }, [loggedIn, refreshCredit, refreshHistory]),
  );

  async function pullToRefresh() {
    setRefreshing(true);
    try {
      await Promise.all([refreshCredit(), refreshHistory()]);
    } finally {
      setRefreshing(false);
    }
  }

  // Formatted once per change, not on every render: the list redraws its lines only when these do.
  const entries = useMemo(
    () =>
      history.entries.map((entry) => ({
        id: entry.id,
        kind: entry.kind,
        isCredit: entry.isCredit,
        amount: formatMoney(entry.amount),
        date: monthAndDay(entry.createdAt),
        month: monthAndYear(entry.createdAt),
        note: entry.note,
        orderName: entry.orderName,
      })),
    [history.entries],
  );

  const signedOut = !customer.loggedIn && !customer.restoring;
  const noActivityList = signedOut || (customer.loggedIn && !history.available);
  const balance = credit.available && credit.balance ? formatMoney(credit.balance) : null;
  return {
    header: {
      cartCount: itemCount,
      onBack: () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" })),
      onPressCart: () => nav.navigate("Cart"),
    },
    signedOut: { visible: signedOut, onAction: () => void signIn.start() },
    balance: {
      hidden: signedOut,
      balance,
      loading: customer.restoring || (credit.loading && !balance),
      error: customer.loggedIn && !credit.loading && !balance && (!!credit.error || !credit.available),
    },
    activityHeading: { visible: !noActivityList },
    activity: {
      hidden: noActivityList,
      entries,
      loading: customer.restoring || history.loading,
      loadingMore: history.loadingMore,
      error: !!history.error && entries.length === 0,
      onRetry: () => void refreshHistory(),
      refreshing,
      onRefresh: () => void pullToRefresh(),
      onEndReached: () => {
        if (history.hasMore && !history.loading && !history.loadingMore) history.loadMore();
      },
      onEmptyAction: () => nav.navigate("Tabs", { screen: "Home" }),
    },
  };
}
