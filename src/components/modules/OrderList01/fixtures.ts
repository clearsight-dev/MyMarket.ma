import type { TSpacing } from "@tiledev/types";
import type { OrderList01Props, OrderListItem, OrderProgress } from "./index";

/** Past orders as the screen passes them, newest first, one in each status. */
export const orders = {
  fulfilled: { id: "gid://shopify/Order/5101", name: "#1004", date: "Sep 28, 2026", progress: "fulfilled", total: "$79.90" },
  partlySent: { id: "gid://shopify/Order/5100", name: "#1003", date: "Sep 12, 2026", progress: "partiallyFulfilled", total: "$142.00" },
  confirmed: { id: "gid://shopify/Order/5099", name: "#1002", date: "Aug 30, 2026", progress: "confirmed", total: "$58.00" },
  cancelled: { id: "gid://shopify/Order/5098", name: "#1001", date: "Jul 27, 2026", progress: "cancelled", total: "$24.50" },
} satisfies Record<string, OrderListItem>;

const fourOrders: OrderListItem[] = [orders.fulfilled, orders.partlySent, orders.confirmed, orders.cancelled];

/** Enough orders to fill more than a screen: the next page loads near the end. */
export const manyOrders: OrderListItem[] = Array.from({ length: 30 }, (_, index): OrderListItem => ({
  id: `gid://shopify/Order/${6000 - index}`,
  name: `#${2030 - index}`,
  date: "Sep 1, 2026",
  progress: "fulfilled",
  total: "$40.00",
}));

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  orders: { items: fourOrders },
  // The status words in a PM's own way of saying them.
  statusesRelabelled: {
    items: fourOrders,
    confirmedLabel: "Order placed",
    partiallyFulfilledLabel: "Partly shipped",
    fulfilledLabel: "Shipped",
    cancelledLabel: "Called off",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    items: fourOrders,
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
    items: [
      { id: "no-date", name: "#1010", date: "", progress: "confirmed", total: "$12.00" },
      { id: "no-total", name: "#1011", date: "Oct 1, 2026", progress: "fulfilled", total: "" },
      { id: "unknown-status", name: "#1012", date: "Oct 2, 2026", progress: "returned" as OrderProgress, total: "$9.00" },
    ],
  },
  many: { items: manyOrders },
  loading: { loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Fetching your orders" },
  // A refetch while rows are showing keeps them.
  reloadingWithRows: { items: fourOrders, loading: true },
  loadingMore: { items: fourOrders, loadingMore: true },
  loadingMoreRelabelled: { items: fourOrders, loadingMore: true, loadingMoreLabel: "Fetching older orders" },
  error: { error: true },
  errorRelabelled: { error: true, errorLabel: "Your orders didn't load", retryLabel: "Try Again" },
  // A failed refresh keeps the rows already shown.
  errorWithRows: { items: fourOrders, error: true },
  empty: { items: [] },
  hidden: { items: fourOrders, hidden: true },
  hiddenWhileLoading: { hidden: true, loading: true },
  hiddenWithError: { hidden: true, error: true },
  refreshing: { items: fourOrders, refreshing: true },
  withBottomInset: { items: fourOrders, bottomInset: 34 },
  pmLook: {
    items: fourOrders,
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
    items: fourOrders,
    dividerColor: "#555555",
    chevronColor: "#666666",
    spacing: { paddingTop: 10, paddingBottom: 10, paddingLeft: 24, paddingRight: 24 },
  },
  // What a bad publish could send: words where numbers and switches belong, and words and negatives
  // in the spacing.
  badLiveLayerValues: {
    items: fourOrders,
    bottomInset: "tall" as unknown as number,
    showDividers: "yes" as unknown as boolean,
    confirmedLabel: 42 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, OrderList01Props>;
