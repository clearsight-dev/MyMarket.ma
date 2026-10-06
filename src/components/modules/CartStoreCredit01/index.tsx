import { Ionicons } from "@expo/vector-icons";
import type { TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Fragment, useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { AmountSheet } from "./AmountSheet";

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * Where the shopper's store credit stands on this cart; the screen decides it.
 * - `loading`: the balance is being read (a spinner on the right).
 * - `ready`: Apply, which opens the amount sheet.
 * - `nothingToApply`: the balance shows and there is nothing to offer (a zero balance).
 * - `applying`: a spinner where Apply was; the sheet's button spins too.
 * - `applied`: "−$20.00 applied" with Remove.
 * - `removing`: the applied amount, with a spinner where Remove was.
 * - `useAtCheckout`: the balance and "Use it at checkout": credit only Shopify's checkout can take.
 * - `couldNotLoad`: the balance couldn't be read; `errorText` says so in its place.
 */
export type CartStoreCredit01State =
  | "loading"
  | "ready"
  | "nothingToApply"
  | "applying"
  | "applied"
  | "removing"
  | "useAtCheckout"
  | "couldNotLoad";

export interface CartStoreCredit01Props {
  llPath?: string;
  /** The screen is showing something else (the empty cart), or there is no store credit to show. Nothing renders. */
  hidden?: boolean;
  /** Where the credit stands. Default `ready`. */
  state?: CartStoreCredit01State;
  /**
   * The shopper's balance, already formatted by the screen: "$12.50". Zero is a balance too ("$0.00").
   * Null while it isn't known: nothing renders, unless the state is `loading` or `couldNotLoad`.
   */
  balance?: string | null;
  /** What the credit takes off this cart, formatted and unsigned ("$20.00"); the tile adds the minus. */
  applied?: string | null;
  /** Why the last read, Apply or Remove didn't work, in the shopper's words. Shown as an alert. */
  errorText?: string | null;
  /** Why credit can't go on this cart now (a pre-order line): Apply stays, turned off, with this under it. */
  disabledNote?: string | null;
  /** What the amount sheet opens with, as a plain number ("20.00"): what this cart can take. */
  prefillAmount?: string | null;
  /** Before the amount in the sheet: "$". */
  currencySymbol?: string | null;
  /** The sheet's Apply, with what the shopper typed (it reads as an amount above zero). */
  onApply?: (amountText: string) => void;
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
  /** For screen readers: the sheet's close button and its backdrop. */
  closeLabel?: TText;
  /** For screen readers: the spinner while the balance loads. */
  loadingLabel?: TText;
  /** For screen readers: the spinner while the credit goes on. */
  applyingLabel?: TText;
  /** For screen readers: the spinner while it comes off. */
  removingLabel?: TText;

  /** An Ionicons name, before the label. An unknown name falls back to the default. */
  icon?: TText;
  backgroundColor?: TColor;
  borderColor?: TColor;
  /** The card's corner radius, 0–24. */
  borderRadius?: TNumber;
  /** The label and the icon. */
  labelColor?: TColor;
  labelTypography?: TTypography;
  /** The balance and the applied amount. */
  balanceColor?: TColor;
  balanceTypography?: TTypography;
  /** Apply and the sheet's button. */
  accentColor?: TColor;
  /** The words on Apply and on the sheet's button. */
  accentTextColor?: TColor;
  /** "available", the notes and Remove. */
  noteColor?: TColor;
  errorColor?: TColor;
  /** Padding and margin. Default: 14 inside; 16 at the sides and 12 below. */
  spacing?: TSpacing;
  sheetBackgroundColor?: TColor;
  sheetFieldBorderColor?: TColor;
  /** The sheet's top corner radius, 0–24. */
  sheetCornerRadius?: TNumber;
}

/** Old Amore's words (CartStoreCredit01, RedeemCreditSheet01), in this app's title case. */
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

const STATES: readonly CartStoreCredit01State[] = [
  "loading", "ready", "nothingToApply", "applying", "applied", "removing", "useAtCheckout", "couldNotLoad",
];

const SPACING: TSpacing = {
  paddingTop: 14, paddingRight: 14, paddingBottom: 14, paddingLeft: 14,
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

/** Words the screen passes (an error, a note), or nothing. */
const wordsOrNothing = (words: unknown) => (typeof words === "string" ? words.trim() : "");

/** The icon when Ionicons has it, the default otherwise. */
const knownIcon = (name: unknown, fallback: string) => (typeof name === "string" && name in Ionicons.glyphMap ? name : fallback) as IconName;

/** `template` with `{key}` replaced: split and joined, so a value with `$` in it stays as it is. */
const fill = (template: string, key: string, value: string) => template.split(`{${key}}`).join(value);

/**
 * The shopper's store credit on the cart: the wallet, "Store Credit" and the balance on the left; on the
 * right, Apply (a spinner while it works), then "−$20.00 applied" with Remove. Apply opens the amount
 * sheet, part of this tile (§6.2 rule 13): the amount, prefilled with what this cart can take, and
 * "Apply to Cart". The screen decides everything else (`state`, the amounts, the words of an error or of
 * why Apply is off, as `disabledNote`), and does the applying; the tile draws.
 *
 * Credit that only Shopify's checkout can take (`useAtCheckout`) shows its balance and says so, with no
 * actions. An error shows under the row, or in the sheet while it is open, as an alert.
 */
export default function CartStoreCredit01({
  hidden = false,
  state,
  balance,
  applied,
  errorText,
  disabledNote,
  prefillAmount,
  currencySymbol,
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
  backgroundColor = "colors.surface",
  borderColor = "colors.border",
  borderRadius,
  labelColor = "colors.text",
  labelTypography,
  balanceColor = "colors.text",
  balanceTypography,
  accentColor = "colors.primary",
  accentTextColor = "colors.onPrimary",
  noteColor = "colors.muted",
  errorColor = "colors.destructive",
  spacing,
  sheetBackgroundColor = "colors.background",
  sheetFieldBorderColor = "colors.border",
  sheetCornerRadius,
}: CartStoreCredit01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const shownState: CartStoreCredit01State = typeof state === "string" && STATES.includes(state) ? state : "ready";
  const balanceWords = typeof balance === "string" ? balance : "";
  const appliedWords = typeof applied === "string" ? applied : "";
  const error = wordsOrNothing(errorText);
  const whyOff = wordsOrNothing(disabledNote);
  const visible = !hidden && (balanceWords !== "" || shownState === "loading" || shownState === "couldNotLoad");
  const applying = shownState === "applying";

  const [sheetOpen, setSheetOpen] = useState(false);
  // Every opening mounts a new sheet (its `key`), so it starts from the prefilled amount as it is then.
  const [sheetOpenings, setSheetOpenings] = useState(0);
  const canApply = shownState === "ready" && !!onApply && !whyOff;
  const openSheet = () => {
    setSheetOpenings((openings) => openings + 1);
    setSheetOpen(true);
  };

  // The credit went on (or the panel went away): the sheet's work is done. While applying it stays,
  // and an Apply that didn't work leaves it open with the error.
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
    label: getThemeValue(labelColor),
    balance: getThemeValue(balanceColor),
    accent: getThemeValue(accentColor),
    onAccent: getThemeValue(accentTextColor),
    note: getThemeValue(noteColor),
    error: getThemeValue(errorColor),
  };
  const small = text("body", { size: 12.25, lineHeight: 17.5 });
  const showsBalance = balanceWords !== "" && shownState !== "loading" && shownState !== "couldNotLoad";
  const appliedSide = (shownState === "applied" || shownState === "removing") && appliedWords !== "";

  // "$50.00 available", with the balance itself set apart from the words around it.
  const [beforeBalance, ...afterBalance] = textOr(balanceLabel, DEFAULTS.balanceLabel).split("{balance}");
  const notes: { key: string; icon: IconName; words: string }[] = [];
  if (shownState === "ready" && onApply && whyOff) notes.push({ key: "off", icon: "information-circle-outline", words: whyOff });
  if (shownState === "useAtCheckout") notes.push({ key: "checkout", icon: "information-circle-outline", words: textOr(atCheckoutNote, DEFAULTS.atCheckoutNote) });

  return (
    <Fragment>
      <View
        style={[
          styles.card,
          spacingStyle(spacing, SPACING),
          { backgroundColor: getThemeValue(backgroundColor), borderColor: getThemeValue(borderColor), borderRadius: clamp(borderRadius, 0, 24, 12) },
        ]}
      >
        <View style={styles.head}>
          {/* The icon, the label and the balance read as one element; the controls beside them are their own. */}
          <View accessible accessibilityLabel={showsBalance ? `${words.label}, ${words.balance}` : words.label} style={styles.left}>
            <Ionicons name={knownIcon(icon, DEFAULTS.icon)} size={20} color={colors.label} />
            <View style={styles.leftWords}>
              <Text allowFontScaling={fontScaling} style={[{ color: colors.label }, text("body", { size: 14, weight: "600" }, labelTypography)]}>
                {words.label}
              </Text>
              {showsBalance ? (
                // One line, never shrunk: a balance that wraps reads as two numbers.
                <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.note }, small]}>
                  {beforeBalance}
                  <Text allowFontScaling={fontScaling} style={[{ color: colors.balance }, text("body", { size: 12.25, weight: "700", lineHeight: 17.5 }, balanceTypography)]}>
                    {balanceWords}
                  </Text>
                  {afterBalance.join(balanceWords)}
                </Text>
              ) : null}
            </View>
          </View>

          {shownState === "loading" ? (
            <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)} color={colors.accent} />
          ) : null}

          {(shownState === "ready" || applying) && onApply ? (
            applying ? (
              <View style={styles.pillSpace}>
                <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={textOr(applyingLabel, DEFAULTS.applyingLabel)} color={colors.accent} />
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={words.apply}
                accessibilityState={{ disabled: !canApply }}
                disabled={!canApply}
                onPress={openSheet}
                style={({ pressed }) => [
                  styles.pill,
                  canApply ? { backgroundColor: colors.accent, borderColor: colors.accent } : [styles.pillOff, { borderColor: getThemeValue("colors.control") }],
                  canApply && pressed && styles.pressed,
                ]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: canApply ? colors.onAccent : colors.note }, text("body", { size: 12.25, weight: "600" })]}>
                  {words.apply}
                </Text>
              </Pressable>
            )
          ) : null}

          {appliedSide ? (
            // Text only, and never shrunk: in the room the left side leaves, an icon would push the amount
            // onto a second line.
            <View style={styles.appliedSide}>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.balance }, text("body", { size: 14, weight: "700" }, balanceTypography)]}>
                {words.applied}
              </Text>
              {shownState === "removing" ? (
                <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={textOr(removingLabel, DEFAULTS.removingLabel)} color={colors.note} size="small" />
              ) : onRemove ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={words.remove}
                  hitSlop={8}
                  onPress={onRemove}
                  style={({ pressed }) => pressed && styles.pressed}
                >
                  <Text allowFontScaling={fontScaling} style={[styles.remove, { color: colors.note }, small]}>{words.remove}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        {notes.map((note) => (
          <View key={note.key} style={styles.noteRow}>
            <Ionicons name={note.icon} size={16} color={colors.note} />
            <Text allowFontScaling={fontScaling} style={[styles.noteText, { color: colors.note }, small]}>{note.words}</Text>
          </View>
        ))}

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
          prefillAmount={wordsOrNothing(prefillAmount)}
          currencySymbol={wordsOrNothing(currencySymbol)}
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
          backgroundColor={sheetBackgroundColor}
          accentColor={accentColor}
          accentTextColor={accentTextColor}
          fieldBorderColor={sheetFieldBorderColor}
          noteColor={noteColor}
          errorColor={errorColor}
          cornerRadius={sheetCornerRadius}
        />
      ) : null}
    </Fragment>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, overflow: "hidden", gap: 10 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  left: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  leftWords: { flex: 1, gap: 2 },
  pill: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 7 },
  pillOff: { opacity: 0.6 },
  // Apply's place while it works, so the row doesn't jump.
  pillSpace: { minWidth: 64, alignItems: "center" },
  appliedSide: { flexShrink: 0, alignItems: "flex-end", gap: 2 },
  remove: { textDecorationLine: "underline" },
  noteRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  noteText: { flex: 1 },
  pressed: { opacity: 0.6 },
});
