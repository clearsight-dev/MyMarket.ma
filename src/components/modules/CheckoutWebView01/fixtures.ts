import type { TSpacing } from "@tiledev/types";
import type { CheckoutWebView01Props } from "./index";

/** Shopify's checkout for a cart, as the cart's `checkoutUrl` carries it. */
export const checkoutUrl = "https://shop.example.com/checkouts/cn/Z2NwLXVzLWVhc3QxOjAxSjk3/information";
/** Another checkout: the next cart's, after an order. */
export const nextCheckoutUrl = "https://shop.example.com/checkouts/cn/Z2NwLXVzLWVhc3QxOjAxSkFV/information";

/** What every checkout needs: the page passes what to do once the order is placed. */
const base = { onOrderPlaced: (_url: string) => undefined };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  open: { ...base, url: checkoutUrl },
  // The page is showing something else in its place.
  hidden: { ...base, url: checkoutUrl, hidden: true },
  // Nothing to check out: no cart, or a cart with nothing in it.
  emptyCart: { ...base, url: null },
  blankAddress: { ...base, url: "  " },
  relabelled: {
    ...base,
    url: checkoutUrl,
    emptyText: "Nothing to check out yet.",
    loadingLabel: "Opening checkout",
    errorText: "No connection right now.",
    retryLabel: "Try Again",
    previewMessage: "Checkout runs in the app. Open it here to look at it.",
    openLabel: "Open in a New Tab",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    ...base,
    url: checkoutUrl,
    emptyText: "",
    loadingLabel: "",
    errorText: "",
    retryLabel: "",
    previewMessage: "",
    openLabel: "",
  },
  pmLook: {
    ...base,
    url: checkoutUrl,
    backgroundColor: "#101010",
    spinnerColor: "#202020",
    messageColor: "#303030",
    buttonColor: "#404040",
    buttonTextColor: "#505050",
    spacing: { marginTop: 8, paddingLeft: 12 },
  },
  // The PM's colours as the theme's: the six names.
  themeColours: {
    ...base,
    url: checkoutUrl,
    backgroundColor: "colors.onBackground",
    spinnerColor: "colors.accent",
    messageColor: "colors.background",
    buttonColor: "colors.accent",
    buttonTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    ...base,
    url: checkoutUrl,
    backgroundColor: "#12",
    spinnerColor: "grey-ish",
    messageColor: "  ",
    buttonColor: 7 as unknown as string,
    buttonTextColor: "colors.",
  },
  // What a bad publish could send: numbers where words belong, and words and negatives in the spacing.
  badLiveLayerValues: {
    ...base,
    url: checkoutUrl,
    emptyText: 7 as unknown as string,
    errorText: 404 as unknown as string,
    retryLabel: false as unknown as string,
    loadingLabel: 0 as unknown as string,
    openLabel: 1 as unknown as string,
    previewMessage: [] as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, CheckoutWebView01Props>;
