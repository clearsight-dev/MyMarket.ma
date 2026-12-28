import type { ReactNode } from "react";
import { ColorScheme, ShopifyCheckoutSheetProvider, type Configuration } from "@shopify/checkout-sheet-kit";

/**
 * Shopify's Checkout Kit for the whole app (2026-12-10): one checkout sheet, which the Checkout page's
 * tile (CheckoutWebView01) presents over the app. The checkout draws in the store's own checkout
 * branding (`ColorScheme.web`), as the web view showed it. `preloading` lets a screen warm the checkout
 * before it opens (`preload`), which nothing does yet.
 */
const CONFIGURATION: Configuration = { colorScheme: ColorScheme.web, preloading: true };

export function CheckoutSheetProvider({ children }: { children: ReactNode }) {
  return <ShopifyCheckoutSheetProvider configuration={CONFIGURATION}>{children}</ShopifyCheckoutSheetProvider>;
}
