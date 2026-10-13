import { Ionicons } from "@expo/vector-icons";
import { formatMoney, type CartAmountsDueNow, type Money } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TNumber, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { ExpiredDialog } from "./ExpiredDialog";

export interface CartSummaryBar01Props {
  llPath?: string;
  /** The screen is showing something else (the empty cart). The bar goes; its dialog can still open. */
  hidden?: boolean;
  /**
   * What the cart costs now, from sdk-shopify's `useCartPage().amounts` (`cartAmountsDueNow`), formatted
   * here with the SDK's `formatMoney`: the subtotal; what the order discount took off (named by its codes)
   * and what the store credit took off, each its own row; and the total, shown only with one of them.
   * Without either, the subtotal alone. Another page's total (Items You Won) passes the same shape.
   */
  amounts?: CartAmountsDueNow | null;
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
  /** The amount taken off. `{amount}` becomes the discount (and the credit). */
  discountAmountLabel?: TText;
  /** The store credit's row. */
  creditLabel?: TText;
  totalLabel?: TText;
  checkoutLabel?: TText;
  /** The amount to pay on the button, after its words: "Checkout · $29.00". Default on. */
  showAmountOnButton?: TBoolean;
  /** For screen readers: the spinner while checkout opens. */
  checkingOutLabel?: TText;
  /** The note behind the ⓘ beside the amount to pay; a tap on the ⓘ shows it. */
  footnote?: TText;
  /** The ⓘ and its note. */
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
  /** The store credit taken off. */
  creditColor?: TColor;
  /** The ⓘ. */
  footnoteColor?: TColor;
  /** The note's bubble, and its words. */
  footnoteBubbleColor?: TColor;
  footnoteBubbleTextColor?: TColor;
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
  creditLabel: "Store Credit",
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

/** How long the note stays up after a tap on the ⓘ. */
const NOTE_SHOWN_MS = 5000;
/** The note's bubble: its widest, which fits a 320-point screen beside the bar's 16-point edge. */
const BUBBLE_MAX_WIDTH = 288;
/** The bubble's tip, a square turned on its corner. */
const TIP_SIZE = 10;

/**
 * The cart's pinned checkout bar (Option A, decided 2026-10-08, Head of Engineering): the subtotal, or,
 * when a discount or store credit came off, the breakdown (Subtotal, the discount, the store credit, a
 * hairline, Total); then Checkout with the amount to pay on it. The shipping note sits behind an ⓘ
 * beside the amount to pay ("maybe behind a info icon", the same day): a tap shows it in a bubble for a
 * few seconds, and a screen reader hears it as the ⓘ's name. Checkout dims while it can't open and shows
 * a spinner while it opens. It carries the "Expired items in your cart" dialog that a refused checkout
 * opens (§6.2 rule 13). Items You Won uses it too, with its own words; the screen formats every amount.
 */
export default function CartSummaryBar01({
  hidden = false,
  amounts,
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
  creditLabel,
  totalLabel,
  checkoutLabel,
  showAmountOnButton = true,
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
  creditColor = "colors.primary",
  footnoteColor = "colors.muted",
  footnoteBubbleColor = "colors.text",
  footnoteBubbleTextColor = "colors.background",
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
  // The SDK's figures as the bar shows them; a bad value shows nothing rather than "$NaN".
  const subtotal = moneyText(amounts?.subtotalNow) ?? "";
  const discount = moneyText(amounts?.orderDiscount);
  const discountCodes = Array.isArray(amounts?.orderDiscountCodes) ? amounts.orderDiscountCodes : [];
  const credit = moneyText(amounts?.storeCredit);
  const total = moneyText(amounts?.totalNow);
  const [noteShown, setNoteShown] = useState(false);
  // Where the ⓘ's middle is, from the label's left edge, so the bubble's tip points at it.
  const [infoIconMiddle, setInfoIconMiddle] = useState<number | null>(null);

  // The note goes again by itself, as a tooltip does.
  useEffect(() => {
    if (!noteShown) return;
    const timer = setTimeout(() => setNoteShown(false), NOTE_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [noteShown]);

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
    credit: getThemeValue(creditColor),
    footnote: getThemeValue(footnoteColor),
    button: getThemeValue(buttonColor),
    buttonText: getThemeValue(buttonTextColor),
  };
  // A total only with what took something off: a total with nothing between it and the subtotal
  // disagrees with it for no stated reason, and a discount with no total leaves the shopper to do the sum.
  const breakdown = (!!discount || !!credit) && !!total;
  const subtotalWords = textOr(subtotalLabel, DEFAULTS.subtotalLabel);
  const totalWords = textOr(totalLabel, DEFAULTS.totalLabel);
  const codes = discountCodes.filter((code) => typeof code === "string" && code.trim() !== "").join(", ");
  const discountWords = codes
    ? textOr(discountWithCodesLabel, DEFAULTS.discountWithCodesLabel).split("{codes}").join(codes)
    : textOr(discountLabel, DEFAULTS.discountLabel);
  const takenOff = (amount: string | null | undefined) => textOr(discountAmountLabel, DEFAULTS.discountAmountLabel).split("{amount}").join(amount ?? "");
  const creditWords = textOr(creditLabel, DEFAULTS.creditLabel);
  const amountToPay = breakdown ? (total ?? "") : subtotal;
  const checkoutWords = textOr(checkoutLabel, DEFAULTS.checkoutLabel);
  const buttonWords = showAmountOnButton !== false && amountToPay ? `${checkoutWords} · ${amountToPay}` : checkoutWords;
  const footnoteWords = textOr(footnote, DEFAULTS.footnote);
  const withNote = showFootnote !== false;
  const amountToPayStyle = text("body", { size: 17.5, weight: "700" }, amountTypography);
  const lineWords = text("body", { size: 12.25 });

  const bubbleColor = getThemeValue(footnoteBubbleColor);
  const tipLeft = infoIconMiddle === null ? 12 : Math.max(infoIconMiddle - TIP_SIZE / 2, 8);

  // The amount to pay's own row: its label with the ⓘ, and the amount. The bubble stands above the label.
  const payRow = (words: string, amount: string, style: object) => (
    <View style={style}>
      <View style={styles.labelWithInfo}>
        {withNote && noteShown ? (
          // A line with no height along the label's top, as wide as the bubble may be: the bubble stands
          // on it. A percentage (`bottom: "100%"` on the row) left it over the row on an iPhone (2026-10-08).
          <View pointerEvents="none" style={styles.bubbleStand}>
            <View style={[styles.bubble, { backgroundColor: bubbleColor, minWidth: tipLeft + TIP_SIZE + 12 }]}>
              <Text
                allowFontScaling={fontScaling}
                accessibilityLiveRegion="polite"
                style={[{ color: getThemeValue(footnoteBubbleTextColor) }, text("body", { size: 12.25, lineHeight: 17 })]}
              >
                {footnoteWords}
              </Text>
              <View style={[styles.bubbleTip, { left: tipLeft, backgroundColor: bubbleColor }]} />
            </View>
          </View>
        ) : null}
        <Text allowFontScaling={fontScaling} accessibilityLabel={`${words}, ${amount}`} style={[{ color: colors.label }, text("body", { size: 14 })]}>
          {words}
        </Text>
        {withNote ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={footnoteWords}
            accessibilityState={{ expanded: noteShown }}
            hitSlop={12}
            onPress={() => setNoteShown((shown) => !shown)}
            onLayout={(event) => setInfoIconMiddle(event.nativeEvent.layout.x + event.nativeEvent.layout.width / 2)}
            style={({ pressed }) => [styles.info, pressed && styles.pressed]}
          >
            <Ionicons name="information-circle-outline" size={17} color={colors.footnote} />
          </Pressable>
        ) : null}
      </View>
      <Text allowFontScaling={fontScaling} importantForAccessibility="no" accessibilityElementsHidden style={[{ color: colors.amount }, amountToPayStyle]}>
        {amount}
      </Text>
    </View>
  );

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
            {discount ? (
              // One line, so a long list of codes never pushes the amount off.
              <View accessible accessibilityLabel={`${discountWords}, ${takenOff(discount)}`} style={styles.line}>
                <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.lineLabel, { color: colors.label }, lineWords]}>
                  {discountWords}
                </Text>
                <Text allowFontScaling={fontScaling} style={[styles.lineAmount, { color: colors.discount }, text("body", { size: 12.25, weight: "600" })]}>
                  {takenOff(discount)}
                </Text>
              </View>
            ) : null}
            {credit ? (
              <View accessible accessibilityLabel={`${creditWords}, ${takenOff(credit)}`} style={styles.line}>
                <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.lineLabel, { color: colors.label }, lineWords]}>
                  {creditWords}
                </Text>
                <Text allowFontScaling={fontScaling} style={[styles.lineAmount, { color: colors.credit }, text("body", { size: 12.25, weight: "600" })]}>
                  {takenOff(credit)}
                </Text>
              </View>
            ) : null}
            {payRow(totalWords, total ?? "", [styles.totalLine, { borderTopColor: colors.border }])}
          </View>
        ) : (
          payRow(subtotalWords, subtotal, styles.subtotalLine)
        )}

        <View style={styles.buttonArea}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={buttonWords}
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
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.buttonText }, text("body", { size: 14, weight: "600" }, buttonTypography)]}>
                {buttonWords}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
      {dialog}
    </>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1 },
  subtotalLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14 },
  // Tighter than the single line: four lines at its padding would push the button down; the hairline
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
  labelWithInfo: { flexDirection: "row", alignItems: "center", gap: 4 },
  info: { padding: 2 },
  bubbleStand: { position: "absolute", left: 0, top: 0, width: BUBBLE_MAX_WIDTH, height: 0 },
  // Above the label, lined up with it; drawn over whatever sits there (the store credit row).
  bubble: { position: "absolute", left: 0, bottom: TIP_SIZE, maxWidth: BUBBLE_MAX_WIDTH, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  bubbleTip: { position: "absolute", bottom: -TIP_SIZE / 2, width: TIP_SIZE, height: TIP_SIZE, transform: [{ rotate: "45deg" }] },
  buttonArea: { paddingHorizontal: 16 },
  button: { alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  dimmed: { opacity: 0.6 },
  pressed: { opacity: 0.8 },
});

/** A `Money` as the shopper reads it ("$29.00"); null for none, or one whose amount isn't a number. */
function moneyText(money: Money | null | undefined): string | null {
  if (!money || typeof money.amount !== "string" || !Number.isFinite(Number(money.amount))) return null;
  return formatMoney(money);
}
