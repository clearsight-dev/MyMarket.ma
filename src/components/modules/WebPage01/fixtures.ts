import type { TSpacing } from "@tiledev/types";
import type { WebPage01Props } from "./index";

/** The store's FAQ, a page of its website. */
export const faqUrl = "https://shop.example.com/pages/faq";
/** Another page of the same site, reached from the FAQ. */
export const returnsUrl = "https://shop.example.com/pages/returns";
/** The store's shipping policy. */
export const shippingPolicyUrl = "https://shop.example.com/policies/shipping-policy";
/** Shopify's order status page for an order, on the store's domain. */
export const orderStatusUrl = "https://shop.example.com/68843864220/orders/4f1c2a9be0d7c3e1";
/** A page the store took down: Shopify answers 404. */
export const missingPageUrl = "https://shop.example.com/pages/summer-lookbook-2024";
/** The store's other web address, which the screen lists as the same site. */
export const storeOtherDomain = "shop-example.myshopify.com";
/** Another site, linked from the FAQ. */
export const otherSiteUrl = "https://www.instagram.com/shop.example";
/** The PM's selectors for the website's own header, footer and announcement bar. */
export const headerAndFooter = "header, footer, .announcement-bar";

/** What every page has from its screen: the store's other domain, and where other links go. */
// Nothing hidden, unless a state says so: the store's own default has its test.
const base = { hiddenSelectors: "", sameSiteHosts: [storeOtherDomain], onOpenOutside: (_url: string) => undefined };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // The default: the FAQ loading under a thin bar in the theme's onBackground.
  loadingBar: { ...base, url: faqUrl },
  // A cover with a spinner until the policy is drawn.
  spinnerCover: { ...base, url: shippingPolicyUrl, loadingStyle: "cover" },
  // The order status page; its tests report it loaded, with its title.
  loaded: { ...base, url: orderStatusUrl },
  // A page the store took down; its tests report Shopify's 404 (the error message and Retry).
  error: { ...base, url: missingPageUrl },
  // Not https: the error message, nothing loads.
  notHttps: { ...base, url: "http://shop.example.com/pages/faq" },
  noAddress: { ...base, url: null },
  // The website's own header, footer and announcement bar hidden.
  hiddenSelectors: { ...base, url: faqUrl, hiddenSelectors: headerAndFooter },
  // The cover and the hidden parts together.
  coverWithHiddenSelectors: { ...base, url: faqUrl, loadingStyle: "cover", hiddenSelectors: headerAndFooter },
  // The page shows something else in its place.
  hidden: { ...base, url: faqUrl, hidden: true },
  relabelled: {
    ...base,
    url: faqUrl,
    errorText: "This page didn't open.",
    offlineText: "No internet right now.",
    retryLabel: "Try Again",
    loadingLabel: "Opening the page",
    previewMessage: "Pages open inside the app on a phone.",
    openLabel: "Open in a New Tab",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    ...base,
    url: faqUrl,
    errorText: "",
    offlineText: "",
    retryLabel: "",
    loadingLabel: "",
    previewMessage: "",
    openLabel: "",
    hiddenSelectors: "",
  },
  pmLook: {
    ...base,
    url: faqUrl,
    backgroundColor: "#101010",
    barColor: "#202020",
    barHeight: 5,
    spinnerColor: "#303030",
    messageColor: "#404040",
    buttonColor: "#505050",
    buttonTextColor: "#606060",
    spacing: { marginTop: 8, paddingLeft: 12 },
  },
  // The PM's colours as the theme's: a page on the brand's colour, the button in accent.
  themeColours: {
    ...base,
    url: faqUrl,
    backgroundColor: "colors.primary",
    barColor: "colors.onPrimary",
    spinnerColor: "colors.accent",
    messageColor: "colors.onPrimary",
    buttonColor: "colors.accent",
    buttonTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    ...base,
    url: faqUrl,
    backgroundColor: "#12",
    barColor: "grey-ish",
    spinnerColor: "  ",
    messageColor: "",
    buttonColor: 7 as unknown as string,
    buttonTextColor: "colors.",
  },
  // What a bad publish could send: numbers where words belong, a choice that isn't one, words in the
  // thickness, and words and negatives in the spacing.
  badLiveLayerValues: {
    ...base,
    url: faqUrl,
    loadingStyle: "spinner" as unknown as "cover",
    hiddenSelectors: 42 as unknown as string,
    barHeight: "thick" as unknown as number,
    errorText: 404 as unknown as string,
    offlineText: false as unknown as string,
    retryLabel: 0 as unknown as string,
    loadingLabel: [] as unknown as string,
    previewMessage: 7 as unknown as string,
    openLabel: 1 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, WebPage01Props>;
