import type { TSpacing } from "@tiledev/types";
import type { OrderProgress, OrderStatus01Props } from "./index";

/** Shopify's page for the order, as the order's `statusPageUrl` carries it. */
export const statusPageUrl = "https://shop.ambermarie.example/68843864220/orders/4f1c2a9be0d7/authenticate?key=7d2c1e";

/** One order in each status, as the screen passes it, its name and dates formatted. */
const placed = { orderName: "#1043", date: "Jul 23, 2026", statusPageUrl };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  confirmed: { ...placed, progress: "confirmed" },
  partiallyFulfilled: { ...placed, progress: "partiallyFulfilled" },
  fulfilled: { ...placed, progress: "fulfilled" },
  cancelled: { ...placed, progress: "cancelled", cancelledDate: "Jul 25, 2026" },
  // A cancelled order whose cancellation day isn't known: no caption that names it.
  cancelledWithoutDate: { ...placed, progress: "cancelled" },
  // A status the tile doesn't know reads as confirmed, as production's default.
  unknownProgress: { ...placed, progress: "returned" as OrderProgress },
  // No page to link to: no "View on Shopify".
  withoutStatusPage: { orderName: "#1043", date: "Jul 23, 2026", progress: "fulfilled", statusPageUrl: null },
  // An order not processed yet has no date.
  withoutDate: { orderName: "#1043", progress: "confirmed", statusPageUrl },
  // No name to head the card with (or only spaces): no heading, and nothing read as one.
  withoutOrderName: { date: "Jul 23, 2026", progress: "fulfilled", statusPageUrl, orderName: "  " },
  // Neither a name nor a date: the status's badge alone.
  statusOnly: { progress: "fulfilled" },
  // The PM's own words for the heading.
  relabelledHeading: { ...placed, progress: "fulfilled", orderNameLabel: "Your order {name}", placedLabel: "Ordered on {date}" },
  loading: { ...placed, loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Fetching your order" },
  error: { ...placed, error: true },
  errorRelabelled: { error: true, errorText: "This order didn't load", retryLabel: "Try Again" },
  // The PM's own words for every status, caption, the link and its page.
  relabelled: {
    ...placed,
    progress: "cancelled",
    cancelledDate: "Jul 25, 2026",
    cancelledLabel: "Called off",
    cancelledCaption: "Called off on {date}; your refund is on its way.",
    viewOnShopifyLabel: "Track & Returns",
    pageTitle: "Your Order",
    closeLabel: "Done",
    pageLoadingLabel: "Opening your order",
    pageErrorText: "No connection right now.",
    retryLabel: "Try Again",
  },
  relabelledStatuses: {
    ...placed,
    confirmedLabel: "Order placed",
    confirmedCaption: "We'll email you when it ships.",
    partiallyFulfilledLabel: "Partly shipped",
    partiallyFulfilledCaption: "Some of it is on its way.",
    fulfilledLabel: "Shipped",
    fulfilledCaption: "It's all on its way.",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    ...placed,
    progress: "cancelled",
    cancelledDate: "Jul 25, 2026",
    confirmedLabel: "",
    partiallyFulfilledLabel: "",
    fulfilledLabel: "",
    cancelledLabel: "",
    confirmedCaption: "",
    partiallyFulfilledCaption: "",
    fulfilledCaption: "",
    cancelledCaption: "",
    viewOnShopifyLabel: "",
    loadingLabel: "",
    errorText: "",
    retryLabel: "",
    pageTitle: "",
    closeLabel: "",
    pageLoadingLabel: "",
    pageErrorText: "",
    orderNameLabel: "",
    placedLabel: "",
  },
  pmHidesParts: { ...placed, progress: "fulfilled", showOrderName: false, showIcon: false, showDate: false, showViewOnShopify: false },
  pmLook: {
    ...placed,
    progress: "fulfilled",
    cardColor: "#101010",
    cardRadius: 4,
    orderNameColor: "#0a0a0a",
    orderNameTypography: { fontSize: 24 },
    titleColor: "#111111",
    titleTypography: { fontSize: 16 },
    statusBadgeColor: "#0b0b0b",
    dividerColor: "#0c0c0c",
    captionColor: "#222222",
    dateColor: "#333333",
    iconColor: "#444444",
    linkBackgroundColor: "#555555",
    linkTextColor: "#666666",
    linkIconColor: "#777777",
    spacing: { marginTop: 8, paddingLeft: 24 },
  },
  pmCancelledLook: { ...placed, progress: "cancelled", cancelledDate: "Jul 25, 2026", cancelledIconColor: "#880000", accentColor: "#123456" },
  // What a bad publish could send: words where numbers and switches belong, and words and negatives
  // in the spacing.
  badLiveLayerValues: {
    ...placed,
    progress: "fulfilled",
    cardRadius: "round" as unknown as number,
    showDate: "no" as unknown as boolean,
    fulfilledLabel: 7 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, OrderStatus01Props>;
