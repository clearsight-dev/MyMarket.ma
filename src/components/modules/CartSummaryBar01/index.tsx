import type { TBoolean, TColor, TList, TNumber, TText, TTypography } from "@tiledev/types";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { ExpiredDialog } from "./ExpiredDialog";

export interface CartSummaryBar01Props {
  llPath?: string;
  /** The screen is showing something else (the empty cart). The bar goes; its dialog can still open. */
  hidden?: boolean;
  /** What the lines cost before any discount, already formatted: "$58.00". */
  subtotal?: string;
  /**
   * What the discounts took off, already formatted and without a sign: "$5.80". With `total`, the bar
   * shows the breakdown (Subtotal, Discount, Total); without either, the subtotal alone.
   */
  discount?: string | null;
  /** The codes that earned the discount, named in its row. None for a discount with no code. */
  discountCodes?: TList<string>;
  /** What is left to pay after the discount, already formatted. Shown only with `discount`. */
  total?: string | null;
  /** Checkout is opening: a spinner in the button, and no second tap. */
  checkingOut?: boolean;
  /** Checkout can't open yet (a line is changing, or there's no checkout yet): the button is dimmed and off. */
  checkoutDisabled?: boolean;
  onCheckout?: () => void;
  /** The screen's bottom safe-area inset: room under the footnote (16 at least). */
  bottomInset?: number;

  /** "Expired items in your cart": the screen opens it when checkout found a reservation that ran out. */
  expiredVisible?: boolean;
  /** Its button, a tap on its backdrop, or Android's back. */
  onCloseExpired?: () => void;

  subtotalLabel?: TText;
  /** The discount's row when it has no code. */
  discountLabel?: TText;
  /** The discount's row when it has codes. `{codes}` becomes them, "SAVE10, VIP". */
  discountWithCodesLabel?: TText;
  /** The amount taken off. `{amount}` becomes the discount. */
  discountAmountLabel?: TText;
  totalLabel?: TText;
  checkoutLabel?: TText;
  /** For screen readers: the spinner while checkout opens. */
  checkingOutLabel?: TText;
  /** Under the button. */
  footnote?: TText;
  showFootnote?: TBoolean;
  expiredTitle?: TText;
  expiredMessage?: TText;
  expiredButtonLabel?: TText;

  backgroundColor?: TColor;
  /** The line along the bar's top, and the one above the total. */
  borderColor?: TColor;
  /** "Subtotal", "Discount" and "Total". */
  labelColor?: TColor;
  /** The amounts. */
  amountColor?: TColor;
  /** The amount taken off. */
  discountColor?: TColor;
  footnoteColor?: TColor;
  /** The button's colour. */
  buttonColor?: TColor;
  buttonTextColor?: TColor;
  /** The amount to pay: the subtotal alone, or the total under the breakdown. */
  amountTypography?: TTypography;
  buttonTypography?: TTypography;
  /** Button corner radius, 0–30. */
  buttonRadius?: TNumber;
  /** Button height, 44–60. */
  buttonHeight?: TNumber;
  expiredBackgroundColor?: TColor;
  /** The dialog's icon and button. */
  expiredAccentColor?: TColor;
}

/** Production's words (CartSummaryBar01, and the Cart screen's expired-items dialog). */
const DEFAULTS = {
  subtotalLabel: "Subtotal",
  discountLabel: "Discount",
  discountWithCodesLabel: "Discount ({codes})",
  discountAmountLabel: "−{amount}",
  totalLabel: "Total",
  checkoutLabel: "Checkout",
  checkingOutLabel: "Opening checkout",
  footnote: "Shipping and taxes calculated at checkout",
  expiredTitle: "Expired items in your cart",
  expiredMessage:
    "Some items are no longer reserved, so they cannot be checked out. Remove them from your cart and add them again to reserve them.",
  expiredButtonLabel: "Got it",
};

