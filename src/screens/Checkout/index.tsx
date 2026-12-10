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
import { raiseBubbleLayer } from "@/core/providers/BubbleLayer";

type CheckoutRoute = RouteProp<{ Checkout: { checkoutUrl?: string; source?: "auctionWins" } | undefined }, "Checkout">;

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADER: SettingsHeader01Props = { title: "Checkout", backLabel: "Close checkout" };

/**
 * Shopify's checkout inside the app, for the cart, or for the auction wins on their own link
 * (`checkoutUrl`): sdk-shopify's `useCheckoutPage` (0.15, "Way 1"). When the order lands it raises
 * `checkout:completed` with the cart as placed (`purchase`, and `streamPurchase` for a show's units,
 * through the analytics bridge; Cart Assist marks the cart spent), then Order Confirmed replaces this
 * page, so Back doesn't return to a finished checkout, and only then a fresh cart starts. The wins'
 * checkout reports `purchase` with `source: "auctionWins"` and leaves the shopping cart alone. A cart
 * that empties while checkout is open (Cart Hold's sweep) says the reservation ran out, and the page
 * says the cart is empty.
 *
 * The checkout itself is Shopify's Checkout Kit (2026-12-10), a sheet the tile opens over this page.
 * Closing it without ordering leaves this page too, as its header's back does, so the shopper is back
 * where they tapped Checkout (the cart, the product, a live show's bubble over either). On iOS the show's
 * bubble stays above the sheet while it is open (`raiseBubbleLayer`, src/core/providers/BubbleLayer);
 * Android's Checkout Kit dialog covers it until it closes.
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
  const webView = useLLGroup<Partial<CheckoutWebView01Props>>(["checkout", "tile2"]);
  const leave = () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }));
  // Android draws edge to edge (Expo SDK 54): Shopify's Pay sat under the navigation bar in the web view
  // (fixed 2026-10-08). Checkout Kit keeps its own sheet clear; this keeps the page's Retry clear.
  const insets = useSafeAreaInsets();
  const androidBottom = Platform.OS === "android" ? insets.bottom : 0;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background, paddingBottom: androidBottom }]}>
      <SettingsHeader01
        llPath="checkout.tile1"
        {...header}
        onBack={leave}
      />
      <CheckoutWebView01 llPath="checkout.tile2" {...webView} url={checkout.url} onOrderPlaced={checkout.orderPlaced} onClose={leave} onPresented={raiseBubbleLayer} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
