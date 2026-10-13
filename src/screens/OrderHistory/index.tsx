import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useOrders, useSignIn } from "@tiledev/sdk-shopify";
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
  const signIn = useSignIn({ onOpenSignInPage: (method) => nav.navigate("SignIn", { method }) });
  const header = useLLGroup(["orderHistory", "tile1"], HEADER);
  const signedOut = useLLGroup(["orderHistory", "tile2"], SIGNED_OUT);
  const noOrders = useLLGroup(["orderHistory", "tile3"], NO_ORDERS);
  const list = useLLGroup(["orderHistory", "tile4"], LIST);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="orderHistory.tile1"
        {...header}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Account"))}
      />
      <EmptyState01 llPath="orderHistory.tile2" {...signedOut} visible={orders.status === "signedOut"} onAction={() => void signIn.start()} />
      <EmptyState01
        llPath="orderHistory.tile3"
        {...noOrders}
        visible={orders.status === "empty"}
        onAction={() => nav.navigate("Tabs", { screen: "Home" })}
      />
      <OrderList01
        llPath="orderHistory.tile4"
        {...list}
        hidden={orders.status === "signedOut" || orders.status === "empty"}
        orders={orders.orders}
        loading={orders.status === "loading"}
        loadingMore={orders.loadingMore}
        error={orders.status === "failed"}
        onRetry={orders.viewed}
        refreshing={orders.refreshing}
        onRefresh={orders.pullToRefresh}
        onEndReached={orders.loadMore}
        onPressOrder={(id) => nav.navigate("Order", { id })}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
