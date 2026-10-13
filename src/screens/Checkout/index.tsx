import { StackActions, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { useCheckoutPage } from "@tiledev/sdk-shopify";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CheckoutWebView01,
  SettingsHeader01,
  type CheckoutWebView01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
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
 * (`checkoutUrl`): sdk-shopify's `useCheckoutPage` (0.15, "Way 1"). When the order lands it raises
 * `checkout:completed` with the cart as placed (`purchase`, and `streamPurchase` for a show's units,
 * through the analytics bridge; Cart Assist marks the cart spent), then Order Confirmed replaces this
 * page, so Back doesn't return to a finished checkout, and only then a fresh cart starts. The wins'
 * checkout reports `purchase` with `source: "auctionWins"` and leaves the shopping cart alone. A cart
 * that empties while checkout is open (Cart Hold's sweep) says the reservation ran out, and the page
 * says the cart is empty.
 */
export default function Checkout() {
  const { theme } = useTheme();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { checkoutUrl, source } = useRoute<CheckoutRoute>().params ?? {};
  const checkout = useCheckoutPage({
    checkoutUrl,
    source,
    onOrderPlaced: ({ checkoutOpenedAt }) => nav.dispatch(StackActions.replace("OrderConfirmed", { checkoutOpenedAt })),
  });
  const header = useLLGroup(["checkout", "tile1"], HEADER);
  const webView = useLLGroup(["checkout", "tile2"], CHECKOUT);
  // Android draws edge to edge (Expo SDK 54): Shopify's Pay now sat under the navigation bar (fixed
  // 2026-10-08). iOS's web view keeps its own content clear of the home indicator.
  const insets = useSafeAreaInsets();
  const androidBottom = Platform.OS === "android" ? insets.bottom : 0;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background, paddingBottom: androidBottom }]}>
      <SettingsHeader01
        llPath="checkout.tile1"
        {...header}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }))}
      />
      <CheckoutWebView01 llPath="checkout.tile2" {...webView} url={checkout.url} onOrderPlaced={checkout.orderPlaced} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
