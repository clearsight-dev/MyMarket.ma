import { Ionicons } from "@expo/vector-icons";
import { formatMoney, type Money, type OrderDetails } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface OrderTotals01Props {
  llPath?: string;
  /** The order isn't loaded yet. Nothing renders. */
  hidden?: boolean;
  /**
   * The order's money, from sdk-shopify's `useOrder().order` (`OrderDetails`), formatted here with the
   * SDK's `formatMoney`. A row whose money is null is left out, so a zero-tax order has no Tax row.
   * - `itemCount`: how many units the order holds, "Subtotal · 3 items".
   * - `subtotal`; `totalDiscount`, drawn "-$10.00" with its `discountCodes` under it (none for an
   *   automatic discount); `totalShipping`, which says `freeShippingLabel` when it is zero; `totalTax`;
   *   `totalRefunded`, drawn "-$5.00".
   * - `totalPrice`, with its currency code beside it ("USD").
   *
   * None yet (null): nothing renders.
   */
  order?: Pick<
    OrderDetails,
    "itemCount" | "subtotal" | "totalDiscount" | "discountCodes" | "totalShipping" | "totalTax" | "totalRefunded" | "totalPrice"
  > | null;

  /** `{count}` becomes how many units. */
  subtotalLabel?: TText;
  /** For an order of one unit. */
  subtotalOneItemLabel?: TText;
  discountLabel?: TText;
  shippingLabel?: TText;
  freeShippingLabel?: TText;
  taxLabel?: TText;
  refundedLabel?: TText;
  totalLabel?: TText;
  /** Before the discount's amount on the savings line. */
  savingsLabel?: TText;

  /**
   * The "TOTAL SAVINGS" line under the total, in the accent colour. Off by default: it repeats the
   * Order discount row's amount, which production showed twice.
   */
  showSavings?: TBoolean;
  showDiscountCodes?: TBoolean;
  /** The line above the rows. */
  showDivider?: TBoolean;
  /** Every row's label and amount. Default: the theme's onBackground. */
  textColor?: TColor;
  /** The discount codes and the currency code. Default: grey, #707070. */
  detailsColor?: TColor;
  totalTypography?: TTypography;
  /** Default: a lighter grey, #ECECEC. */
  dividerColor?: TColor;
  /** The savings line. Default: the theme's primary. */
  savingsColor?: TColor;
  /** Default: white, #FFFFFF. */
  cardColor?: TColor;
  /** The card's corner radius, 0–24. */
  cardRadius?: TNumber;
  /**
   * Which of the card's corners are round. Default `bottom`: the totals carry on from the order's lines
   * (OrderLineItems01) above, as in production, where both sat in one card.
   */
  roundedCorners?: TEnum<"all" | "top" | "bottom" | "none">;
  /** Padding and margin of the card. Default: 16 at the sides and under the rows, 16 at the sides and 12 under the card. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  subtotalLabel: "Subtotal · {count} items",
  subtotalOneItemLabel: "Subtotal · 1 item",
  discountLabel: "Order discount",
  shippingLabel: "Shipping",
  freeShippingLabel: "Free",
  taxLabel: "Tax",
  refundedLabel: "Refunded",
  totalLabel: "Total",
  savingsLabel: "TOTAL SAVINGS",
};

const SPACING: TSpacing = { paddingRight: 16, paddingBottom: 16, paddingLeft: 16, marginRight: 16, marginBottom: 12, marginLeft: 16 };
const CORNERS = new Set(["all", "top", "bottom", "none"]);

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

/** Money as the shop writes it ("$58.00"); empty for none, or for a value that isn't money: no row. */
function moneyWords(money: Money | null | undefined): string {
  if (!money || typeof money !== "object" || typeof money.amount !== "string" || money.amount.trim() === "") return "";
  return Number.isFinite(Number(money.amount)) ? formatMoney(money) : "";
}

/** The card's corners: `radius` on the ones `rounded` names, square on the rest. */
function cornerStyle(rounded: unknown, radius: number) {
  const which = typeof rounded === "string" && CORNERS.has(rounded) ? rounded : "bottom";
  const top = which === "all" || which === "top" ? radius : 0;
  const bottom = which === "all" || which === "bottom" ? radius : 0;
  return { borderTopLeftRadius: top, borderTopRightRadius: top, borderBottomLeftRadius: bottom, borderBottomRightRadius: bottom };
}

/**
 * The money under an order's lines, in production's block: a line, then Subtotal with how many
 * items, the order's discount with its codes, Shipping, Tax, Refunded, and the total with its
 * currency. A row whose amount is missing is left out, so a zero-tax order has no Tax row. A screen
 * reader reads each row as one element: "Shipping, Free". The screen passes sdk-shopify's order as it
 * is; the tile formats the money (2026-10-13, "Way 1").
 */
export default function OrderTotals01({
  hidden = false,
  order,
  subtotalLabel,
  subtotalOneItemLabel,
  discountLabel,
  shippingLabel,
  freeShippingLabel,
  taxLabel,
  refundedLabel,
  totalLabel,
  savingsLabel,
  showSavings = false,
  showDiscountCodes = true,
  showDivider = true,
  textColor,
  detailsColor,
  totalTypography,
  dividerColor,
  savingsColor,
  cardColor,
  cardRadius,
  roundedCorners = "bottom",
  spacing,
}: OrderTotals01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // The order's figures as the rows show them. A value that isn't the right shape shows no row.
  const figures = order && typeof order === "object" ? order : null;
  const units = Math.round(clamp(figures?.itemCount ?? 0, 0, Number.MAX_SAFE_INTEGER, 0));
  const shipping = moneyWords(figures?.totalShipping);
  // Shipping that cost nothing (Shopify keeps the zero) is free.
  const shippingIsFree = shipping !== "" && Number(figures?.totalShipping?.amount) === 0;
  const shippingAmount = shippingIsFree ? textOr(freeShippingLabel, DEFAULTS.freeShippingLabel) : shipping;
  const discountAmount = moneyWords(figures?.totalDiscount);
  const refundedAmount = moneyWords(figures?.totalRefunded);
  const totalAmount = moneyWords(figures?.totalPrice);
  const currencyCode: unknown = figures?.totalPrice?.currencyCode;
  const currency = typeof currencyCode === "string" ? currencyCode : "";
  const discountCodes: unknown = figures?.discountCodes;
  const codes = showDiscountCodes !== false && Array.isArray(discountCodes) ? discountCodes.filter((code): code is string => typeof code === "string" && !!code) : [];

  const rows = [
    {
      key: "subtotal",
      label: units === 1 ? textOr(subtotalOneItemLabel, DEFAULTS.subtotalOneItemLabel) : textOr(subtotalLabel, DEFAULTS.subtotalLabel).split("{count}").join(String(units)),
      amount: moneyWords(figures?.subtotal),
    },
    { key: "discount", label: textOr(discountLabel, DEFAULTS.discountLabel), amount: discountAmount ? `-${discountAmount}` : "" },
    { key: "shipping", label: textOr(shippingLabel, DEFAULTS.shippingLabel), amount: shippingAmount },
    { key: "tax", label: textOr(taxLabel, DEFAULTS.taxLabel), amount: moneyWords(figures?.totalTax) },
    { key: "refunded", label: textOr(refundedLabel, DEFAULTS.refundedLabel), amount: refundedAmount ? `-${refundedAmount}` : "" },
  ].filter((row) => row.amount);
  const savingsShown = showSavings === true && !!discountAmount;

  if (hidden || (rows.length === 0 && !totalAmount)) return null;

  const colors = {
    text: getThemeValue(textColor, "colors.onBackground"),
    details: getThemeValue(detailsColor, "#707070"),
    savings: getThemeValue(savingsColor, "colors.primary"),
  };
  const money = text("body", { size: 14 });
  const totalStyle = text("body", { size: 17.5, weight: "700" }, totalTypography);
  const totalWords = textOr(totalLabel, DEFAULTS.totalLabel);
  const savingsWords = `${textOr(savingsLabel, DEFAULTS.savingsLabel)} ${discountAmount}`;

  return (
    <View
      style={[
        spacingStyle(spacing, SPACING),
        { backgroundColor: getThemeValue(cardColor, "#FFFFFF") },
        cornerStyle(roundedCorners, clamp(cardRadius, 0, 24, 16)),
      ]}
    >
      <View style={[styles.block, { borderTopWidth: showDivider !== false ? 1 : 0, borderTopColor: getThemeValue(dividerColor, "#ECECEC") }]}>
        {rows.map((row) => (
          <View key={row.key} accessible accessibilityLabel={[row.label, row.amount, ...(row.key === "discount" ? codes : [])].join(", ")} style={styles.row}>
            <View style={styles.amountRow}>
              <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, money]}>{row.label}</Text>
              <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, money]}>{row.amount}</Text>
            </View>
            {row.key === "discount"
              ? codes.map((code) => (
                  <View key={code} style={styles.code}>
                    <Ionicons name="pricetag-outline" size={14} color={colors.details} />
                    <Text allowFontScaling={fontScaling} style={[{ color: colors.details }, text("body", { size: 12.25 })]}>{code}</Text>
                  </View>
                ))
              : null}
          </View>
        ))}

        {totalAmount ? (
          <View accessible accessibilityLabel={[totalWords, currency, totalAmount].filter(Boolean).join(", ")} style={[styles.row, styles.amountRow]}>
            <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, totalStyle]}>{totalWords}</Text>
            <View style={styles.totalAmount}>
              {currency ? <Text allowFontScaling={fontScaling} style={[{ color: colors.details }, text("body", { size: 12.25 })]}>{currency}</Text> : null}
              <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, totalStyle]}>{totalAmount}</Text>
            </View>
          </View>
        ) : null}

        {savingsShown ? (
          <View accessible accessibilityLabel={savingsWords} style={styles.savings}>
            <Ionicons name="pricetags-outline" size={16} color={colors.savings} />
            <Text allowFontScaling={fontScaling} style={[{ color: colors.savings }, text("body", { size: 14, weight: "600" })]}>{savingsWords}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { paddingTop: 10 },
  row: { paddingVertical: 6 },
  amountRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  code: { marginTop: 2, flexDirection: "row", alignItems: "center", gap: 6 },
  totalAmount: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  savings: { flexDirection: "row", alignItems: "center", gap: 8 },
});
