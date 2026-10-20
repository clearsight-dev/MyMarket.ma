import type { WebPageViewProps } from "./shared";

/**
 * Web (the Tile preview, a browser): no web view. A web view can't run in a browser, so there the tile
 * shows a short note and a button that opens the page in a new tab (index.tsx), as CheckoutWebView01
 * does with the checkout. This file keeps react-native-webview, which has no web version, out of the web
 * bundle.
 */
export function WebPageView(_props: WebPageViewProps) {
  return null;
}
