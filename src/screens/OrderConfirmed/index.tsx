import { useRoute, type RouteProp } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OrderConfirmation01, type OrderConfirmation01Props } from "@/components/modules";
import { useOrderConfirmedPage } from "@/core/hooks/useOrderConfirmedPage";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults (`orderConfirmed.tile1`): the tile's own are production's words and look.
const CONFIRMATION: Partial<OrderConfirmation01Props> = {};

type OrderConfirmedRoute = RouteProp<{ OrderConfirmed: { checkoutOpenedAt?: number } | undefined }, "OrderConfirmed">;

/**
 * The app's thank-you page, which replaces Checkout once the order lands. `useOrderConfirmedPage`
 * wires the order's number, the email and the way back to Home.
 */
export default function OrderConfirmed() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const page = useOrderConfirmedPage(useRoute<OrderConfirmedRoute>().params);
  const confirmation = useLLGroup(["orderConfirmed", "tile1"], CONFIRMATION);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <OrderConfirmation01
        llPath="orderConfirmed.tile1"
        {...confirmation}
        {...page.confirmation}
        topInset={insets.top}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
