import { StackActions, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCheckoutPage } from "@tiledev/sdk-shopify";
import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CheckoutWebView01,
  SettingsHeader01,
  type CheckoutWebView01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { CHECKOUT_KIT } from "@/config";
import { inAppLanguage } from "@/core/services/storeLinks";
import { useLL, useLLGroup, useTheme } from "@/core/providers";
import { tabPage } from "@/navigation/tabPage";

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADER: SettingsHeader01Props = { title: "Checkout", backLabel: "Close checkout" };

/** App-level Live Layer setting: which checkout a phone shows. */
const CHECKOUT_TYPE_PATH = ["settings", "checkout", "type"] as const;

/**
 * Shopify's checkout inside the app, for the cart: sdk-shopify's `useCheckoutPage` (0.15, "Way 1"). When
 * the order lands it raises `checkout:completed` with the cart as placed (`purchase`, through the
 * analytics bridge; Cart Assist marks the cart spent), then Order Confirmed replaces this page, so Back
 * doesn't return to a finished checkout, and only then a fresh cart starts. A cart that empties while
 * checkout is open says so (the SDK's alert), and the page says the cart is empty.
 *
 * The Live Layer's `settings.checkout.type` picks the checkout: `kit`, Shopify's Checkout Kit, a sheet the tile opens
 * over this page, or `web`, Shopify's page in a web view under this page's header. Anything else is `CHECKOUT_KIT`
 * (src/config). Read as the page opens and kept: a publish doesn't swap a checkout the shopper is filling in.
 * Closing it without ordering leaves this page too, as its header's back does, so the shopper is back
 * where they tapped Checkout (the cart or the product).
 */
export default function Checkout() {
  const { theme } = useTheme();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const checkout = useCheckoutPage({
    onOrderPlaced: ({ checkoutOpenedAt }) => nav.dispatch(StackActions.replace("OrderConfirmed", { checkoutOpenedAt })),
  });
  const checkoutType = useLL<unknown>(CHECKOUT_TYPE_PATH);
  const [checkoutKit] = useState(() => (checkoutType === "kit" ? true : checkoutType === "web" ? false : CHECKOUT_KIT));
  const header = useLLGroup(["checkout", "tile1"], HEADER);
  const webView = useLLGroup<Partial<CheckoutWebView01Props>>(["checkout", "tile2"]);
  const leave = () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", tabPage("Home")));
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
      <CheckoutWebView01 llPath="checkout.tile2" {...webView} url={checkout.url ? inAppLanguage(checkout.url) : checkout.url} checkoutKit={checkoutKit} onOrderPlaced={checkout.orderPlaced} onClose={leave} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
