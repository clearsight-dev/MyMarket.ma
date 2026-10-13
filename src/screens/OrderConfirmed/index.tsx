import { StackActions, useFocusEffect, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { useOrderConfirmation } from "@tiledev/sdk-shopify";
import { useCallback } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OrderConfirmation01, type OrderConfirmation01Props } from "@/components/modules";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults (`orderConfirmed.tile1`): the tile's own are production's words and look.
const CONFIRMATION: Partial<OrderConfirmation01Props> = {};

type OrderConfirmedRoute = RouteProp<{ OrderConfirmed: { checkoutOpenedAt?: number } | undefined }, "OrderConfirmed">;

/**
 * The app's thank-you page, which replaces Checkout once the order lands.
 *
 * - **The order's number and the confirmation email,** for a signed-in shopper only: sdk-shopify's
 *   `useOrderConfirmation` (0.15, "Way 1"), the newest order placed since checkout opened, so the page
 *   shows no number rather than the order before.
 * - **Continue Shopping** goes back to Home, dropping the pages under this one (the cart, the product).
 *   Production replaced this page with a new Home on top of them, so Back from Home led to an empty cart.
 * - **Android's back button** does the same. Production meant to block it but didn't. The iOS swipe is
 *   off in the navigator.
 */
export default function OrderConfirmed() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { checkoutOpenedAt } = useRoute<OrderConfirmedRoute>().params ?? {};
  const order = useOrderConfirmation(checkoutOpenedAt);
  const confirmation = useLLGroup(["orderConfirmed", "tile1"], CONFIRMATION);
  const continueShopping = useCallback(() => nav.dispatch(StackActions.popTo("Tabs", { screen: "Home" })), [nav]);
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener("hardwareBackPress", () => {
        continueShopping();
        return true;
      });
      return () => listener.remove();
    }, [continueShopping]),
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <OrderConfirmation01
        llPath="orderConfirmed.tile1"
        {...confirmation}
        orderNumber={order.orderNumber}
        email={order.email}
        onContinue={continueShopping}
        topInset={insets.top}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
