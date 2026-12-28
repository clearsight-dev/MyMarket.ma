import { useFocusEffect, useIsFocused, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useOrders } from "@tiledev/sdk-shopify";
import { useMemo } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StyleSheet, View } from "react-native";
import {
  EmptyState01,
  OrderList01,
  SettingsHeader01,
  type EmptyState01Props,
  type OrderList01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { useRequireSignIn } from "@/core/hooks/useRequireSignIn";
import { useLLGroup, useTheme } from "@/core/providers";
import { orderKey, useOrderExtras } from "@/core/services/orderExtras";
import { tabPage } from "@/navigation/tabPage";

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADER: SettingsHeader01Props = { title: "Order History" };
const SIGNED_OUT: EmptyState01Props = {
  title: "Sign in to view your orders",
  message: "Your order history will appear here once you sign in.",
  actionLabel: "Sign In",
};
const NO_ORDERS: EmptyState01Props = {
  title: "No orders yet",
  message: "When you place an order, it will show up here.",
  actionLabel: "Start Shopping",
};
// The order cards' words, in the app's language until the store publishes its own.
const ORDERS: Partial<OrderList01Props> = {
  numberLabel: "Order number",
  itemsLabel: "{count} items",
  oneItemLabel: "1 item",
  paidLabel: "Paid",
  pendingLabel: "Payment pending",
  authorizedLabel: "Payment authorized",
  partiallyPaidLabel: "Partially paid",
  partiallyRefundedLabel: "Partially refunded",
  refundedLabel: "Refunded",
  voidedLabel: "Voided",
  expiredLabel: "Expired",
};

/**
 * Account's Order History row: the signed-in customer's orders, newest first. The list is the
 * scroller; the sign-in prompt and the empty state take its place when there's nothing to list.
 *
 * sdk-shopify's `useOrders` (0.15, "Way 1"), for either sign-in: while the stored session is read the
 * list shows its spinner, so a returning shopper never sees the sign-in prompt first; each visit and a
 * pull read it again with the list kept on screen (production replaced it with a spinner every time);
 * the next page loads half a screen from the end (production stopped at 25). A row opens that order.
 */
export default function OrderHistory() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const orders = useOrders();
  useFocusEffect(orders.viewed);
  const signIn = useRequireSignIn();
  const header = useLLGroup(["orderHistory", "tile1"], HEADER);
  const signedOut = useLLGroup(["orderHistory", "tile2"], SIGNED_OUT);
  const noOrders = useLLGroup(["orderHistory", "tile3"], NO_ORDERS);
  const list = useLLGroup<Partial<OrderList01Props>>(["orderHistory", "tile4"], ORDERS);
  // Each order's photos and payment, which the SDK's list doesn't carry.
  const { extras, loading: photosLoading } = useOrderExtras(useIsFocused());
  const listed = useMemo(() => orders.orders.map((order) => ({ ...order, ...extras[orderKey(order.id)] })), [orders.orders, extras]);

  // Shopify's page for the order goes along, so it opens at once.
  const openOrder = (id: string) => {
    const order = orders.orders.find((entry) => entry.id === id);
    nav.navigate("Order", { id, name: order?.name, url: order?.statusPageUrl ?? undefined });
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="orderHistory.tile1"
        {...header}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", tabPage("Account")))}
      />
      <EmptyState01 llPath="orderHistory.tile2" {...signedOut} visible={orders.status === "signedOut"} onAction={() => signIn.requireSignIn()} />
      <EmptyState01
        llPath="orderHistory.tile3"
        {...noOrders}
        visible={orders.status === "empty"}
        onAction={() => nav.navigate("Tabs", tabPage("Home"))}
      />
      <OrderList01
        llPath="orderHistory.tile4"
        {...list}
        hidden={orders.status === "signedOut" || orders.status === "empty"}
        orders={listed}
        photosLoading={photosLoading}
        loading={orders.status === "loading"}
        loadingMore={orders.loadingMore}
        error={orders.status === "failed"}
        onRetry={orders.viewed}
        refreshing={orders.refreshing}
        onRefresh={orders.pullToRefresh}
        onEndReached={orders.loadMore}
        onPressOrder={openOrder}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
