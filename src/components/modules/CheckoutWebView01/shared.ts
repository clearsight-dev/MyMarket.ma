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
 * On a phone the checkout is Shopify's Checkout Kit (2026-12-10), which says itself when the order is
 * placed. Until then it was react-native-webview, and the order was noticed from the page's address
 * (sdk-shopify's `isOrderPlacedUrl` and `REPORT_ADDRESS_CHANGES_SCRIPT`). Both are here: `checkoutKit` picks.
 */

/** What the tile hands its checkout page: the words already checked, so none is empty. */
export interface CheckoutPageProps {
  /** Shopify's checkout. */
  url: string;
  /** Checkout Kit's sheet, or the web view. */
  checkoutKit: boolean;
  onOrderPlaced: (url: string) => void;
  onNavigate?: (url: string) => void;
  /** The shopper closed Checkout Kit's sheet without ordering: the page goes back. */
  onClose?: () => void;
  /** Checkout Kit's sheet was just put up over the app (each time: Retry and Open Checkout put it up again). */
  onPresented?: () => void;
  loadingLabel: string;
  errorText: string;
  retryLabel: string;
  /** With no `onClose`, the button that opens the closed checkout again. */
  openLabel: string;
  /** The colours to draw, worked out by the tile with its defaults (index.tsx): drawn as they are. */
  backgroundColor: string;
  spinnerColor: string;
  messageColor: string;
  buttonColor: string;
  buttonTextColor: string;
}
