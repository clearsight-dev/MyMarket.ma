import type { CheckoutPageProps } from "./shared";

/**
 * Web (the Tile preview, a browser): no checkout inside the page. A web view can't run in a browser, so
 * there the tile shows a message and a button that opens the checkout in a new tab (index.tsx), as
 * OrderStatus01 does with Shopify's order page. This file keeps react-native-webview, which has no web
 * version, out of the web bundle.
 */
export function CheckoutPage(_props: CheckoutPageProps) {
  return null;
}
