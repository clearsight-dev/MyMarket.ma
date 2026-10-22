import { Ionicons } from "@expo/vector-icons";
import type { OrderProgress, OrderSummary } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { DEFAULTS } from "./shared";
import { ShopifyOrderPage } from "./ShopifyOrderPage";

export interface OrderStatus01Props {
  llPath?: string;
  /** The order is being read for the first time: a spinner in the card instead of its contents. */
  loading?: boolean;
  /** The order couldn't be read: the card says so and offers Retry, instead of its contents. */
  error?: boolean;
  onRetry?: () => void;
  /**
   * The order, from sdk-shopify's `useOrder().order` (an `OrderDetails`; any `OrderSummary` will do):
   * - `name`, "#1043": the card's heading. Empty: no heading.
   * - `processedAt`: the day it was placed, shown "Jul 23, 2026" in the phone's time zone. Empty or
   *   unreadable: left out.
   * - `progress`: where it stands. One the tile doesn't know reads as confirmed, as in production.
   * - `cancelledAt`: the day it was cancelled, `{date}` in the cancelled caption. Without it, that caption
   *   is left out.
   * - `statusPageUrl`: Shopify's page for the order (tracking, returns and the rest). "View on Shopify"
   *   shows only with it.
   *
   * None yet (null): confirmed, with no name, date or link.
   */
  order?: Pick<OrderSummary, "name" | "processedAt" | "progress" | "cancelledAt" | "statusPageUrl"> | null;

  /** The card's heading. `{name}` becomes the order's name. */
  orderNameLabel?: TText;
  /** Under the heading. `{date}` becomes the day it was placed. */
  placedLabel?: TText;
  confirmedLabel?: TText;
  partiallyFulfilledLabel?: TText;
  fulfilledLabel?: TText;
  cancelledLabel?: TText;
  confirmedCaption?: TText;
  partiallyFulfilledCaption?: TText;
  fulfilledCaption?: TText;
  /** `{date}` becomes the day it was cancelled. */
  cancelledCaption?: TText;
  viewOnShopifyLabel?: TText;
  /** For screen readers: the spinner while the order is read. */
  loadingLabel?: TText;
  errorText?: TText;
  retryLabel?: TText;
  /** The heading of Shopify's page inside the app. */
  pageTitle?: TText;
  /** For screen readers: the page's close button. */
  closeLabel?: TText;
  /** For screen readers: the spinner while Shopify's page loads. */
  pageLoadingLabel?: TText;
  /** When Shopify's page can't load, above its Retry. */
  pageErrorText?: TText;

  showOrderName?: TBoolean;
  showIcon?: TBoolean;
  showDate?: TBoolean;
  showViewOnShopify?: TBoolean;
  /** Default: white, #FFFFFF. */
  cardColor?: TColor;
  /** The card's corner radius, 0–24. */
  cardRadius?: TNumber;
  /** Padding and margin of the card. Default: 16 inside, 16 at the sides and 12 under it. */
  spacing?: TSpacing;
  /** Default: the theme's onBackground. */
  orderNameColor?: TColor;
  orderNameTypography?: TTypography;
  /** The status's words, in the badge. Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Behind the status's words. Default: light grey, #E2E2E2. */
  statusBadgeColor?: TColor;
  /** The line between the heading and what the status means. Default: a lighter grey, #ECECEC. */
  dividerColor?: TColor;
  /** Default: the theme's onBackground. */
  captionColor?: TColor;
  /** Default: grey, #707070. */
  dateColor?: TColor;
  /** The tick. Default: the theme's onBackground. */
  iconColor?: TColor;
  /** The cross on a cancelled order. Default: red, #B3261E. */
  cancelledIconColor?: TColor;
  /** Default: light grey, #E2E2E2. */
  linkBackgroundColor?: TColor;
  /** Default: the theme's onBackground. */
  linkTextColor?: TColor;
  /** Default: the theme's primary. */
  linkIconColor?: TColor;
  /** The spinners and the Retry buttons. Default: the theme's primary. */
  accentColor?: TColor;
  /** The Retry buttons' words, on their fill: the card's and Shopify's page's. Default: the theme's onPrimary. */
  retryTextColor?: TColor;
  /** The message when the order, or Shopify's page, can't load. Default: grey, #707070. */
  errorTextColor?: TColor;
  /** Behind Shopify's page and its header. Default: the theme's background. */
  pageBackgroundColor?: TColor;
  /** The heading of Shopify's page. Default: the theme's onBackground. */
  pageTitleColor?: TColor;
  pageTitleTypography?: TTypography;
}

const SPACING: TSpacing = {
  paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16,
  marginRight: 16, marginBottom: 12, marginLeft: 16,
};

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

/** Production's short date, "Jul 23, 2026", in the phone's time zone. */
const SHORT_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

/** A time from the order (ISO 8601) as its day, "Jul 23, 2026"; empty for one that can't be read. */
function shortDate(time: unknown): string {
  if (typeof time !== "string" || !time) return "";
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? "" : SHORT_DATE.format(date);
}

