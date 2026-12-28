import { useState, type ReactNode } from "react";
import { ColorScheme, ShopifyCheckoutSheetProvider, type Configuration } from "@shopify/checkout-sheet-kit";
import { tr } from "@/core/language/appText";

/**
 * Shopify's Checkout Kit for the whole app (2026-12-10): one checkout sheet, which the Checkout page's
 * tile (CheckoutWebView01) presents over the app. The checkout draws in the store's own checkout
 * branding (`ColorScheme.web`), as the web view showed it. `preloading` lets a screen warm the checkout
 * before it opens (`preload`), which nothing does yet.
 */
const CONFIGURATION: Configuration = { colorScheme: ColorScheme.web, preloading: true };

export function CheckoutSheetProvider({ children }: { children: ReactNode }) {
  // The sheet's title in the app's language (iOS; Android's is a fixed string). A language switch remounts this.
  const [configuration] = useState<Configuration>(() => ({ ...CONFIGURATION, title: tr("Checkout") }));
  return <ShopifyCheckoutSheetProvider configuration={configuration}>{children}</ShopifyCheckoutSheetProvider>;
}
