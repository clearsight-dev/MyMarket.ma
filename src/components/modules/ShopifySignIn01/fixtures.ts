import type { ShopifySignIn01Props } from "./index";

/** The app's own scheme, which Shopify redirects back to once the shopper has signed in. */
const CALLBACK_SCHEME = "shop.68476944606.app";

/** One sign-in attempt, as the SDK hands it to the Sign In page. */
const attempt = {
  url: "https://shopify.com/authentication/68476944606/oauth/authorize?client_id=shp_example&response_type=code&state=hU7x",
  isCallback: (url: string) => url.startsWith(`${CALLBACK_SCHEME}://callback`),
  callbackScheme: CALLBACK_SCHEME,
  topInset: 47,
};

/** Shopify's redirect back to the app, carrying the code the SDK trades for a session. */
export const callbackUrl = `${CALLBACK_SCHEME}://callback?code=c0de&state=hU7x`;

/** A page inside Shopify's sign-in: the code it emails the shopper. */
export const shopifyPageUrl = "https://shopify.com/authentication/68476944606/login/verify?email=shopper%40example.com";

/** The sign-in page of a second attempt, after the first couldn't finish. */
export const nextAttemptUrl = "https://shopify.com/authentication/68476944606/oauth/authorize?client_id=shp_example&response_type=code&state=k9Qm";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // The Sign In page is showing email and password instead.
  hidden: { ...attempt, hidden: true },
  open: { ...attempt },
  withoutCallbackScheme: { ...attempt, callbackScheme: null },
  withoutPageAddress: { ...attempt, url: null },
  relabelled: {
    ...attempt,
    title: "Sign In to Example Store",
    closeLabel: "Cancel",
    networkErrorText: "No connection. Close this and try again.",
    pageLoadingLabel: "Opening Shopify",
    finishingSignInLabel: "Finishing your sign-in",
  },
  // The words and spinners on the page in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { titleColor: "#101010", errorColor: "#202020", spinnerColor: "#303030", previewMessageColor: "#404040" },
  // The PM's colours as the theme's: the six names.
  themeColours: {
    ...attempt,
    backgroundColor: "colors.primary",
    titleColor: "colors.onPrimary",
    errorColor: "colors.accent",
    spinnerColor: "colors.onPrimary",
    previewMessageColor: "colors.onPrimary",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    ...attempt,
    backgroundColor: "#12",
    titleColor: "grey-ish",
    errorColor: "  ",
    spinnerColor: 7 as unknown as string,
    previewMessageColor: "colors.",
  },
  // The PM cleared every screen-reader label.
  emptiedScreenReaderLabels: { ...attempt, closeLabel: "", pageLoadingLabel: "", finishingSignInLabel: "" },
} satisfies Record<string, ShopifySignIn01Props>;
