import type { TColor, TText, TTypography } from "@tiledev/types";
import { useTheme } from "@/core/providers";
import SignInPage from "./SignInPage";

export interface ShopifySignIn01Props {
  llPath?: string;
  /**
   * The Sign In page is showing the other way to sign in: nothing renders, and Android's back button is
   * left to the page. The page always places this tile, so the dashboard lists it.
   */
  hidden?: boolean;
  /** Shopify's sign-in page for this attempt (`SignInAttempt.url`). A new one starts the page clean. */
  url?: string | null;
  /** True for the redirect back to the app (`SignInAttempt.isCallback`). */
  isCallback?: (url: string) => boolean;
  /** The redirect's scheme (`shop.<shopId>.app`), so the web view hands that URL to us, not the OS. */
  callbackScheme?: string | null;
  /**
   * The page redirected back: the Sign In page finishes signing in and closes. Throw when the store
   * can't be reached, and this shows `networkErrorText`.
   */
  onCallback?: (url: string) => Promise<unknown>;
  /** Closes the page (it goes back). The close button and Android's back button call it. */
  onClose?: () => void;
  /** Top safe-area inset; the page passes it (the page runs up under the status bar). */
  topInset?: number;

  title?: TText;
  closeLabel?: TText;
  networkErrorText?: TText;
  /** Shown in the web preview, where the sign-in page can't return to the app. */
  unavailableText?: TText;
  /** For screen readers: the spinner while Shopify's page loads, and the one after it redirects back. */
  pageLoadingLabel?: TText;
  finishingSignInLabel?: TText;

  /** Default: the theme's background. */
  backgroundColor?: TColor;
  /** The heading. Default: the theme's onBackground. */
  titleColor?: TColor;
  /** The message when the store can't be reached. Default: red, #B3261E. */
  errorColor?: TColor;
  /** The spinners while Shopify's page loads and while signing in. Default: the theme's primary. */
  spinnerColor?: TColor;
  /** The web preview's message that sign-in opens on a phone. Default: grey, #707070. */
  previewMessageColor?: TColor;
  titleTypography?: TTypography;
}

/**
 * Shopify's sign-in page inside the app: the Sign In page's content when the app signs in this way
 * rather than in the system sheet. The page is presented as a card over the screen it opened from, so
 * this draws into the page, full height, not into a Modal. The SDK runs the sign-in; this only shows
 * Shopify's page and hands back the redirect. Incognito, so no cookie outlives the page and the next
 * sign-in never resumes the last shopper.
 *
 * Native gets `SignInPage.native.tsx` (react-native-webview). Web (the Tile preview) gets
 * `SignInPage.tsx`, which says it opens on a device. The tile works out the colours, each with its own
 * default, and the page draws them as they are.
 */
export default function ShopifySignIn01({
  hidden = false,
  backgroundColor,
  titleColor,
  errorColor,
  spinnerColor,
  previewMessageColor,
  ...props
}: ShopifySignIn01Props) {
  const { getThemeValue } = useTheme();
  if (hidden) return null;
  return (
    <SignInPage
      {...props}
      backgroundColor={getThemeValue(backgroundColor, "colors.background")}
      titleColor={getThemeValue(titleColor, "colors.onBackground")}
      errorColor={getThemeValue(errorColor, "#B3261E")}
      spinnerColor={getThemeValue(spinnerColor, "colors.primary")}
      previewMessageColor={getThemeValue(previewMessageColor, "#707070")}
    />
  );
}
