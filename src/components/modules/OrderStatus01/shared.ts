import type { TTypography } from "@tiledev/types";

/** Production's words (its order page and its order service), and the words of what's new. */
export const DEFAULTS = {
  confirmedLabel: "Confirmed",
  partiallyFulfilledLabel: "Partially fulfilled",
  fulfilledLabel: "Fulfilled",
  cancelledLabel: "Cancelled",
  confirmedCaption: "You'll receive an email when your order is ready.",
  partiallyFulfilledCaption: "Part of your order is on its way.",
  fulfilledCaption: "Your order is on its way or has been delivered.",
  cancelledCaption: "This order was cancelled on {date}.",
  viewOnShopifyLabel: "View on Shopify",
  loadingLabel: "Loading your order",
  errorText: "Couldn't load this order",
  retryLabel: "Retry",
  pageTitle: "Order Status",
  closeLabel: "Close",
  pageLoadingLabel: "Loading the order's page",
  pageErrorText: "Couldn't load this page. Check your connection and try again.",
  // The order summary's heading (2026-10-05).
  orderNameLabel: "Order {name}",
  placedLabel: "Placed {date}",
};

/** What the tile hands its Shopify page: the words already checked, so none is empty. */
export interface ShopifyOrderPageProps {
  /** Shopify's page for the order. */
  url: string;
  /** The close button and Android's back button. */
  onClose: () => void;
  title: string;
  closeLabel: string;
  loadingLabel: string;
  errorText: string;
  retryLabel: string;
  /** The colours to draw, worked out by the tile with its defaults (index.tsx): drawn as they are. */
  backgroundColor: string;
  /** The heading. */
  titleColor: string;
  /** The message when the page can't load. */
  errorTextColor: string;
  /** The spinner and the Retry button. */
  accentColor: string;
  /** Retry's words. */
  retryTextColor: string;
  titleTypography?: TTypography;
}
