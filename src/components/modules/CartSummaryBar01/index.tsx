import { Ionicons } from "@expo/vector-icons";
import { formatMoney, type CartAmountsDueNow, type Money } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TNumber, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { BillDetailsSheet, type BillRow } from "./BillDetailsSheet";
import { CoverageInfoSheet } from "./CoverageInfoSheet";

/** Which of the three subtitles a quoted coverage product gets; null draws none, so the row never promises what it doesn't carry. */
export type CoverageKind = "bundle" | "protection" | "returns" | null;

/** A quote the screen turned into what the row draws. The bar knows nothing of who quoted it. */
export interface CoverageOffer {
  kind: CoverageKind;
  price: Money;
  /** The coverage is already in `amounts` (the line is in the cart): the button's total doesn't add it again. */
  included?: boolean;
}

export interface CartSummaryBar01Props {
  llPath?: string;
  /** The screen is showing something else (the empty cart). The bar goes, and its Bill Details sheet with it. */
  hidden?: boolean;
  /**
   * What the cart costs now, from sdk-shopify's `useCartPage().amounts` (`cartAmountsDueNow`), formatted
   * here with the SDK's `formatMoney`: the subtotal; what the order discount took off (named by its codes)
   * and what the store credit took off, each its own row; and the total, shown only with one of them.
   * Without either, the subtotal alone.
   */
  amounts?: CartAmountsDueNow | null;
  /**
   * What the products' sale prices take off their old ones, over the whole cart (`amounts` starts from the sale
   * prices): with it, the total before any of it is struck beside the amount to pay, and `savingLabel` is under it.
   */
  saleSaving?: Money | null;
  /** Checkout is opening: a spinner in the button, and no second tap. */
  checkingOut?: boolean;
  /** Checkout can't open yet (a line is changing, or there's no checkout yet): the button is dimmed and off. */
  checkoutDisabled?: boolean;
  /**
   * Checkout is held back until the shopper does something (a line still needs their answers): the
   * button is off, as with `checkoutDisabled`, and `blockedMessage` says why under it.
   */
  checkoutBlocked?: boolean;
  /** How many items the cart holds: it fills `{count}` in `subtotalLabel`. */
  itemCount?: number;
  onCheckout?: () => void;
  /** The screen's bottom safe-area inset: room under the footnote (16 at least). */
  bottomInset?: number;

  /** Live Layer: offer coverage on this bar. The screen reads it, not the tile; off (or missing), the bar is the base's. */
  showCoverage?: TBoolean;
  /**
   * The offer, or none: with none the bar draws no row and the button is plain Checkout, exactly the base bar. An app's
   * screen feeds it (Whiskey Skies drives it from `@tiledev/sdk-redo` through a render-prop on the Cart screen); the bar
   * knows nothing of who quoted it.
   */
  coverage?: CoverageOffer | null;
  /** The primary button, while there is an offer. */
  onCheckoutWithCoverage?: () => void;
  /** The text link under the button, while there is an offer. */
  onContinueWithout?: () => void;
  /** The row's ⓘ. Without it, no ⓘ. */
  onCoverageInfo?: () => void;
  /** The ⓘ's sheet is open, while there is an offer. */
  coverageInfoVisible?: boolean;
  /** Its ✕, a tap on its backdrop, or Android's back. */
  onCloseCoverageInfo?: () => void;
  /** The store refused the coverage: `coverageRefusedMessage` under the button, and both stay on. */
  coverageRefused?: boolean;
  coverageTitle?: TText;
  /** The row's subtitle for the bundle: returns and protection. */
  coverageBundleSubtitle?: TText;
  /** The row's subtitle for protection alone. */
  coverageProtectionSubtitle?: TText;
  /** The row's subtitle for returns alone. */
  coverageReturnsSubtitle?: TText;
  /** The primary button's words: the total with coverage follows them. */
  coverageCheckoutLabel?: TText;
  continueWithoutLabel?: TText;
  /** The ⓘ's name for a screen reader. */
  coverageInfoLabel?: TText;
  coverageInfoTitle?: TText;
  /** The sheet's words, under the offer's subtitle. */
  coverageInfoBody?: TText;
  /** For screen readers: the sheet's ✕. */
  coverageInfoCloseLabel?: TText;
  coverageRefusedMessage?: TText;

