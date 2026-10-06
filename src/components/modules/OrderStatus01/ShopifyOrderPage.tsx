import type { ShopifyOrderPageProps } from "./shared";

/**
 * Web (the Tile preview, a browser): no page inside the app. There, "View on Shopify" opens Shopify's
 * page in a new tab (index.tsx), as a web view can't run in a browser; this file keeps
 * react-native-webview, which has no web version, out of the web bundle.
 */
export function ShopifyOrderPage(_props: ShopifyOrderPageProps) {
  return null;
}
