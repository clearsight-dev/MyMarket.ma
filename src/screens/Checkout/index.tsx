import { useRoute, type RouteProp } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import {
  CheckoutWebView01,
  SettingsHeader01,
  type CheckoutWebView01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { useCheckoutPage } from "@/core/hooks/useCheckoutPage";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`checkout.tile<N>`), in production's words and look: ✕ to
// close, "Checkout" on the left, the "Secure" badge where the cart would be, a line under the bar.
const HEADER: SettingsHeader01Props = {
  title: "Checkout",
  titleAlign: "left",
  backIcon: "close",
  backLabel: "Close checkout",
  showCart: false,
  showSecureBadge: true,
  showDivider: true,
};
const CHECKOUT: Partial<CheckoutWebView01Props> = {};

type CheckoutRoute = RouteProp<{ Checkout: { checkoutUrl?: string; source?: "auctionWins" } | undefined }, "Checkout">;

/**
 * Shopify's checkout inside the app, for the cart, or for the auction wins on their own link
 * (`checkoutUrl`). `useCheckoutPage` wires what happens when the order lands.
 */
export default function Checkout() {
  const { theme } = useTheme();
  const params = useRoute<CheckoutRoute>().params;
  const page = useCheckoutPage(params);
  const header = useLLGroup(["checkout", "tile1"], HEADER);
  const checkout = useLLGroup(["checkout", "tile2"], CHECKOUT);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01 llPath="checkout.tile1" {...header} {...page.header} />
      <CheckoutWebView01 llPath="checkout.tile2" {...checkout} {...page.webView} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