/** No phone's safe area is taller: a bigger inset is a mistake, and leaves this much. */
const MAX_BOTTOM_INSET = 200;

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

/**
 * The cart's pinned checkout bar, as production's: the subtotal, or, when a discount came off, the
 * breakdown (Subtotal, the discount in green, a hairline, Total), then Checkout and the shipping
 * note. Checkout dims while it can't open and shows a spinner while it opens. It carries the
 * "Expired items in your cart" dialog that a refused checkout opens (§6.2 rule 13). Items You Won
 * uses it too, with its own words; the screen formats every amount.
 */
export default function CartSummaryBar01({
  hidden = false,
  subtotal = "",
  discount,
  discountCodes = [],
  total,
  checkingOut = false,
  checkoutDisabled = false,
  onCheckout,
  bottomInset = 0,
  expiredVisible = false,
  onCloseExpired,
  subtotalLabel,
  discountLabel,
  discountWithCodesLabel,
  discountAmountLabel,
  totalLabel,
  checkoutLabel,
  checkingOutLabel,
  footnote,
  showFootnote = true,
  expiredTitle,
  expiredMessage,
  expiredButtonLabel,
  backgroundColor = "colors.background",
  borderColor = "colors.border",
  labelColor = "colors.muted",
  amountColor = "colors.text",
  discountColor = "colors.success",
  footnoteColor = "colors.muted",
  buttonColor = "colors.primary",
  buttonTextColor = "colors.onPrimary",
  amountTypography,
  buttonTypography,
  buttonRadius,
  buttonHeight,
  expiredBackgroundColor = "colors.elevated",
  expiredAccentColor = "colors.primary",
}: CartSummaryBar01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();

  const dialog = (
    <ExpiredDialog
      visible={expiredVisible}
      onClose={onCloseExpired}
      title={textOr(expiredTitle, DEFAULTS.expiredTitle)}
      message={textOr(expiredMessage, DEFAULTS.expiredMessage)}
      buttonLabel={textOr(expiredButtonLabel, DEFAULTS.expiredButtonLabel)}
      backgroundColor={getThemeValue(expiredBackgroundColor)}
      accentColor={getThemeValue(expiredAccentColor)}
    />
  );
  // A hidden bar keeps its dialog: the cart can empty while the shopper reads why checkout stopped.
  if (hidden) return dialog;

  const colors = {
    border: getThemeValue(borderColor),
    label: getThemeValue(labelColor),
    amount: getThemeValue(amountColor),
    discount: getThemeValue(discountColor),
    button: getThemeValue(buttonColor),
    buttonText: getThemeValue(buttonTextColor),
  };
  // Both or neither: a discount with no total leaves the shopper to do the sum, and a total with no
  // discount disagrees with the subtotal above it for no stated reason.
  const breakdown = !!discount && !!total;
  const subtotalWords = textOr(subtotalLabel, DEFAULTS.subtotalLabel);
  const totalWords = textOr(totalLabel, DEFAULTS.totalLabel);
  const codes = discountCodes.filter((code) => typeof code === "string" && code.trim() !== "").join(", ");
  const discountWords = codes
    ? textOr(discountWithCodesLabel, DEFAULTS.discountWithCodesLabel).split("{codes}").join(codes)
    : textOr(discountLabel, DEFAULTS.discountLabel);
  const discountAmount = textOr(discountAmountLabel, DEFAULTS.discountAmountLabel).split("{amount}").join(discount ?? "");
  const checkoutWords = textOr(checkoutLabel, DEFAULTS.checkoutLabel);
  const footnoteWords = textOr(footnote, DEFAULTS.footnote);
  const amountToPay = text("body", { size: 17.5, weight: "700" }, amountTypography);
  const lineWords = text("body", { size: 12.25 });

  return (
    <>
      <View
        style={[
          styles.bar,
          {
            backgroundColor: getThemeValue(backgroundColor),
            borderTopColor: colors.border,
            paddingBottom: Math.max(clamp(bottomInset, 0, MAX_BOTTOM_INSET, 0), 16),
          },
        ]}
      >
        {breakdown ? (
          <View style={styles.breakdown}>
            <View accessible accessibilityLabel={`${subtotalWords}, ${subtotal}`} style={styles.line}>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.lineLabel, { color: colors.label }, lineWords]}>
                {subtotalWords}
              </Text>
              <Text allowFontScaling={fontScaling} style={[styles.lineAmount, { color: colors.amount }, text("body", { size: 12.25, weight: "600" })]}>
                {subtotal}
              </Text>
            </View>
            {/* One line, so a long list of codes never pushes the amount off. */}
            <View accessible accessibilityLabel={`${discountWords}, ${discountAmount}`} style={styles.line}>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.lineLabel, { color: colors.label }, lineWords]}>
                {discountWords}
              </Text>
              <Text allowFontScaling={fontScaling} style={[styles.lineAmount, { color: colors.discount }, text("body", { size: 12.25, weight: "600" })]}>
                {discountAmount}
              </Text>
            </View>
            <View accessible accessibilityLabel={`${totalWords}, ${total}`} style={[styles.totalLine, { borderTopColor: colors.border }]}>
              <Text allowFontScaling={fontScaling} style={[{ color: colors.label }, text("body", { size: 14 })]}>{totalWords}</Text>
              <Text allowFontScaling={fontScaling} style={[{ color: colors.amount }, amountToPay]}>{total}</Text>
            </View>
          </View>
        ) : (
          <View accessible accessibilityLabel={`${subtotalWords}, ${subtotal}`} style={styles.subtotalLine}>
            <Text allowFontScaling={fontScaling} style={[{ color: colors.label }, text("body", { size: 14 })]}>{subtotalWords}</Text>
            <Text allowFontScaling={fontScaling} style={[{ color: colors.amount }, amountToPay]}>{subtotal}</Text>
          </View>
        )}

        <View style={styles.buttonArea}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={checkoutWords}
            accessibilityState={{ disabled: checkoutDisabled || checkingOut, busy: checkingOut }}
            disabled={checkoutDisabled || checkingOut}
            onPress={onCheckout}
            style={({ pressed }) => [
              styles.button,
              {
                height: clamp(buttonHeight, 44, 60, 52),
                borderRadius: clamp(buttonRadius, 0, 30, 26),
                backgroundColor: colors.button,
              },
              checkoutDisabled && styles.dimmed,
              pressed && styles.pressed,
            ]}
          >
            {checkingOut ? (
              <ActivityIndicator
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={textOr(checkingOutLabel, DEFAULTS.checkingOutLabel)}
                color={colors.buttonText}
              />
            ) : (
              <Text allowFontScaling={fontScaling} style={[{ color: colors.buttonText }, text("body", { size: 14, weight: "600" }, buttonTypography)]}>
                {checkoutWords}
              </Text>
            )}
          </Pressable>
          {showFootnote !== false ? (
            <Text allowFontScaling={fontScaling} style={[styles.footnote, { color: getThemeValue(footnoteColor) }, text("body", { size: 10.5 })]}>
              {footnoteWords}
            </Text>
          ) : null}
        </View>
      </View>
      {dialog}
    </>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1 },
  subtotalLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 16 },
  // Tighter than the single line: three lines at its padding would push the button down; the hairline
  // above the total does the separating.
  breakdown: { paddingHorizontal: 16, paddingTop: 12, gap: 6 },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  lineLabel: { flexShrink: 1 },
  lineAmount: { flexShrink: 0 },
  totalLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
    paddingTop: 10,
    paddingBottom: 12,
  },
  buttonArea: { paddingHorizontal: 16 },
  button: { alignItems: "center", justifyContent: "center" },
  footnote: { paddingTop: 8, textAlign: "center" },
  dimmed: { opacity: 0.6 },
  pressed: { opacity: 0.8 },
});
