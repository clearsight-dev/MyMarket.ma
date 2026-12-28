import type { TColor, TEnum, TNumber, TSpacing, TText } from "@tiledev/types";
import { Linking, Platform, StyleSheet, View } from "react-native";
import { useTheme } from "@/core/providers";
import { PageMessage } from "./PageMessage";
import { DEFAULTS, HIDDEN_PARTS, hiddenPartsCss, httpsAddress, siteHostOf } from "./shared";
import { WebPageView } from "./WebPageView";

export interface WebPage01Props {
  llPath?: string;
  /** The page shows something else in its place: nothing renders, and Android's back button is left to the page. */
  hidden?: boolean;
  /**
   * The page to show: any https page of the store's website (an FAQ, a policy, Shopify's order status
   * page). One that isn't https never loads: the error message shows instead.
   */
  url: string | null;
  /**
   * The site's other web addresses (the store's own domains, as hosts: `shop.example.com`). A link to
   * the page's own host or one of these stays in the page; any other site goes to `onOpenOutside`.
   */
  sameSiteHosts?: string[];
  /**
   * Whether this tile's screen is the one on show (the screen's `useIsFocused()`). Android's back button
   * goes back inside the page only then, so a screen opened over it keeps its own back. Default: true.
   */
  screenOnShow?: boolean;
  /**
   * How many times the screen's back button asked to go back inside the page. Each new count goes back
   * a page; the screen asks only while `onCanGoBackChange` said it can.
   */
  backPressCount?: number;
  /**
   * A link the page doesn't open itself: another site, an email (`mailto:`), a phone number (`tel:`),
   * another app's link. The screen opens it on the phone.
   */
  onOpenOutside: (url: string) => void;
  /** The page's own title (`document.title`) each time a page loads; empty when the page couldn't load. */
  onPageTitle?: (title: string) => void;
  /** The page has loaded: each page opened, never one that couldn't load. */
  onLoaded?: () => void;
  /** Whether the page has an earlier page to go back to, each time that changes (for the screen's back button). */
  onCanGoBackChange?: (canGoBack: boolean) => void;

  /**
   * Another address to load in place of one the page is about to (an order's page in the app's language, after
   * Shopify's own redirects), or null to keep it. Each is asked for once, so a site that sends it back never loops.
   */
  rewriteUrl?: (url: string) => string | null;

  /** While a page loads: a thin bar across its top (`bar`, the default), or a cover with a spinner until the first page is drawn (`cover`). */
  loadingStyle?: TEnum<"bar" | "cover">;
  /**
   * Parts of the website to hide, as CSS selectors separated by commas or lines (`header, footer,
   * .announcement-bar`): the website's own header and footer, inside the app's. Default: this store's (`HIDDEN_PARTS`). Emptied: nothing hidden.
   */
  hiddenSelectors?: TText;
  /** When the page can't load, above Retry; also for a page that isn't https (without Retry). */
  errorText?: TText;
  /** When the phone has no connection, above Retry. */
  offlineText?: TText;
  retryLabel?: TText;
  /** Web preview only: in place of the page, above the button that opens it in a new tab. */
  previewMessage?: TText;
  /** Web preview only: the button that opens the page in a new tab. */
  openLabel?: TText;
  /** For screen readers: the loading bar or spinner. */
  loadingLabel?: TText;

