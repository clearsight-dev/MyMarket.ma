import { useRoute, type RouteProp } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CartLineList01,
  CartOrderNote01,
  CartStoreCredit01,
  CartSummaryBar01,
  EmptyState01,
  type CartLineList01Props,
  type CartOrderNote01Props,
  type CartStoreCredit01Props,
  type CartSummaryBar01Props,
  type EmptyState01Props,
} from "@/components/modules";
import { useCartPage } from "@/core/hooks/useCartPage";
import { useGiveawayVariantIds } from "@/core/hooks/useItemsYouWonPage";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`cartItems.tile<N>`).
// Amore's empty cart: the icon in its circle, a title and a line, a rounded button (2026-10-05).
const EMPTY: EmptyState01Props = {
  icon: "cart-outline",
  title: "Your cart is empty",
  message: "Once you add something it shows up here, ready when you are.",
  actionLabel: "Start Shopping",
};
// Amore's pre-order plan is "Pre-authorize": checkout takes nothing, and the price is charged when the
// order ships. The pill says the first ({amount}: $0.00), the note the second (decided 2026-10-05, Head
// of Engineering: "Pre-Authorized at $0 / Pay $<amount> when it ships").
const LINES: Partial<CartLineList01Props> = {
  preOrderLabel: "Pre-Authorized at {amount}",
  preOrderNote: "Pay {amount} when it ships",
};
const NOTE: Partial<CartOrderNote01Props> = {};
const STORE_CREDIT: Partial<CartStoreCredit01Props> = {};
const SUMMARY: Partial<CartSummaryBar01Props> = {};

type CartItemsRoute = RouteProp<{ CartItems: { expired?: boolean } | undefined }, "CartItems">;

/**
 * The Cart tab: the lines (the scroller), with the order note under the last one; store credit and the
 * summary bar pinned below. `useCartPage` wires it; `expired` (from checkout's expired-hold check)
 * opens the bar's "Expired items in your cart".
 */
export default function CartItems() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { expired } = useRoute<CartItemsRoute>().params ?? {};
  const giveawayVariantIds = useGiveawayVariantIds();
  const page = useCartPage({ expired, giveawayVariantIds });
  const empty = useLLGroup(["cartItems", "tile1"], EMPTY);
  const lines = useLLGroup(["cartItems", "tile2"], LINES);
  const note = useLLGroup(["cartItems", "tile3"], NOTE);
  const storeCredit = useLLGroup(["cartItems", "tile4"], STORE_CREDIT);
  const summary = useLLGroup(["cartItems", "tile5"], SUMMARY);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <EmptyState01 llPath="cartItems.tile1" {...empty} {...page.empty} />
      <CartLineList01 llPath="cartItems.tile2" {...lines} {...page.lines}>
        <CartOrderNote01 llPath="cartItems.tile3" {...note} {...page.note} />
      </CartLineList01>
      <CartStoreCredit01 llPath="cartItems.tile4" {...storeCredit} {...page.storeCredit} />
      <CartSummaryBar01 llPath="cartItems.tile5" {...summary} {...page.summary} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
