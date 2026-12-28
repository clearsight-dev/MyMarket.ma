import type { ReactNode } from "react";

/**
 * Web (the Tile preview, a browser): Checkout Kit is native only, and the checkout opens in a new tab
 * there (CheckoutWebView01), so there's nothing to provide. This file keeps `@shopify/checkout-sheet-kit`
 * out of the web bundle; a phone gets CheckoutSheetProvider.native.tsx.
 */
export function CheckoutSheetProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