  /** Behind the page, the cover, and the messages. Default: the theme's background. */
  backgroundColor?: TColor;
  /** The loading bar. Default: the theme's onBackground. */
  barColor?: TColor;
  /** The loading bar's thickness, 1–6. Default: 3. */
  barHeight?: TNumber;
  /** The cover's spinner. Default: the theme's primary. */
  spinnerColor?: TColor;
  /** The error, offline and web preview messages. Default: grey, #707070. */
  messageColor?: TColor;
  /** Retry, and the web preview's button. Default: the theme's primary. */
  buttonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /** Padding and margin. Default: none, so the page runs edge to edge. */
  spacing?: TSpacing;
}

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing, side by side. A side left empty stays 0, and so does one that isn't a number of 0
 * or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined): TSpacing {
  const merged: TSpacing = {};
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

/** A number the PM set within its range, else the default (a bad publish keeps the tile's look). */
function numberIn(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

/** The site's hosts, as `siteHostOf` writes them, from the screen's list (hosts or addresses). */
function hostsOf(sameSiteHosts: unknown): string[] {
  if (!Array.isArray(sameSiteHosts)) return [];
  const hosts: string[] = [];
  for (const entry of sameSiteHosts) {
    if (typeof entry !== "string" || !entry.trim()) continue;
    const host = siteHostOf(/^https?:\/\//i.test(entry.trim()) ? entry : `https://${entry.trim()}`);
    if (host && !hosts.includes(host)) hosts.push(host);
  }
  return hosts;
}

/**
 * A page of the store's website inside the app's own frame (an FAQ, a policy, an About page, Shopify's
 * order status page), not the phone's in-app browser: the page's scroller, under the screen's header.
 *
 * While a page loads, a thin bar creeps across its top, or a cover with a spinner hides it until it is
 * drawn (`loadingStyle`). The website's own header and footer can be hidden (`hiddenSelectors`): a
 * stylesheet the page gets before it draws, so they never show. Links to the same site stay in the page;
 * another site, an email or a phone number goes to the screen (`onOpenOutside`), which opens it on the
 * phone. Android's back button goes back inside the page first, and the tile tells the screen when the
 * page can go back (`onCanGoBackChange`) and its title (`onPageTitle`), so the screen's own back button
 * and title follow the page. A page that can't load says so, with Retry; offline, it says that. A page
 * that isn't https never loads.
 *
 * Native gets `WebPageView.native.tsx` (react-native-webview). Web (the Tile preview, a browser) has no
 * web view: a short note and a button that opens the page in a new tab, as CheckoutWebView01 does.
 */
export default function WebPage01({
  hidden = false,
  url,
  sameSiteHosts,
  screenOnShow = true,
  backPressCount = 0,
  onOpenOutside,
  onPageTitle,
  onLoaded,
  onCanGoBackChange,
  rewriteUrl,
  loadingStyle = "bar",
  hiddenSelectors = HIDDEN_PARTS,
  errorText,
  offlineText,
  retryLabel,
  previewMessage,
  openLabel,
  loadingLabel,
  backgroundColor,
  barColor,
  barHeight,
  spinnerColor,
  messageColor,
  buttonColor,
  buttonTextColor,
  spacing,
}: WebPage01Props) {
  const { getThemeValue } = useTheme();
  if (hidden) return null;

  const address = httpsAddress(url);
  const background = getThemeValue(backgroundColor, "colors.background");
  const frame = [styles.fill, { backgroundColor: background }, spacingStyle(spacing)];
  const buttonLook = {
    messageColor: getThemeValue(messageColor, "#707070"),
    buttonColor: getThemeValue(buttonColor, "colors.primary"),
    buttonTextColor: getThemeValue(buttonTextColor, "colors.onPrimary"),
  };

  // Not an https page: nothing loads, and trying again can't help, so no Retry.
  if (!address) {
    return (
      <View style={frame}>
        <PageMessage message={textOr(errorText, DEFAULTS.errorText)} isError {...buttonLook} />
      </View>
    );
  }

  if (Platform.OS === "web") {
    return (
      <View style={frame}>
        <PageMessage
          message={textOr(previewMessage, DEFAULTS.previewMessage)}
          buttonLabel={textOr(openLabel, DEFAULTS.openLabel)}
          // A browser can't hold a web view: the page opens in a new tab.
          onPressButton={() => void Linking.openURL(address).catch(() => undefined)}
          {...buttonLook}
        />
      </View>
    );
  }

  return (
    <View style={frame}>
      <WebPageView
        url={address}
        siteHosts={hostsOf(sameSiteHosts)}
        // A value that isn't one of the two keeps the bar.
        loadingStyle={loadingStyle === "cover" ? "cover" : "bar"}
        hiddenPartsCss={hiddenPartsCss(hiddenSelectors)}
        screenOnShow={screenOnShow !== false}
        backPressCount={typeof backPressCount === "number" ? backPressCount : 0}
        onOpenOutside={onOpenOutside}
        onPageTitle={onPageTitle}
        onLoaded={onLoaded}
        onCanGoBackChange={onCanGoBackChange}
        rewriteUrl={rewriteUrl}
        loadingLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)}
        errorText={textOr(errorText, DEFAULTS.errorText)}
        offlineText={textOr(offlineText, DEFAULTS.offlineText)}
        retryLabel={textOr(retryLabel, DEFAULTS.retryLabel)}
        backgroundColor={background}
        barColor={getThemeValue(barColor, "colors.onBackground")}
        barHeight={numberIn(barHeight, 1, 6, 3)}
        spinnerColor={getThemeValue(spinnerColor, "colors.primary")}
        {...buttonLook}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