  /** `{count}` becomes `itemCount`; without a count from the screen, the default words. */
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
  /**
   * `rows` (the default): the subtotal, or the breakdown line by line, on the bar. `totalWithDetails`:
   * `totalLabel` over a `detailsLabel` link at the left, the amount to pay at the right with the subtotal
   * struck under it while something came off; the link opens a sheet with the lines and `totalPayableLabel`.
   */
  summaryLayout?: TEnum<"rows" | "totalWithDetails">;
  /**
   * The total before what came off, struck through: beside the amount to pay in `rows` (with `saleSaving`), under it in
   * `totalWithDetails` (with any discount). Default on.
   */
  showStruckTotal?: TBoolean;
  /** `savingLabel` under the amount to pay, with `saleSaving`. Default on. */
  showSaving?: TBoolean;
  /** `{amount}` becomes what the sale prices and the discount take off together. */
  savingLabel?: TText;
  /** `savingLabel`. Default: green, #2E7D32. */
  savingColor?: TColor;
  /** `totalWithDetails`: the link that opens the sheet. */
  detailsLabel?: TText;
  /** The sheet's title. */
  detailsTitle?: TText;
  /** The sheet's last line: the amount to pay. */
  totalPayableLabel?: TText;
  /** For screen readers: the sheet's ✕. */
  detailsCloseLabel?: TText;
  checkoutLabel?: TText;
  /** The amount to pay on the button, after its words: "Checkout · $29.00". Default on. */
  showAmountOnButton?: TBoolean;
  /** For screen readers: the spinner while checkout opens. */
  checkingOutLabel?: TText;
  /** The note behind the ⓘ beside the amount to pay; a tap on the ⓘ shows it. */
  footnote?: TText;
  /** The ⓘ and its note. */
  showFootnote?: TBoolean;
  /** Under the button while checkout is held back (`checkoutBlocked`). Empty (the default): no words. */
  blockedMessage?: TText;

  /** Default: the theme's background. */
  backgroundColor?: TColor;
  /** The line along the bar's top, and the one above the total. Default: light grey, #E2E2E2. */
  borderColor?: TColor;
  /** "Subtotal", "Discount" and "Total". Default: grey, #707070. */
  labelColor?: TColor;
  /** The amounts. Default: the theme's onBackground. */
  amountColor?: TColor;
  /** The amount taken off. Default: ink, #111111. */
  discountColor?: TColor;
  /** The store credit taken off. Default: the theme's primary. */
  creditColor?: TColor;
  /** The ⓘ. Default: grey, #707070. */
  footnoteColor?: TColor;
  /** The note's bubble (default: the theme's onBackground), and its words (default: the theme's background). */
  footnoteBubbleColor?: TColor;
  footnoteBubbleTextColor?: TColor;
  /** The button's colour. Default: the theme's primary. */
  buttonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /**
   * The button while it can't be pressed (`checkoutDisabled`, `checkoutBlocked`). Neither set (the
   * default): the button's own colours, dimmed. Either set: no dimming, and the one left unset is the
   * button's own. A value that is no colour counts as unset.
   */
  disabledButtonColor?: TColor;
  disabledButtonTextColor?: TColor;
  /** `blockedMessage`. Default: red, #B3261E. */
  blockedMessageColor?: TColor;
  /** `totalWithDetails`: the link. Default: the theme's primary. */
  detailsColor?: TColor;
  /** The amount to pay: the subtotal alone, or the total under the breakdown. */
  amountTypography?: TTypography;
  buttonTypography?: TTypography;
  /** Button corner radius, 0–30. */
  buttonRadius?: TNumber;
  /** Button height, 44–60. */
  buttonHeight?: TNumber;
}

