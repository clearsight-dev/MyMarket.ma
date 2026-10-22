import type { Money, OrderProgress, OrderSummary } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { OrderList01Props } from "./index";

/** sdk-shopify's money, as `useOrders` hands it over. */
export const usd = (amount: string): Money => ({ amount, currencyCode: "USD" });

/**
 * A time on a day in the phone's time zone (`month` 1–12), written as Shopify sends it (ISO 8601, UTC):
 * the tile shows it as that day wherever the test runs.
 */
export const onDay = (year: number, month: number, day: number) => new Date(year, month - 1, day, 15, 4).toISOString();

/** One past order as sdk-shopify's `useOrders().orders` lists it. */
export function order(id: string, name: string, processedAt: string, progress: OrderProgress, total: Money): OrderSummary {
  return {
    id,
    name,
    processedAt,
    progress,
    cancelledAt: progress === "cancelled" ? processedAt : null,
    totalPrice: total,
    itemCount: 1,
    statusPageUrl: null,
  };
}

/** Past orders as the screen passes them, newest first, one in each status. */
export const orders = {
  fulfilled: order("gid://shopify/Order/5101", "#1004", onDay(2026, 9, 28), "fulfilled", usd("79.90")),
  partlySent: order("gid://shopify/Order/5100", "#1003", onDay(2026, 9, 12), "partiallyFulfilled", usd("142.00")),
  confirmed: order("gid://shopify/Order/5099", "#1002", onDay(2026, 8, 30), "confirmed", usd("58.00")),
  cancelled: order("gid://shopify/Order/5098", "#1001", onDay(2026, 7, 27), "cancelled", usd("24.50")),
} satisfies Record<string, OrderSummary>;

const fourOrders: OrderSummary[] = [orders.fulfilled, orders.partlySent, orders.confirmed, orders.cancelled];

