import { formatMoney, type Money } from "@tiledev/sdk-shopify";
import type { TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect } from "react";
import { AccessibilityInfo, ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface StoreCreditBalance01Props {
  llPath?: string;
  /** The screen is asking the shopper to sign in instead. Nothing renders. */
  hidden?: boolean;
  /**
   * The balance, from sdk-shopify's `useStoreCredit().balance` (none while the screen has no balance to
   * show), formatted here: "$12.50". Zero is a balance too: "$0.00".
   */
  balance?: Money | null;
  /** The first load: a spinner in place of the amount. A refresh behind a balance on screen keeps the balance. */
  loading?: boolean;
  /** The balance couldn't be loaded: the card says so, under the balance when there is one. */
  error?: boolean;

  /** Above the amount. Cleared, it falls back to the default. */
  label?: TText;
  /** Shown when the balance couldn't be loaded. Cleared, it falls back to the default. */
  errorText?: TText;
  /** For screen readers: the spinner while the balance loads. Cleared, it falls back to the default. */
  loadingLabel?: TText;

  /** The card's fill. Default: soft grey, #F1F1F1. */
  backgroundColor?: TColor;
  /** The card's outline. Default: light grey, #E2E2E2. */
  borderColor?: TColor;
  /** Default: grey, #707070. */
  labelColor?: TColor;
  /** Default: the theme's onBackground. */
  balanceColor?: TColor;
  /** The spinner in place of the amount while the balance loads. Default: the theme's primary. */
  spinnerColor?: TColor;
  /** The message when the balance couldn't be loaded. Default: grey, #707070. */
  errorColor?: TColor;
  labelTypography?: TTypography;
  balanceTypography?: TTypography;
  /** The card's corner radius, 0–24. */
  borderRadius?: TNumber;
  /** Padding and margin. Default: 16 around the card, 20 inside it. */
  spacing?: TSpacing;
}

/** Production's words (StoreCreditBalance01 and the Store Credit screen). */
const DEFAULTS = {
  label: "Available store credit",
  errorText: "Couldn't load your store credit",
  loadingLabel: "Loading your store credit",
};

const SPACING: TSpacing = {
  paddingTop: 20, paddingRight: 20, paddingBottom: 20, paddingLeft: 20,
  marginTop: 16, marginRight: 16, marginBottom: 16, marginLeft: 16,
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

/** The PM's words, or the default when they're cleared (or aren't words at all). */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

/** Money as the shop writes it ("$12.50"); empty for none, or for a value that isn't money. */
function moneyWords(money: Money | null | undefined): string {
  if (!money || typeof money !== "object" || typeof money.amount !== "string" || money.amount.trim() === "") return "";
  return Number.isFinite(Number(money.amount)) ? formatMoney(money) : "";
}

/** The amount's line height at its designed size: the spinner keeps the same height, so the card doesn't jump. */
const AMOUNT_LINE = 42;

/**
 * The shopper's store-credit balance: a centred card with the label over the amount, as production's
 * StoreCreditBalance01. The screen passes sdk-shopify's balance as it is, and decides when it is loading
 * or failed; the tile formats it (2026-10-13, "Way 1").
 */
export default function StoreCreditBalance01({
  hidden = false,
  balance,
  loading = false,
  error = false,
  label,
  errorText,
  loadingLabel,
  backgroundColor,
  borderColor,
  labelColor,
  balanceColor,
  spinnerColor,
  errorColor,
  labelTypography,
  balanceTypography,
  borderRadius,
  spacing,
}: StoreCreditBalance01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const message = textOr(errorText, DEFAULTS.errorText);
  const showError = !hidden && error;
  const amount = moneyWords(balance);

  // Android reads the message out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (showError && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(message);
  }, [showError, message]);

  // After every hook, so hiding never changes the hook order. With no balance, no load and no error
  // there is nothing to say.
  if (hidden || (!amount && !loading && !error)) return null;

  return (
    <View
      style={[
        styles.card,
        spacingStyle(spacing, SPACING),
        {
          backgroundColor: getThemeValue(backgroundColor, "#F1F1F1"),
          borderColor: getThemeValue(borderColor, "#E2E2E2"),
          borderRadius: clamp(borderRadius, 0, 24, 16),
        },
      ]}
    >
      <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(labelColor, "#707070") }, text("body", { size: 12.25 }, labelTypography)]}>
        {textOr(label, DEFAULTS.label)}
      </Text>
      {loading ? (
        <ActivityIndicator
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)}
          color={getThemeValue(spinnerColor, "colors.primary")}
          style={styles.spinner}
        />
      ) : amount ? (
        <Text
          allowFontScaling={fontScaling}
          style={[{ color: getThemeValue(balanceColor, "colors.onBackground") }, text("body", { size: 35, weight: "700", lineHeight: AMOUNT_LINE }, balanceTypography)]}
        >
          {amount}
        </Text>
      ) : null}
      {/* In the card: the screen sends an error when there's no balance to show, so the message sits
          where the amount would be. An alert to screen readers; Android also announces it as it
          appears (the live region). */}
      {error ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.error, { color: getThemeValue(errorColor, "#707070") }, text("body", { size: 12.25 })]}
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, alignItems: "center", gap: 6 },
  spinner: { height: AMOUNT_LINE },
  error: { textAlign: "center" },
});