/** Production's words. */
const DEFAULTS = {
  subtotalLabel: "Subtotal",
  discountLabel: "Discount",
  discountWithCodesLabel: "Discount ({codes})",
  discountAmountLabel: "−{amount}",
  creditLabel: "Store Credit",
  totalLabel: "Total",
  savingLabel: "You save {amount}",
  checkoutLabel: "Checkout",
  checkingOutLabel: "Opening checkout",
  footnote: "Shipping and taxes calculated at checkout",
  detailsLabel: "View details",
  detailsTitle: "Bill Details",
  totalPayableLabel: "Total Payable",
  detailsCloseLabel: "Close bill details",
  coverageTitle: "Checkout+",
  coverageBundleSubtitle: "Free returns + package protection",
  coverageProtectionSubtitle: "Package protection on your order",
  coverageReturnsSubtitle: "Free returns",
  coverageCheckoutLabel: "Checkout+",
  continueWithoutLabel: "Continue without",
  coverageInfoLabel: "About this coverage",
  coverageInfoTitle: "About Checkout+",
  coverageInfoBody: "Checkout+ adds this coverage to your order for the price shown. It's your choice at every checkout: pay with it, or continue without.",
  coverageInfoCloseLabel: "Close",
  coverageRefusedMessage: "We couldn't add coverage to your order.",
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
 * The subtotal's words with `{count}` filled in by how many items the cart holds; the default words
 * when they need a count the screen didn't give, so the bar never shows a hole.
 */
function withCount(words: string, itemCount: unknown): string {
  if (!words.includes("{count}")) return words;
  return typeof itemCount === "number" && Number.isFinite(itemCount) && itemCount >= 0
    ? words.split("{count}").join(String(Math.round(itemCount)))
    : DEFAULTS.subtotalLabel;
}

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
 * few seconds, and a screen reader hears it as the ⓘ's name. Checkout dims while it can't open (or takes
 * the PM's disabled colours), says why under it while it is held back, and shows a spinner while it
 * opens. The other layout (2026-10-17) puts the total over a "View details" link that opens the Bill
 * Details sheet, part of this tile (§6.2 rule 13).
 *
 * With a `coverage` offer from the screen: a row above the button (title, the subtitle for the offer's kind, price,
 * an ⓘ when the screen gives one), the button becomes "<words> | <total with coverage>", and a text link under it
 * continues without. The ⓘ's sheet says what the offer is, and a refused line says so under the button. No offer,
 * the bar is the plain one.
 */
export default function CartSummaryBar01({
  hidden = false,
  amounts,
  saleSaving,
  checkingOut = false,
  checkoutDisabled = false,
  checkoutBlocked = false,
  itemCount,
  onCheckout,
  bottomInset = 0,
  coverage,
  onCheckoutWithCoverage,
  onContinueWithout,
  onCoverageInfo,
  coverageInfoVisible = false,
  onCloseCoverageInfo,
  coverageRefused = false,
  coverageTitle,
  coverageBundleSubtitle,
  coverageProtectionSubtitle,
  coverageReturnsSubtitle,
  coverageCheckoutLabel,
  continueWithoutLabel,
  coverageInfoLabel,
  coverageInfoTitle,
  coverageInfoBody,
  coverageInfoCloseLabel,
  coverageRefusedMessage,
  subtotalLabel,
  discountLabel,
  discountWithCodesLabel,
  discountAmountLabel,
  creditLabel,
  totalLabel,
  summaryLayout = "rows",
  showStruckTotal = true,
  showSaving = true,
  savingLabel,
  savingColor,
  detailsLabel,
  detailsTitle,
  totalPayableLabel,
  detailsCloseLabel,
  checkoutLabel,
  showAmountOnButton = true,
  checkingOutLabel,
  footnote,
  showFootnote = true,
  blockedMessage = "",
  backgroundColor,
  borderColor,
  labelColor,
  amountColor,
  discountColor,
  creditColor,
  footnoteColor,
  footnoteBubbleColor,
  footnoteBubbleTextColor,
  buttonColor,
  buttonTextColor,
  disabledButtonColor,
  disabledButtonTextColor,
  blockedMessageColor,
  detailsColor,
  amountTypography,
  buttonTypography,
  buttonRadius,
  buttonHeight,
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
  const [detailsOpen, setDetailsOpen] = useState(false);
  // Anything but the other layout (a bad publish included) is the rows.
  const withDetails = summaryLayout === "totalWithDetails";
  const blockedWords = checkoutBlocked === true && typeof blockedMessage === "string" ? blockedMessage.trim() : "";
  const blockedShown = !hidden && blockedWords !== "";

  // The sheet goes with the bar (the cart emptied), and opens again only from its link.
  useEffect(() => {
    if (hidden || !withDetails) setDetailsOpen(false);
  }, [hidden, withDetails]);

  // Why checkout is held back, when it appears. Android reads it through the live region; iOS gives the
  // alert role no meaning, so VoiceOver is told directly.
  useEffect(() => {
    if (blockedShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(blockedWords);
  }, [blockedShown, blockedWords]);

  // The note goes again by itself, as a tooltip does.
  useEffect(() => {
    if (!noteShown) return;
    const timer = setTimeout(() => setNoteShown(false), NOTE_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [noteShown]);

  if (hidden) return null;

  const colors = {
    border: getThemeValue(borderColor, "#E2E2E2"),
    label: getThemeValue(labelColor, "#707070"),
    amount: getThemeValue(amountColor, "colors.onBackground"),
    discount: getThemeValue(discountColor, "#111111"),
    credit: getThemeValue(creditColor, "colors.primary"),
    footnote: getThemeValue(footnoteColor, "#707070"),
    button: getThemeValue(buttonColor, "colors.primary"),
    buttonText: getThemeValue(buttonTextColor, "colors.onPrimary"),
  };
  // A total only with what took something off: a total with nothing between it and the subtotal
  // disagrees with it for no stated reason, and a discount with no total leaves the shopper to do the sum.
  const breakdown = (!!discount || !!credit) && !!total;
  const subtotalWords = withCount(textOr(subtotalLabel, DEFAULTS.subtotalLabel), itemCount);
  const totalWords = textOr(totalLabel, DEFAULTS.totalLabel);
  const codes = discountCodes.filter((code) => typeof code === "string" && code.trim() !== "").join(", ");
  const discountWords = codes
    ? textOr(discountWithCodesLabel, DEFAULTS.discountWithCodesLabel).split("{codes}").join(codes)
    : textOr(discountLabel, DEFAULTS.discountLabel);
  const takenOff = (amount: string | null | undefined) => textOr(discountAmountLabel, DEFAULTS.discountAmountLabel).split("{amount}").join(amount ?? "");
  const creditWords = textOr(creditLabel, DEFAULTS.creditLabel);
  const amountToPay = breakdown ? (total ?? "") : subtotal;
  // What it would all cost at the old prices with nothing off, and what the shopper saves (store credit is their own money).
  const offSale = moneyText(saleSaving) && Number(saleSaving?.amount) > 0 ? Number(saleSaving?.amount) : 0;
  const money = (amount: number) => moneyText({ amount: amount.toFixed(2), currencyCode: amounts?.subtotalNow?.currencyCode ?? saleSaving?.currencyCode ?? "" }) ?? "";
  const beforeAnyOff = offSale && subtotal ? money(Number(amounts?.subtotalNow?.amount) + offSale) : "";
  const savingWords =
    beforeAnyOff && showSaving !== false
      ? textOr(savingLabel, DEFAULTS.savingLabel).split("{amount}").join(money(offSale + (breakdown && discount ? Number(amounts?.orderDiscount?.amount) : 0)))
      : "";
  const checkoutWords = textOr(checkoutLabel, DEFAULTS.checkoutLabel);
  const plainButtonWords = showAmountOnButton !== false && amountToPay ? `${checkoutWords} · ${amountToPay}` : checkoutWords;
  // The offer: its price, and what the shopper pays with it, on the primary button.
  const coveragePrice = moneyText(coverage?.price);
  const offered = !!coverage && !!coveragePrice;
  const dueNow = breakdown ? amounts?.totalNow : amounts?.subtotalNow;
  const withCoverage = coverage?.included ? amountToPay : (moneyText(addMoney(dueNow, coverage?.price)) ?? amountToPay);
  const coverageWords = textOr(coverageCheckoutLabel, DEFAULTS.coverageCheckoutLabel);
  const buttonWords = offered ? (withCoverage ? `${coverageWords} | ${withCoverage}` : coverageWords) : plainButtonWords;
  const subtitles = {
    bundle: textOr(coverageBundleSubtitle, DEFAULTS.coverageBundleSubtitle),
    protection: textOr(coverageProtectionSubtitle, DEFAULTS.coverageProtectionSubtitle),
    returns: textOr(coverageReturnsSubtitle, DEFAULTS.coverageReturnsSubtitle),
  };
  const coverageSubtitle = coverage?.kind ? subtitles[coverage.kind] : "";
  const coverageTitleWords = textOr(coverageTitle, DEFAULTS.coverageTitle);
  const footnoteWords = textOr(footnote, DEFAULTS.footnote);
  const withNote = showFootnote !== false;
  const amountToPayStyle = text("body", { size: 17.5, weight: "700" }, amountTypography);
  const lineWords = text("body", { size: 12.25 });
  // The button while it can't be pressed: the PM's colours, or the button's own dimmed.
  const buttonOff = checkoutDisabled || checkoutBlocked === true;
  // Either set to a colour (getThemeValue draws nothing for a value that is none): no dimming.
  const disabledColors = buttonOff && (!!getThemeValue(disabledButtonColor) || !!getThemeValue(disabledButtonTextColor));
  const buttonFill = disabledColors ? getThemeValue(disabledButtonColor, colors.button) : colors.button;
  const buttonInk = disabledColors ? getThemeValue(disabledButtonTextColor, colors.buttonText) : colors.buttonText;

  const bubbleColor = getThemeValue(footnoteBubbleColor, "colors.onBackground");
  const tipLeft = infoIconMiddle === null ? 12 : Math.max(infoIconMiddle - TIP_SIZE / 2, 8);

  // The amount to pay's label with the ⓘ; the bubble stands above the label.
  const labelWithInfo = (words: string, amount: string, labelStyle: object) => (
    <View style={styles.labelWithInfo}>
      {withNote && noteShown ? (
        // A line with no height along the label's top, as wide as the bubble may be: the bubble stands
        // on it. A percentage (`bottom: "100%"` on the row) left it over the row on an iPhone (2026-10-08).
        <View pointerEvents="none" style={styles.bubbleStand}>
          <View style={[styles.bubble, { backgroundColor: bubbleColor, minWidth: tipLeft + TIP_SIZE + 12 }]}>
            <Text
              allowFontScaling={fontScaling}
              accessibilityLiveRegion="polite"
              style={[{ color: getThemeValue(footnoteBubbleTextColor, "colors.background") }, text("body", { size: 12.25, lineHeight: 17 })]}
            >
              {footnoteWords}
            </Text>
            <View style={[styles.bubbleTip, { left: tipLeft, backgroundColor: bubbleColor }]} />
          </View>
        </View>
      ) : null}
      <Text allowFontScaling={fontScaling} accessibilityLabel={`${words}, ${amount}`} style={[{ color: colors.label }, labelStyle]}>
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
  );
  // The amount, which a screen reader hears with its label.
  const amountShown = (amount: string) => (
    <Text allowFontScaling={fontScaling} importantForAccessibility="no" accessibilityElementsHidden style={[{ color: colors.amount }, amountToPayStyle]}>
      {amount}
    </Text>
  );
  const struckAmount = (amount: string, size: number) => (
    <Text
      allowFontScaling={fontScaling}
      importantForAccessibility="no"
      accessibilityElementsHidden
      style={[styles.struck, { color: colors.label }, text("body", { size })]}
    >
      {amount}
    </Text>
  );
  const savingLine = savingWords ? (
    <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(savingColor, "#2E7D32") }, text("body", { size: 12.25, weight: "600" })]}>
      {savingWords}
    </Text>
  ) : null;
  // The amount to pay's own row: its label with the ⓘ, and the amount; with sale prices, the old total before it and
  // the saving under it.
  const payRow = (words: string, amount: string, style: object) => (
    <View style={style}>
      {labelWithInfo(words, amount, text("body", { size: 14 }))}
      {beforeAnyOff ? (
        <View style={styles.amountColumn}>
          <View style={styles.amounts}>
            {showStruckTotal !== false ? struckAmount(beforeAnyOff, 14) : null}
            {amountShown(amount)}
          </View>
          {savingLine}
        </View>
      ) : (
        amountShown(amount)
      )}
    </View>
  );

  // The bar's lines, for the sheet: the subtotal, then what came off (only with a total, as on the bar).
  const billRows: BillRow[] = [
    { label: subtotalWords, amount: subtotal, amountColor: colors.amount },
    ...(breakdown && discount ? [{ label: discountWords, amount: takenOff(discount), amountColor: colors.discount }] : []),
    ...(breakdown && credit ? [{ label: creditWords, amount: takenOff(credit), amountColor: colors.credit }] : []),
  ];
  const detailsWords = textOr(detailsLabel, DEFAULTS.detailsLabel);
  // Under the amount to pay, what it was before something came off.
  const struckSubtotal = withDetails && showStruckTotal !== false ? beforeAnyOff || (breakdown ? subtotal : "") : "";

  return (
    <>
      <View
        style={[
          styles.bar,
          {
            backgroundColor: getThemeValue(backgroundColor, "colors.background"),
            borderTopColor: colors.border,
            paddingBottom: Math.max(clamp(bottomInset, 0, MAX_BOTTOM_INSET, 0), 16),
          },
        ]}
      >
        {withDetails ? (
          <View style={styles.detailsRow}>
            <View style={styles.detailsColumn}>
              {labelWithInfo(totalWords, amountToPay, text("body", { size: 14, weight: "700" }))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={detailsWords}
                hitSlop={8}
                onPress={() => setDetailsOpen(true)}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(detailsColor, "colors.primary") }, text("body", { size: 12.25 })]}>
                  {detailsWords}
                </Text>
              </Pressable>
            </View>
            <View style={styles.amountColumn}>
              {amountShown(amountToPay)}
              {struckSubtotal ? struckAmount(struckSubtotal, 11) : null}
              {savingLine}
            </View>
          </View>
        ) : breakdown ? (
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

        {offered ? (
          <View style={styles.coverageRow}>
            <View
              accessible
              accessibilityLabel={[coverageTitleWords, coverageSubtitle, coveragePrice].filter(Boolean).join(", ")}
              style={styles.coverageWords}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: colors.amount }, text("body", { size: 14, weight: "600" })]}>
                {coverageTitleWords}
              </Text>
              {coverageSubtitle ? (
                <Text allowFontScaling={fontScaling} style={[{ color: colors.label }, text("body", { size: 12.25 })]}>
                  {coverageSubtitle}
                </Text>
              ) : null}
            </View>
            {onCoverageInfo ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={textOr(coverageInfoLabel, DEFAULTS.coverageInfoLabel)}
                hitSlop={12}
                onPress={onCoverageInfo}
                style={({ pressed }) => [styles.info, pressed && styles.pressed]}
              >
                <Ionicons name="information-circle-outline" size={17} color={colors.footnote} />
              </Pressable>
            ) : null}
            <Text allowFontScaling={fontScaling} importantForAccessibility="no" accessibilityElementsHidden style={[{ color: colors.amount }, text("body", { size: 14, weight: "600" })]}>
              {coveragePrice}
            </Text>
          </View>
        ) : null}

        <View style={styles.buttonArea}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={buttonWords}
            accessibilityState={{ disabled: buttonOff || checkingOut, busy: checkingOut }}
            disabled={buttonOff || checkingOut}
            onPress={offered ? onCheckoutWithCoverage : onCheckout}
            style={({ pressed }) => [
              styles.button,
              {
                height: clamp(buttonHeight, 44, 60, 52),
                borderRadius: clamp(buttonRadius, 0, 30, 26),
                backgroundColor: buttonFill,
              },
              buttonOff && !disabledColors && styles.dimmed,
              pressed && styles.pressed,
            ]}
          >
            {checkingOut ? (
              <ActivityIndicator
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={textOr(checkingOutLabel, DEFAULTS.checkingOutLabel)}
                color={buttonInk}
              />
            ) : (
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: buttonInk }, text("body", { size: 17, weight: "600" }, buttonTypography)]}>
                {buttonWords}
              </Text>
            )}
          </Pressable>
          {offered ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={textOr(continueWithoutLabel, DEFAULTS.continueWithoutLabel)}
              accessibilityState={{ disabled: buttonOff || checkingOut }}
              disabled={buttonOff || checkingOut}
              hitSlop={8}
              onPress={onContinueWithout}
              style={({ pressed }) => [styles.continueWithout, pressed && styles.pressed]}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: colors.label, textDecorationLine: "underline" }, text("body", { size: 12.25 })]}>
                {textOr(continueWithoutLabel, DEFAULTS.continueWithoutLabel)}
              </Text>
            </Pressable>
          ) : null}
          {offered && coverageRefused ? (
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[styles.blockedMessage, { color: getThemeValue(blockedMessageColor, "#B3261E") }, text("body", { size: 14, lineHeight: 20 })]}
            >
              {textOr(coverageRefusedMessage, DEFAULTS.coverageRefusedMessage)}
            </Text>
          ) : null}
          {blockedShown ? (
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[styles.blockedMessage, { color: getThemeValue(blockedMessageColor, "#B3261E") }, text("body", { size: 14, lineHeight: 20 })]}
            >
              {blockedWords}
            </Text>
          ) : null}
        </View>
      </View>
      {withDetails ? (
        <BillDetailsSheet
          visible={detailsOpen}
          onClose={() => setDetailsOpen(false)}
          title={textOr(detailsTitle, DEFAULTS.detailsTitle)}
          closeLabel={textOr(detailsCloseLabel, DEFAULTS.detailsCloseLabel)}
          rows={billRows}
          payableLabel={textOr(totalPayableLabel, DEFAULTS.totalPayableLabel)}
          payableAmount={amountToPay}
          labelColor={colors.label}
          payableColor={colors.amount}
          bottomInset={clamp(bottomInset, 0, MAX_BOTTOM_INSET, 0)}
        />
      ) : null}
      {offered ? (
        <CoverageInfoSheet
          visible={coverageInfoVisible}
          onClose={onCloseCoverageInfo}
          title={textOr(coverageInfoTitle, DEFAULTS.coverageInfoTitle)}
          closeLabel={textOr(coverageInfoCloseLabel, DEFAULTS.coverageInfoCloseLabel)}
          subtitle={coverageSubtitle}
          body={textOr(coverageInfoBody, DEFAULTS.coverageInfoBody)}
          bottomInset={clamp(bottomInset, 0, MAX_BOTTOM_INSET, 0)}
        />
      ) : null}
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
  // The total over the link at the left, the amount over the struck subtotal at the right.
  detailsRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  detailsColumn: { flexShrink: 1, alignItems: "flex-start", gap: 2 },
  amountColumn: { flexShrink: 0, alignItems: "flex-end" },
  amounts: { flexDirection: "row", alignItems: "center", gap: 8 },
  struck: { textDecorationLine: "line-through" },
  coverageRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  coverageWords: { flex: 1 },
  buttonArea: { paddingHorizontal: 16 },
  continueWithout: { alignSelf: "center", marginTop: 10 },
  blockedMessage: { marginTop: 8, textAlign: "center" },
  button: { alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  dimmed: { opacity: 0.6 },
  pressed: { opacity: 0.8 },
});

/** Two `Money`s of one currency, added in cents; null when either is missing, isn't a number, or the currencies differ. */
function addMoney(a: Money | null | undefined, b: Money | null | undefined): Money | null {
  if (!a || !b || a.currencyCode !== b.currencyCode) return null;
  const cents = Math.round(Number(a.amount) * 100) + Math.round(Number(b.amount) * 100);
  return Number.isFinite(cents) ? { amount: (cents / 100).toFixed(2), currencyCode: a.currencyCode } : null;
}

/** A `Money` as the shopper reads it ("$29.00"); null for none, or one whose amount isn't a number. */
function moneyText(money: Money | null | undefined): string | null {
  if (!money || typeof money.amount !== "string" || !Number.isFinite(Number(money.amount))) return null;
  return formatMoney(money);
}
