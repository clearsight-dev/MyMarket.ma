import type { ShopifySignIn01Props } from "./index";

/** The colour fields: the tile works them out (index.tsx) before it hands them to its page. */
type ColourField = "backgroundColor" | "titleColor" | "errorColor" | "spinnerColor" | "previewMessageColor";

/** What the tile hands its sign-in page: its props, with each colour worked out, its default applied, to draw as it is. */
export type SignInPageProps = Omit<ShopifySignIn01Props, "hidden" | ColourField> & Record<ColourField, string>;

export const DEFAULTS = {
  title: "Sign In",
  closeLabel: "Close",
  networkErrorText: "Couldn't reach the store. Close this and try again.",
  unavailableText: "Signing in with your Shopify account opens on a phone. The preview can't receive its return to the app.",
  pageLoadingLabel: "Loading sign-in",
  finishingSignInLabel: "Signing you in",
};
