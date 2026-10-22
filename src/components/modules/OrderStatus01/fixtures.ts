import type { OrderProgress } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { OrderStatus01Props } from "./index";

/** Shopify's page for the order, as the order's `statusPageUrl` carries it. */
export const statusPageUrl = "https://shop.example.com/68843864220/orders/4f1c2a9be0d7/authenticate?key=7d2c1e";

/** The order as the tile takes it: sdk-shopify's `OrderSummary` fields it shows. */
export type StatusOrder = NonNullable<OrderStatus01Props["order"]>;

/**
 * A time on a day in the phone's time zone (`month` 1–12), written as Shopify sends it (ISO 8601, UTC):
 * the tile shows it as that day wherever the test runs.
 */
export const onDay = (year: number, month: number, day: number) => new Date(year, month - 1, day, 15, 4).toISOString();

/** Order #1043, placed Jul 23, 2026, with its Shopify page, in the status given: as `useOrder` reads it. */
export function order(progress: OrderProgress, more: Partial<StatusOrder> = {}): StatusOrder {
  return { name: "#1043", processedAt: onDay(2026, 7, 23), progress, cancelledAt: null, statusPageUrl, ...more };
}

/** Cancelled on Jul 25, 2026. */
const cancelledOrder = order("cancelled", { cancelledAt: onDay(2026, 7, 25) });

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  confirmed: { order: order("confirmed") },
  partiallyFulfilled: { order: order("partiallyFulfilled") },
  fulfilled: { order: order("fulfilled") },
  cancelled: { order: cancelledOrder },
  // A cancelled order whose cancellation day isn't known: no caption that names it.
  cancelledWithoutDate: { order: order("cancelled") },
  // A status the tile doesn't know reads as confirmed, as production's default.
  unknownProgress: { order: order("returned" as OrderProgress) },
  // No page to link to: no "View on Shopify".
  withoutStatusPage: { order: order("fulfilled", { statusPageUrl: null }) },
  // An order not processed yet has no date.
  withoutDate: { order: order("confirmed", { processedAt: "" }) },
  // Dates that can't be read: left out, never "Invalid Date".
  unreadableDates: { order: order("cancelled", { processedAt: "last Tuesday", cancelledAt: "2026-13-45" }) },
  // No name to head the card with (or only spaces): no heading, and nothing read as one.
  withoutOrderName: { order: order("fulfilled", { name: "  " }) },
  // Neither a name nor a date: the status's badge alone.
  statusOnly: { order: { name: "", processedAt: "", progress: "fulfilled", cancelledAt: null, statusPageUrl: null } },
  // No order yet: confirmed, with no name, date or link.
  noOrder: { order: null },
  // An order that isn't the right shape (a missing or wrong field): what can be read, nothing else.
  badOrder: { order: { name: 1043, processedAt: 20260723, progress: null, statusPageUrl: {} } as unknown as StatusOrder },
  // The PM's own words for the heading.
  relabelledHeading: { order: order("fulfilled"), orderNameLabel: "Your order {name}", placedLabel: "Ordered on {date}" },
  loading: { order: order("confirmed"), loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Fetching your order" },
  error: { order: order("confirmed"), error: true },
  errorRelabelled: { error: true, errorText: "This order didn't load", retryLabel: "Try Again" },
  // The words on each fill in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { retryTextColor: "#101010", errorTextColor: "#202020", pageTitleColor: "#303030" },
  // The PM's own words for every status, caption, the link and its page.
  relabelled: {
    order: cancelledOrder,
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
    order: order("confirmed"),
    confirmedLabel: "Order placed",
    confirmedCaption: "We'll email you when it ships.",
    partiallyFulfilledLabel: "Partly shipped",
    partiallyFulfilledCaption: "Some of it is on its way.",
    fulfilledLabel: "Shipped",
    fulfilledCaption: "It's all on its way.",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    order: cancelledOrder,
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
  pmHidesParts: { order: order("fulfilled"), showOrderName: false, showIcon: false, showDate: false, showViewOnShopify: false },
  pmLook: {
    order: order("fulfilled"),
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
  pmCancelledLook: { order: cancelledOrder, cancelledIconColor: "#880000", accentColor: "#123456" },
  // The PM's colours as the theme's: the six names, the card's and the page's.
  themeColours: {
    order: order("fulfilled"),
    cardColor: "colors.primary",
    orderNameColor: "colors.onPrimary",
    titleColor: "colors.onAccent",
    statusBadgeColor: "colors.accent",
    dividerColor: "colors.onPrimary",
    captionColor: "colors.onPrimary",
    dateColor: "colors.onPrimary",
    iconColor: "colors.onAccent",
    linkBackgroundColor: "colors.background",
    linkTextColor: "colors.onBackground",
    linkIconColor: "colors.accent",
    accentColor: "colors.accent",
    retryTextColor: "colors.onAccent",
    errorTextColor: "colors.accent",
    pageBackgroundColor: "colors.primary",
    pageTitleColor: "colors.onPrimary",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    order: order("fulfilled"),
    cardColor: "#12",
    orderNameColor: "grey-ish",
    titleColor: "  ",
    statusBadgeColor: 7 as unknown as string,
    dividerColor: "colors.",
    captionColor: "#GGGGGG",
    dateColor: "",
    iconColor: "tick",
    cancelledIconColor: "red-ish",
    linkBackgroundColor: "tint",
    linkTextColor: "#1",
    linkIconColor: "brand",
    accentColor: "brand",
    retryTextColor: "white-ish",
    errorTextColor: "grey",
    pageBackgroundColor: "page",
    pageTitleColor: "heading",
  },
  // What a bad publish could send: words where numbers and switches belong, and words and negatives
  // in the spacing.
  badLiveLayerValues: {
    order: order("fulfilled"),
    cardRadius: "round" as unknown as number,
    showDate: "no" as unknown as boolean,
    fulfilledLabel: 7 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, OrderStatus01Props>;