/**
 * The order page's summary heading (redesigned 2026-10-05, Head of Engineering): the order's name and
 * the day it was placed, its status in a badge with a tick (a cross in the destructive colour once
 * cancelled), then, under a line, what the status means. "View on Shopify" opens Shopify's page for
 * the order, for tracking, returns and the rest, inside the app (a new tab on web). The card also
 * holds the order page's first load and its error with Retry, so the screen draws no spinner or error
 * of its own. The screen passes sdk-shopify's order as it is; the tile writes its dates (2026-10-13,
 * "Way 1").
 */
export default function OrderStatus01({
  loading = false,
  error = false,
  onRetry,
  order,
  orderNameLabel,
  placedLabel,
  confirmedLabel,
  partiallyFulfilledLabel,
  fulfilledLabel,
  cancelledLabel,
  confirmedCaption,
  partiallyFulfilledCaption,
  fulfilledCaption,
  cancelledCaption,
  viewOnShopifyLabel,
  loadingLabel,
  errorText,
  retryLabel,
  pageTitle,
  closeLabel,
  pageLoadingLabel,
  pageErrorText,
  showOrderName = true,
  showIcon = true,
  showDate = true,
  showViewOnShopify = true,
  cardColor,
  cardRadius,
  spacing,
  orderNameColor,
  orderNameTypography,
  titleColor,
  titleTypography,
  statusBadgeColor,
  dividerColor,
  captionColor,
  dateColor,
  iconColor,
  cancelledIconColor,
  linkBackgroundColor,
  linkTextColor,
  linkIconColor,
  accentColor,
  retryTextColor,
  errorTextColor,
  pageBackgroundColor,
  pageTitleColor,
  pageTitleTypography,
}: OrderStatus01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const [pageOpen, setPageOpen] = useState(false);
  // The order's facts as the card shows them. A value that isn't the right shape is left out.
  const placedOrder = order && typeof order === "object" ? order : null;
  const progress: OrderProgress = placedOrder?.progress ?? "confirmed";
  const date = shortDate(placedOrder?.processedAt);
  const cancelledDate = shortDate(placedOrder?.cancelledAt);
  const statusPageUrl: unknown = placedOrder?.statusPageUrl;
  const orderName: unknown = placedOrder?.name;
  const errorWords = textOr(errorText, DEFAULTS.errorText);
  const errorShown = error && !loading;
  const pageUrl = typeof statusPageUrl === "string" && statusPageUrl ? statusPageUrl : null;
  // While the order loads or failed, the card shows that instead, link and all.
  const linkShown = !loading && !error && showViewOnShopify !== false && !!pageUrl;

  // The page goes once there's no link to it, so it never opens again on its own when one comes back.
  useEffect(() => {
    if (!linkShown) setPageOpen(false);
  }, [linkShown]);

  // Android reads the error out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (errorShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorWords);
  }, [errorShown, errorWords]);

  const card = [
    spacingStyle(spacing, SPACING),
    { backgroundColor: getThemeValue(cardColor, "#FFFFFF"), borderRadius: clamp(cardRadius, 0, 24, 16) },
  ];
  // Drawn on the card and on Shopify's page alike.
  const accent = getThemeValue(accentColor, "colors.primary");
  const retryText = getThemeValue(retryTextColor, "colors.onPrimary");
  const errorTextInk = getThemeValue(errorTextColor, "#707070");

  if (loading) {
    return (
      <View style={card}>
        <ActivityIndicator
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)}
          color={accent}
          style={styles.loading}
        />
      </View>
    );
  }

  if (errorShown) {
    const retryWords = textOr(retryLabel, DEFAULTS.retryLabel);
    return (
      <View style={[card, styles.errorState]}>
        {/* An alert to screen readers; Android also announces it as it appears (the live region). */}
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.centreText, { color: errorTextInk }, text("body", { size: 14 })]}
        >
          {errorWords}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={retryWords}
          onPress={onRetry}
          style={({ pressed }) => [styles.retry, { backgroundColor: accent }, pressed && styles.pressedButton]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: retryText }, text("body", { size: 14, weight: "600" })]}>
            {retryWords}
          </Text>
        </Pressable>
      </View>
    );
  }

  const cancelled = progress === "cancelled";
  const known = progress === "partiallyFulfilled" || progress === "fulfilled" || cancelled;
  const shown = known ? progress : "confirmed";
  const title = {
    confirmed: textOr(confirmedLabel, DEFAULTS.confirmedLabel),
    partiallyFulfilled: textOr(partiallyFulfilledLabel, DEFAULTS.partiallyFulfilledLabel),
    fulfilled: textOr(fulfilledLabel, DEFAULTS.fulfilledLabel),
    cancelled: textOr(cancelledLabel, DEFAULTS.cancelledLabel),
  }[shown];
  const cancelledWords = textOr(cancelledCaption, DEFAULTS.cancelledCaption);
  const caption = {
    confirmed: textOr(confirmedCaption, DEFAULTS.confirmedCaption),
    partiallyFulfilled: textOr(partiallyFulfilledCaption, DEFAULTS.partiallyFulfilledCaption),
    fulfilled: textOr(fulfilledCaption, DEFAULTS.fulfilledCaption),
    // Without the day it was cancelled, a caption that names it would read "cancelled on ." and is
    // left out.
    cancelled: cancelledWords.includes("{date}") && !cancelledDate ? "" : cancelledWords.split("{date}").join(cancelledDate),
  }[shown];
  const dateShown = showDate !== false && !!date;
  const placed = dateShown ? textOr(placedLabel, DEFAULTS.placedLabel).split("{date}").join(date) : "";
  const name = typeof orderName === "string" ? orderName.trim() : "";
  const heading = showOrderName !== false && name ? textOr(orderNameLabel, DEFAULTS.orderNameLabel).split("{name}").join(name) : "";

  const openPage = () => {
    if (!pageUrl) return;
    // A browser can't hold a web view: Shopify's page opens in a new tab.
    if (Platform.OS === "web") void Linking.openURL(pageUrl).catch(() => undefined);
    else setPageOpen(true);
  };

  return (
    <View style={card}>
      {/* Read as one heading: "Order #1043, Placed Jul 23, 2026, Fulfilled"; then what the status means.
          A heading only with the order's name: never an empty one. */}
      <View
        accessible
        accessibilityRole={heading ? "header" : undefined}
        accessibilityLabel={[heading, placed, title].filter(Boolean).join(", ")}
        style={styles.summary}
      >
        {heading || placed ? (
          <View style={styles.words}>
            {heading ? (
              <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(orderNameColor, "colors.onBackground") }, text("subheading", { size: 20, weight: "700" }, orderNameTypography)]}>
                {heading}
              </Text>
            ) : null}
            {placed ? (
              <Text allowFontScaling={fontScaling} style={[styles.date, { color: getThemeValue(dateColor, "#707070") }, text("body", { size: 13 })]}>
                {placed}
              </Text>
            ) : null}
          </View>
        ) : null}
        <View style={[styles.badge, { backgroundColor: getThemeValue(statusBadgeColor, "#E2E2E2") }]}>
          {showIcon !== false ? (
            <Ionicons
              name={cancelled ? "close-circle-outline" : "checkmark"}
              size={16}
              color={cancelled ? getThemeValue(cancelledIconColor, "#B3261E") : getThemeValue(iconColor, "colors.onBackground")}
            />
          ) : null}
          <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(titleColor, "colors.onBackground") }, text("body", { size: 12.25, weight: "700" }, titleTypography)]}>
            {title}
          </Text>
        </View>
      </View>
      {caption ? (
        <Text
          allowFontScaling={fontScaling}
          style={[styles.caption, { color: getThemeValue(captionColor, "colors.onBackground"), borderTopColor: getThemeValue(dividerColor, "#ECECEC") }, text("body", { size: 14, lineHeight: 20 })]}
        >
          {caption}
        </Text>
      ) : null}

      {linkShown ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={textOr(viewOnShopifyLabel, DEFAULTS.viewOnShopifyLabel)}
          onPress={openPage}
          style={({ pressed }) => [styles.link, { backgroundColor: getThemeValue(linkBackgroundColor, "#E2E2E2") }, pressed && styles.pressed]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(linkTextColor, "colors.onBackground") }, text("body", { size: 14 })]}>
            {textOr(viewOnShopifyLabel, DEFAULTS.viewOnShopifyLabel)}
          </Text>
          <Ionicons name="open-outline" size={18} color={getThemeValue(linkIconColor, "colors.primary")} />
        </Pressable>
      ) : null}

      {pageOpen && linkShown && pageUrl ? (
        <ShopifyOrderPage
          url={pageUrl}
          onClose={() => setPageOpen(false)}
          title={textOr(pageTitle, DEFAULTS.pageTitle)}
          closeLabel={textOr(closeLabel, DEFAULTS.closeLabel)}
          loadingLabel={textOr(pageLoadingLabel, DEFAULTS.pageLoadingLabel)}
          errorText={textOr(pageErrorText, DEFAULTS.pageErrorText)}
          retryLabel={textOr(retryLabel, DEFAULTS.retryLabel)}
          backgroundColor={getThemeValue(pageBackgroundColor, "colors.background")}
          titleColor={getThemeValue(pageTitleColor, "colors.onBackground")}
          errorTextColor={errorTextInk}
          accentColor={accent}
          retryTextColor={retryText}
          titleTypography={pageTitleTypography}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  words: { flex: 1 },
  date: { marginTop: 2 },
  // The status in a pill beside the name: read at a glance, and never as the page's heading.
  badge: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  // A line between who the order is and what its status means: a border on the words, never a View.
  caption: { marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  link: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  loading: { paddingVertical: 24 },
  errorState: { alignItems: "center", gap: 12 },
  centreText: { textAlign: "center" },
  retry: { borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  pressed: { opacity: 0.7 },
  pressedButton: { opacity: 0.8 },
});
