import { Ionicons } from "@expo/vector-icons";
import { currencySymbolOf, formatMoney, type CartStoreCreditStatus, type Money } from "@tiledev/sdk-shopify";
import type { TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Fragment, useEffect, useState } from "react";
import { I18nManager, AccessibilityInfo, ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { AmountSheet } from "./AmountSheet";

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * How the row draws each of sdk-shopify's statuses (`CartStoreCreditStatus`), with the balance:
 * - `loading`: the balance is being read (a spinner on the right).
 * - `ready`: Apply, which opens the amount sheet.
 * - `nothingToApply`: `ready` with a zero balance: the balance shows and there is nothing to offer.
 * - `applying`: a spinner where Apply was; the sheet's button spins too.
 * - `applied`: "−$20.00 applied" with Remove.
 * - `removing`: the applied amount, with a spinner where Remove was.
 * - `useAtCheckout` (`atCheckout`): the balance and "Use it at checkout": credit only Shopify's checkout can take.
 * - `couldNotLoad` (`error`): the balance couldn't be read; `errorText` says so in its place.
 */
type RowState = "loading" | "ready" | "nothingToApply" | "applying" | "applied" | "removing" | "useAtCheckout" | "couldNotLoad";

export interface CartStoreCredit01Props {
  llPath?: string;
  /** The screen is showing something else (the empty cart). Nothing renders. */
  hidden?: boolean;
  /** Where the credit stands: sdk-shopify's `useCartStoreCredit().status`. `hidden` draws nothing. Default `ready`. */
  status?: CartStoreCreditStatus;
  /**
   * The shopper's balance (`useCartStoreCredit().balance`), formatted here. Zero is a balance too.
   * Null while it isn't known: nothing renders, unless the status is `loading` or `error`.
   */
  balance?: Money | null;
  /** What the credit takes off this cart (`applied`), formatted here with a minus in front. */
  applied?: Money | null;
  /** Why the last read, Apply or Remove didn't work, in the shopper's words (`errorMessage`). Shown as an alert. */
  errorText?: string | null;
  /** Why credit can't go on this cart now (`blockedMessage`: a pre-order line): the row becomes a tinted strip with a lock and these words. */
  disabledNote?: string | null;
  /** What the amount sheet opens with (`suggestedAmount`): what this cart can take. Its currency's sign sits before the field. */
  suggestedAmount?: Money | null;
  /** The sheet's Apply, with what the shopper typed in whole cents (always above zero). */
  onApply?: (amountCents: number) => void;
  /** Remove, beside the applied amount. */
  onRemove?: () => void;

  /** Beside the icon. Cleared, it falls back to the default; so does every label below. */
  label?: TText;
  /** Under the label. `{balance}` becomes the balance. */
  balanceLabel?: TText;
  applyLabel?: TText;
  removeLabel?: TText;
  /** The credit on the cart. `{amount}` becomes it. */
  appliedLabel?: TText;
  /** For credit only Shopify's checkout takes. */
  atCheckoutNote?: TText;
  sheetTitle?: TText;
  /** Above the amount field. */
  sheetFieldLabel?: TText;
  /** The sheet's button. */
  sheetButtonLabel?: TText;
  /** At the top of the sheet. `{balance}` becomes the balance. */
  sheetBalanceLabel?: TText;
  /** Under the field. */
  sheetNote?: TText;
  /** Under the field when what is typed isn't an amount. */
  invalidAmountText?: TText;
  /** For screen readers: the sheet's close button. */
  closeLabel?: TText;
  /** For screen readers: the spinner while the balance loads. */
  loadingLabel?: TText;
  /** For screen readers: the spinner while the credit goes on. */
  applyingLabel?: TText;
  /** For screen readers: the spinner while it comes off. */
  removingLabel?: TText;

  /** An Ionicons name, before the label. An unknown name falls back to the default. */
  icon?: TText;
  /** Default: the theme's background. */
  backgroundColor?: TColor;
  /** The line along the row's top, where the pinned footer starts. Default: light grey, #E2E2E2. */
  borderColor?: TColor;
  /** The tinted strip's corner radius, 0–24 (credit that can't go on: a pre-order line). */
  borderRadius?: TNumber;
  /** The tinted strip's colour. Default: light grey, #E2E2E2. */
  blockedBackgroundColor?: TColor;
  /** The label and the icon. Default: the theme's onBackground. */
  labelColor?: TColor;
  labelTypography?: TTypography;
  /** The balance and the applied amount. Default: the theme's onBackground. */
  balanceColor?: TColor;
  balanceTypography?: TTypography;
  /** Apply, the applied amount, the strip's lock and the sheet's button. Default: the theme's primary. */
  accentColor?: TColor;
  /** The words on the sheet's button. Default: the theme's onPrimary. */
  accentTextColor?: TColor;
  /** "available", the notes and Remove. Default: grey, #707070. */
  noteColor?: TColor;
  /** Default: red, #B3261E. */
  errorColor?: TColor;
  /** Padding and margin. Default: 16 at the sides, 4 above and below; no margin. */
  spacing?: TSpacing;
  /** Default: the theme's background. */
  sheetBackgroundColor?: TColor;
  /** The sheet's title, the currency sign and the typed amount. Default: the theme's onBackground. */
  sheetTextColor?: TColor;
  /** The amount field's "0.00" while it is empty. Default: grey, #D4D4D4. */
  sheetPlaceholderColor?: TColor;
  /** Default: light grey, #E2E2E2. */
  sheetFieldBorderColor?: TColor;
  /** The sheet's top corner radius, 0–24. */
  sheetCornerRadius?: TNumber;
}

/** The words, in this app's title case. */
const DEFAULTS = {
  label: "Store Credit",
  balanceLabel: "{balance} available",
  applyLabel: "Apply",
  removeLabel: "Remove",
  appliedLabel: "−{amount} applied",
  atCheckoutNote: "Use it at checkout",
  sheetTitle: "Apply Store Credit",
  sheetFieldLabel: "Amount to apply",
  sheetButtonLabel: "Apply to Cart",
  sheetBalanceLabel: "Available: {balance}",
  sheetNote: "Only what your order uses comes off your balance.",
  invalidAmountText: "Enter an amount, like 25.00",
  closeLabel: "Close",
  loadingLabel: "Loading your store credit",
  applyingLabel: "Applying your store credit",
  removingLabel: "Removing your store credit",
  icon: "wallet-outline",
};

/** sdk-shopify's status as the row draws it, with the balance; null draws nothing. Anything else is `ready`. */
function rowStateFor(status: unknown, balance: Money | null): RowState | null {
  switch (status) {
    case "hidden":
      return null;
    case "loading":
    case "applying":
    case "applied":
    case "removing":
      return status;
    case "atCheckout":
      return "useAtCheckout";
    case "error":
      return "couldNotLoad";
    default:
      return balance && (Number.parseFloat(balance.amount) || 0) > 0 ? "ready" : balance ? "nothingToApply" : "ready";
  }
}

/** A money value as the shop writes it; nothing for one whose amount isn't a number. */
const moneyWords = (money: Money | null | undefined) =>
  money && typeof money === "object" && typeof money.amount === "string" && money.amount.trim() !== "" && Number.isFinite(Number(money.amount))
    ? formatMoney(money)
    : "";

const SPACING: TSpacing = { paddingTop: 4, paddingRight: 16, paddingBottom: 4, paddingLeft: 16 };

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

/** Words the screen passes (an error, a note), or nothing. */
const wordsOrNothing = (words: unknown) => (typeof words === "string" ? words.trim() : "");

/** The icon when Ionicons has it, the default otherwise. */
const knownIcon = (name: unknown, fallback: string) => (typeof name === "string" && name in Ionicons.glyphMap ? name : fallback) as IconName;

/** `template` with `{key}` replaced: split and joined, so a value with `$` in it stays as it is. */
const fill = (template: string, key: string, value: string) => template.split(`{${key}}`).join(value);

/**
 * The shopper's store credit, as the first row of the cart's pinned footer (Option A, decided 2026-10-08,
 * Head of Engineering): the wallet, "Store Credit · $50.00 available" and Apply ›; with credit on, "Store
 * Credit · −$20.00 applied" and Remove. Apply opens the amount sheet, part of this tile (§6.2 rule 13): the
 * amount, prefilled with what this cart can take, and "Apply to Cart". Credit that can't go on this cart
 * (`disabledNote`: a pre-order line) turns the row into a tinted strip with a lock, the balance and the
 * reason ("Tinted status strip works well", the same day), rather than a turned-off Apply. The screen
 * passes sdk-shopify's `useCartStoreCredit` (`status`, `balance`, `applied`, `suggestedAmount`, the words
 * it resolves) and its `apply`; the tile formats the money and draws (2026-10-13, "Way 1").
 *
 * Credit that only Shopify's checkout can take (`useAtCheckout`) shows its balance and says so, with no
 * actions. An error shows under the row, or in the sheet while it is open, as an alert.
 */
export default function CartStoreCredit01({
  hidden = false,
  status,
  balance,
  applied,
  errorText,
  disabledNote,
  suggestedAmount,
  onApply,
  onRemove,
  label,
  balanceLabel,
  applyLabel,
  removeLabel,
  appliedLabel,
  atCheckoutNote,
  sheetTitle,
  sheetFieldLabel,
  sheetButtonLabel,
  sheetBalanceLabel,
  sheetNote,
  invalidAmountText,
  closeLabel,
  loadingLabel,
  applyingLabel,
  removingLabel,
  icon,
  backgroundColor,
  borderColor,
  borderRadius,
  blockedBackgroundColor,
  labelColor,
  labelTypography,
  balanceColor,
  balanceTypography,
  accentColor,
  accentTextColor,
  noteColor,
  errorColor,
  spacing,
  sheetBackgroundColor,
  sheetTextColor,
  sheetPlaceholderColor,
  sheetFieldBorderColor,
  sheetCornerRadius,
}: CartStoreCredit01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const balanceWords = moneyWords(balance);
  const rowState = rowStateFor(status, balanceWords ? (balance as Money) : null);
  const shownState: RowState = rowState ?? "ready";
  const appliedWords = moneyWords(applied);
  const error = wordsOrNothing(errorText);
  const whyOff = wordsOrNothing(disabledNote);
  const visible = !hidden && rowState !== null && (balanceWords !== "" || shownState === "loading" || shownState === "couldNotLoad");
  const prefillAmount = suggestedAmount && typeof suggestedAmount.amount === "string" ? suggestedAmount.amount : "";
  const currencySymbol = currencySymbolOf(suggestedAmount?.currencyCode ?? balance?.currencyCode ?? null);
  const applying = shownState === "applying";

  const [sheetOpen, setSheetOpen] = useState(false);
  // Every opening mounts a new sheet (its `key`), so it starts from the prefilled amount as it is then.
  const [sheetOpenings, setSheetOpenings] = useState(0);
  const canApply = shownState === "ready" && !!onApply && !whyOff;
  const openSheet = () => {
    setSheetOpenings((openings) => openings + 1);
    setSheetOpen(true);
  };

  // The credit went on (or the row went away): the sheet's work is done. While applying it stays, and
  // an Apply that didn't work leaves it open with the error.
  useEffect(() => {
    if (!visible || (shownState !== "ready" && shownState !== "applying")) setSheetOpen(false);
  }, [visible, shownState]);

  // The error under the row, when the sheet isn't showing it. Android reads it through the live region;
  // iOS gives the alert role no meaning, so VoiceOver is told directly.
  const errorUnderRow = visible && error !== "" && !sheetOpen;
  useEffect(() => {
    if (errorUnderRow && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(error);
  }, [errorUnderRow, error]);

  if (!visible) return null;

  const words = {
    label: textOr(label, DEFAULTS.label),
    balance: fill(textOr(balanceLabel, DEFAULTS.balanceLabel), "balance", balanceWords),
    apply: textOr(applyLabel, DEFAULTS.applyLabel),
    remove: textOr(removeLabel, DEFAULTS.removeLabel),
    applied: fill(textOr(appliedLabel, DEFAULTS.appliedLabel), "amount", appliedWords),
  };
  const colors = {
    label: getThemeValue(labelColor, "colors.onBackground"),
    balance: getThemeValue(balanceColor, "colors.onBackground"),
    accent: getThemeValue(accentColor, "colors.primary"),
    onAccent: getThemeValue(accentTextColor, "colors.onPrimary"),
    note: getThemeValue(noteColor, "#707070"),
    error: getThemeValue(errorColor, "#B3261E"),
  };
  const small = text("body", { size: 12.25, lineHeight: 17.5 });
  const rowWords = text("body", { size: 14 });
  const showsBalance = balanceWords !== "" && shownState !== "loading" && shownState !== "couldNotLoad";
  const appliedSide = (shownState === "applied" || shownState === "removing") && appliedWords !== "";
  // A pre-order line: the strip instead of the row.
  const blocked = shownState === "ready" && !!onApply && whyOff !== "";

  // "$50.00 available", with the balance itself set apart from the words around it.
  const [beforeBalance, ...afterBalance] = textOr(balanceLabel, DEFAULTS.balanceLabel).split("{balance}");
  const spoken = appliedSide ? `${words.label}, ${words.applied}` : showsBalance ? `${words.label}, ${words.balance}` : words.label;

  return (
    <Fragment>
      <View
        style={[
          styles.footerTop,
          spacingStyle(spacing, SPACING),
          { backgroundColor: getThemeValue(backgroundColor, "colors.background"), borderTopColor: getThemeValue(borderColor, "#E2E2E2") },
        ]}
      >
        {blocked ? (
          // One element for a screen reader: the balance and why it can't go on.
          <View
            accessible
            accessibilityLabel={`${words.label}, ${balanceWords}. ${whyOff}`}
            style={[styles.strip, { backgroundColor: getThemeValue(blockedBackgroundColor, "#E2E2E2"), borderRadius: clamp(borderRadius, 0, 24, 12) }]}
          >
            <Ionicons name="lock-closed-outline" size={20} color={colors.accent} />
            <View style={styles.stripWords}>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.label }, text("body", { size: 14, weight: "600" }, labelTypography)]}>
                {`${words.label} · ${balanceWords}`}
              </Text>
              <Text allowFontScaling={fontScaling} style={[{ color: colors.label }, small]}>{whyOff}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.row}>
            {/* The icon, the label and the amount read as one element; the controls beside them are their own. */}
            <View accessible accessibilityLabel={spoken} style={styles.left}>
              <Ionicons name={knownIcon(icon, DEFAULTS.icon)} size={20} color={appliedSide ? colors.accent : colors.label} />
              {/* One line, never shrunk past it: a balance that wraps reads as two numbers. */}
              <Text
                allowFontScaling={fontScaling}
                numberOfLines={1}
                style={[styles.leftWords, { color: colors.label }, text("body", { size: 14, weight: "600" }, labelTypography)]}
              >
                {words.label}
                {appliedSide ? (
                  <Text allowFontScaling={fontScaling} style={[{ color: colors.accent }, text("body", { size: 14, weight: "600" }, balanceTypography)]}>
                    {` · ${words.applied}`}
                  </Text>
                ) : showsBalance ? (
                  <Text allowFontScaling={fontScaling} style={[{ color: colors.note }, rowWords]}>
                    {` · ${beforeBalance}`}
                    <Text allowFontScaling={fontScaling} style={[{ color: colors.balance }, text("body", { size: 14, weight: "700" }, balanceTypography)]}>
                      {balanceWords}
                    </Text>
                    {afterBalance.join(balanceWords)}
                  </Text>
                ) : null}
              </Text>
            </View>

            {shownState === "loading" ? (
              <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)} color={colors.accent} />
            ) : null}

            {applying && onApply ? (
              <View style={styles.controlSpace}>
                <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={textOr(applyingLabel, DEFAULTS.applyingLabel)} color={colors.accent} />
              </View>
            ) : null}

            {canApply ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={words.apply}
                hitSlop={8}
                onPress={openSheet}
                style={({ pressed }) => [styles.apply, pressed && styles.pressed]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: colors.accent }, text("body", { size: 14, weight: "600" })]}>{words.apply}</Text>
                <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={16} color={colors.accent} />
              </Pressable>
            ) : null}

            {appliedSide ? (
              shownState === "removing" ? (
                <View style={styles.controlSpace}>
                  <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={textOr(removingLabel, DEFAULTS.removingLabel)} color={colors.note} size="small" />
                </View>
              ) : onRemove ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={words.remove}
                  hitSlop={8}
                  onPress={onRemove}
                  style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
                >
                  <Text allowFontScaling={fontScaling} style={[styles.underline, { color: colors.label }, small]}>{words.remove}</Text>
                </Pressable>
              ) : null
            ) : null}

            {shownState === "useAtCheckout" ? (
              <Text allowFontScaling={fontScaling} style={[{ color: colors.note }, small]}>{textOr(atCheckoutNote, DEFAULTS.atCheckoutNote)}</Text>
            ) : null}
          </View>
        )}

        {/* An alert to screen readers; Android also announces it as it appears (the live region). */}
        {errorUnderRow ? (
          <View style={styles.noteRow}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[styles.noteText, { color: colors.error }, small]}
            >
              {error}
            </Text>
          </View>
        ) : null}
      </View>

      {onApply && sheetOpenings > 0 ? (
        <AmountSheet
          key={sheetOpenings}
          visible={sheetOpen}
          applying={applying}
          prefillAmount={prefillAmount}
          currencySymbol={currencySymbol}
          balanceLine={balanceWords ? fill(textOr(sheetBalanceLabel, DEFAULTS.sheetBalanceLabel), "balance", balanceWords) : ""}
          errorText={error}
          onApply={onApply}
          onClose={() => setSheetOpen(false)}
          title={textOr(sheetTitle, DEFAULTS.sheetTitle)}
          fieldLabel={textOr(sheetFieldLabel, DEFAULTS.sheetFieldLabel)}
          buttonLabel={textOr(sheetButtonLabel, DEFAULTS.sheetButtonLabel)}
          note={textOr(sheetNote, DEFAULTS.sheetNote)}
          invalidAmountText={textOr(invalidAmountText, DEFAULTS.invalidAmountText)}
          closeLabel={textOr(closeLabel, DEFAULTS.closeLabel)}
          applyingLabel={textOr(applyingLabel, DEFAULTS.applyingLabel)}
          backgroundColor={getThemeValue(sheetBackgroundColor, "colors.background")}
          textColor={getThemeValue(sheetTextColor, "colors.onBackground")}
          placeholderColor={getThemeValue(sheetPlaceholderColor, "#D4D4D4")}
          accentColor={colors.accent}
          accentTextColor={colors.onAccent}
          fieldBorderColor={getThemeValue(sheetFieldBorderColor, "#E2E2E2")}
          noteColor={colors.note}
          errorColor={colors.error}
          cornerRadius={sheetCornerRadius}
        />
      ) : null}
    </Fragment>
  );
}

const styles = StyleSheet.create({
  // The pinned footer starts here: the line along its top.
  footerTop: { borderTopWidth: 1, gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  left: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  leftWords: { flex: 1 },
  apply: { flexDirection: "row", alignItems: "center", gap: 2, minHeight: 44 },
  remove: { minHeight: 44, justifyContent: "center" },
  underline: { textDecorationLine: "underline" },
  // A spinner in a control's place, so the row doesn't jump.
  controlSpace: { minWidth: 56, minHeight: 44, alignItems: "center", justifyContent: "center" },
  strip: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 10, marginVertical: 8 },
  stripWords: { flex: 1, gap: 1 },
  noteRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingBottom: 8 },
  noteText: { flex: 1 },
  pressed: { opacity: 0.6 },
});
