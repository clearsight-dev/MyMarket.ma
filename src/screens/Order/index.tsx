import { useFocusEffect, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { useCart, useOrder } from "@tiledev/sdk-shopify";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BuyAgainButton01,
  OrderLineItems01,
  OrderStatus01,
  OrderTotals01,
  SettingsHeader01,
  type BuyAgainButton01Props,
  type OrderLineItems01Props,
  type OrderStatus01Props,
  type OrderTotals01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`order.tile<N>`). The order's name heads the status card,
// so the bar names the page (2026-10-05).
const HEADER: SettingsHeader01Props = { title: "Order Details" };
const BUY_AGAIN: Partial<BuyAgainButton01Props> = {};
const STATUS: Partial<OrderStatus01Props> = {};
const ITEMS: Partial<OrderLineItems01Props> = {};
const TOTALS: Partial<OrderTotals01Props> = {};

type OrderRoute = RouteProp<{ Order: { id?: string } }, "Order">;

/**
 * One order, from Order History or the `orders/:id` link, read as an order summary (redesigned
 * 2026-10-05, Head of Engineering: Buy again sat on top, above the status): the order's name, date and
 * status with "View on Shopify" for tracking, returns and the rest; its items; its totals; and Buy again
 * on a bar pinned under the page, out of the scroll.
 *
 * sdk-shopify's `useOrder` (0.15, "Way 1"), for either sign-in: read again on each visit with the page
 * kept; the status card holds the first load and its error (Retry), and the other tiles wait for the
 * order. Buy again adds the items back through the cart's own stock rules and Cart Hold's (a size held
 * in other carts is skipped), says what happened in one alert, and opens the cart once anything went in.
 * Back returns to Order History, or there when the page opened straight from a link.
 */
export default function Order() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { id } = useRoute<OrderRoute>().params ?? {};
  const order = useOrder(id, { onBoughtAgain: () => nav.navigate("Cart") });
  useFocusEffect(order.viewed);
  const { itemCount } = useCart();
  const shown = order.order;
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();
  const header = useLLGroup(["order", "tile1"], HEADER, commonButtons.settingsHeader);
  const buyAgain = useLLGroup(["order", "tile2"], BUY_AGAIN);
  const status = useLLGroup(["order", "tile3"], STATUS);
  const items = useLLGroup(["order", "tile4"], ITEMS);
  const totals = useLLGroup(["order", "tile5"], TOTALS);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surface }]}>
      <SettingsHeader01
        llPath="order.tile1"
        {...header}
        cartCount={itemCount}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("OrderHistory"))}
        onPressCart={() => nav.navigate("Cart")}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <OrderStatus01
          llPath="order.tile3"
          {...status}
          order={shown}
          loading={order.status === "loading"}
          error={order.status === "failed" || order.status === "notFound"}
          onRetry={order.viewed}
        />
        <OrderLineItems01 llPath="order.tile4" {...items} hidden={!shown} lines={shown?.lineItems ?? []} />
        <OrderTotals01 llPath="order.tile5" {...totals} hidden={!shown} order={shown} />
      </ScrollView>
      <BuyAgainButton01
        llPath="order.tile2"
        {...buyAgain}
        hidden={!shown}
        disabled={!shown?.lineItems.length}
        busy={order.buyingAgain}
        onPress={() => void order.buyAgain()}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  // Room under the header bar, and under the last card above the Buy again bar.
  content: { paddingTop: 16, paddingBottom: 24 },
});
