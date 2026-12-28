/** Production's words (its Checkout screen), and the words of what's new: the error, Retry and the preview. */
export const DEFAULTS = {
  emptyText: "Your cart is empty.",
  loadingLabel: "Loading checkout",
  errorText: "Couldn't load checkout. Check your connection and try again.",
  retryLabel: "Retry",
  previewMessage: "Checkout opens inside the app on a phone. Here it opens in a new tab, and the preview can't see the order being placed.",
  openLabel: "Open Checkout",
};

/*
 * Which addresses mean the order is placed, and the script that reports each address change, are
 * sdk-shopify's (`isOrderPlacedUrl`, `REPORT_ADDRESS_CHANGES_SCRIPT`, 0.10): CheckoutPage.native.tsx
 * imports them. This tile kept its own copies until 2026-10-06.
 */

/** What the tile hands its checkout page: the words already checked, so none is empty. */
export interface CheckoutPageProps {
  /** Shopify's checkout. */
  url: string;
  onOrderPlaced: (url: string) => void;
  onNavigate?: (url: string) => void;
  loadingLabel: string;
  errorText: string;
  retryLabel: string;
  /** The colours to draw, worked out by the tile with its defaults (index.tsx): drawn as they are. */
  backgroundColor: string;
  spinnerColor: string;
  messageColor: string;
  buttonColor: string;
  buttonTextColor: string;
}
