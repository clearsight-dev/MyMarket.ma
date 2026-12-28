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
import { useDeliveryTracking } from "@/core/services/deliveryTracking";
import { inAppLanguage } from "@/core/services/storeLinks";
import { useAppSettings, useLLGroup } from "@/core/providers";

type OrderRoute = RouteProp<{ Order: { id?: string } }, "Order">;

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADER: SettingsHeader01Props = { title: "Order Details" };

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
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { id } = useRoute<OrderRoute>().params ?? {};
  const order = useOrder(id, { onBoughtAgain: () => nav.navigate("Cart") });
  useFocusEffect(order.viewed);
  const { itemCount } = useCart();
  const shown = order.order;
  // The delivery's live map, once the delivery company has the order; until then Shopify's page for it.
  const deliveryMap = useDeliveryTracking(shown?.name);
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();
  const header = useLLGroup(["order", "tile1"], HEADER, {
    cartIcon: app.buttons.cartIcon,
    favoritesIcon: app.buttons.wishlistNotSavedIcon,
  });
  const buyAgain = useLLGroup<Partial<BuyAgainButton01Props>>(["order", "tile2"]);
  const status = useLLGroup<Partial<OrderStatus01Props>>(["order", "tile3"]);
  const items = useLLGroup<Partial<OrderLineItems01Props>>(["order", "tile4"]);
  const totals = useLLGroup<Partial<OrderTotals01Props>>(["order", "tile5"]);

  return (
    <View style={[styles.root, { backgroundColor: "#F1F1F1" }]}>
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
          order={shown ? { ...shown, statusPageUrl: deliveryMap ?? (shown.statusPageUrl ? inAppLanguage(shown.statusPageUrl) : null) } : shown}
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
