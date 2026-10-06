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
import { useOrderHistoryPage } from "@/core/hooks/useOrderHistoryPage";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`orderHistory.tile<N>`), in production's words.
const HEADER: SettingsHeader01Props = { title: "Order History", showCart: false };
// Amore's signed-out icon: a sign-in arrow (2026-10-05).
const SIGNED_OUT: EmptyState01Props = {
  icon: "log-in-outline",
  title: "Sign in to view your orders",
  message: "Your order history will appear here once you sign in.",
  actionLabel: "Sign In",
};
const NO_ORDERS: EmptyState01Props = {
  icon: "cube-outline",
  title: "No orders yet",
  message: "When you place an order, it will show up here.",
  actionLabel: "Start Shopping",
};
const LIST: Partial<OrderList01Props> = {};

/**
 * Account's Order History row: the signed-in customer's orders, newest first. The list is the
 * scroller; the sign-in prompt and the empty state take its place when there's nothing to list.
 * `useOrderHistoryPage` wires them.
 */
export default function OrderHistory() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const page = useOrderHistoryPage();
  const header = useLLGroup(["orderHistory", "tile1"], HEADER);
  const signedOut = useLLGroup(["orderHistory", "tile2"], SIGNED_OUT);
  const noOrders = useLLGroup(["orderHistory", "tile3"], NO_ORDERS);
  const list = useLLGroup(["orderHistory", "tile4"], LIST);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01 llPath="orderHistory.tile1" {...header} {...page.header} />
      <EmptyState01 llPath="orderHistory.tile2" {...signedOut} {...page.signedOut} />
      <EmptyState01 llPath="orderHistory.tile3" {...noOrders} {...page.empty} />
      <OrderList01 llPath="orderHistory.tile4" {...list} {...page.list} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