/** Enough orders to fill more than a screen: the next page loads near the end. */
export const manyOrders: OrderSummary[] = Array.from({ length: 30 }, (_, index) =>
  order(`gid://shopify/Order/${6000 - index}`, `#${2030 - index}`, onDay(2026, 9, 1), "fulfilled", usd("40.00")),
);

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  orders: { orders: fourOrders },
  // The status words in a PM's own way of saying them.
  statusesRelabelled: {
    orders: fourOrders,
    confirmedLabel: "Order placed",
    partiallyFulfilledLabel: "Partly shipped",
    fulfilledLabel: "Shipped",
    cancelledLabel: "Called off",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    orders: fourOrders,
    confirmedLabel: "",
    partiallyFulfilledLabel: "",
    fulfilledLabel: "",
    cancelledLabel: "",
    errorLabel: "",
    retryLabel: "",
    loadingLabel: "",
    loadingMoreLabel: "",
  },
  // An order not processed yet has no date; one without a total leaves it out; a status the tile
  // doesn't know draws no status line.
  partlyEmpty: {
    orders: [
      order("no-date", "#1010", "", "confirmed", usd("12.00")),
      // A total Shopify didn't send (a missing field).
      order("no-total", "#1011", onDay(2026, 10, 1), "fulfilled", null as unknown as Money),
      order("unknown-status", "#1012", onDay(2026, 10, 2), "returned" as OrderProgress, usd("9.00")),
    ],
  },
  // A date that can't be read, money that isn't money, and an entry that isn't an order: left out, never
  // "Invalid Date" or junk, and the entry skipped.
  unreadable: {
    orders: [
      order("bad-date", "#1013", "sometime soon", "fulfilled", usd("9.00")),
      order("bad-total", "#1014", onDay(2026, 10, 3), "fulfilled", { amount: "free", currencyCode: "USD" }),
      null as unknown as OrderSummary,
    ],
  },
  // Money written the shop's way, grouped as it groups it.
  bigTotal: { orders: [order("big", "#1015", onDay(2026, 10, 4), "fulfilled", usd("1500"))] },
  many: { orders: manyOrders },
  loading: { loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Fetching your orders" },
  // A refetch while rows are showing keeps them.
  reloadingWithRows: { orders: fourOrders, loading: true },
  loadingMore: { orders: fourOrders, loadingMore: true },
  loadingMoreRelabelled: { orders: fourOrders, loadingMore: true, loadingMoreLabel: "Fetching older orders" },
  error: { error: true },
  errorRelabelled: { error: true, errorLabel: "Your orders didn't load", retryLabel: "Try Again" },
  // The words on each fill in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { retryTextColor: "#101010" },
  // A failed refresh keeps the rows already shown.
  errorWithRows: { orders: fourOrders, error: true },
  empty: { orders: [] },
  hidden: { orders: fourOrders, hidden: true },
  hiddenWhileLoading: { hidden: true, loading: true },
  hiddenWithError: { hidden: true, error: true },
  refreshing: { orders: fourOrders, refreshing: true },
  withBottomInset: { orders: fourOrders, bottomInset: 34 },
  pmLook: {
    orders: fourOrders,
    showDividers: false,
    showChevron: false,
    nameColor: "#111111",
    detailsColor: "#222222",
    totalColor: "#333333",
    accentColor: "#444444",
    nameTypography: { fontSize: 16 },
    totalTypography: { fontSize: 18 },
  },
  pmDividerAndSpacing: {
    orders: fourOrders,
    dividerColor: "#555555",
    chevronColor: "#666666",
    spacing: { paddingTop: 10, paddingBottom: 10, paddingLeft: 24, paddingRight: 24 },
  },
  // A card per order: the status in a pill, the PM's words before the number and the total.
  cards: { orders: fourOrders, rowStyle: "cards", orderLabel: "Order ID:", totalLabel: "Total:" },
  cardsInPmLook: {
    orders: [orders.fulfilled],
    rowStyle: "cards",
    cardColor: "#FAFAFA",
    cardBorderColor: "#CDCDCD",
    cardRadius: 6,
    statusPillColor: "#F3F3F3",
    statusPillTextColor: "#111111",
    detailsColor: "#7B2D26",
    spacing: { marginTop: 15, marginBottom: 15, marginLeft: 15, marginRight: 15, paddingTop: 6, paddingBottom: 6, paddingLeft: 6, paddingRight: 6 },
  },
  // The PM's colours as the theme's: the six names, on rows and on cards.
  themeColours: {
    orders: fourOrders,
    nameColor: "colors.primary",
    detailsColor: "colors.accent",
    totalColor: "colors.primary",
    chevronColor: "colors.accent",
    dividerColor: "colors.onBackground",
    accentColor: "colors.accent",
  },
  cardsInThemeColours: {
    orders: [orders.fulfilled],
    rowStyle: "cards",
    cardColor: "colors.background",
    cardBorderColor: "colors.primary",
    statusPillColor: "colors.accent",
    statusPillTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    orders: fourOrders,
    nameColor: "#12",
    detailsColor: "grey-ish",
    totalColor: "  ",
    chevronColor: 7 as unknown as string,
    dividerColor: "colors.",
    accentColor: "#GGGGGG",
    retryTextColor: "",
  },
  cardsInBadColours: {
    orders: [orders.fulfilled],
    rowStyle: "cards",
    cardColor: "#12",
    cardBorderColor: "line",
    statusPillColor: "  ",
    statusPillTextColor: 7 as unknown as string,
  },
  // A status the tile doesn't know: no pill, the chevron alone at the top. Without the chevron too: no top line.
  cardsUnknownStatus: { orders: [order("unknown-status", "#1012", onDay(2026, 10, 2), "returned" as OrderProgress, usd("9.00"))], rowStyle: "cards" },
  cardsUnknownStatusWithoutChevron: {
    orders: [order("unknown-status", "#1012", onDay(2026, 10, 2), "returned" as OrderProgress, usd("9.00"))],
    rowStyle: "cards",
    showChevron: false,
  },
  // The words before the number and the total, in the rows.
  rowsWithWords: { orders: fourOrders, orderLabel: "Order", totalLabel: "Total:" },
  // What a bad publish could send to the cards: an unknown style, words that aren't words, and a word and
  // a number out of 0–24 for the corners.
  badCardLook: { orders: fourOrders, rowStyle: "tiles" as unknown as "cards", orderLabel: 7 as unknown as string, totalLabel: "   " },
  badCardRadius: { orders: [orders.fulfilled], rowStyle: "cards", cardRadius: "round" as unknown as number },
  badCardRadiusTooLarge: { orders: [orders.fulfilled], rowStyle: "cards", cardRadius: 99 },
  // What a bad publish could send: words where numbers and switches belong, and words and negatives
  // in the spacing.
  badLiveLayerValues: {
    orders: fourOrders,
    bottomInset: "tall" as unknown as number,
    showDividers: "yes" as unknown as boolean,
    confirmedLabel: 42 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, OrderList01Props>;
