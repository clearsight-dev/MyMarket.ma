import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import { formatMoney, type Money, type OrderLine } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

/** One line as its row draws it: built by `rowOf` from sdk-shopify's `OrderLine`, the money formatted. */
interface LineRow {
  /** The row's key: the variant (or the title) and the line's place, as two lines can be the same variant. */
  key: string;
  title: string;
  /** "S / Blush". Left out when empty, or when it is Shopify's placeholder, "Default Title". */
  variantTitle: string;
  quantity: number;
  imageUrl: string | null;
  /** One unit's price, formatted: "$10.00", drawn as "$10.00/ea". Empty: left out. */
  unitPrice: string;
  /** The line's total, formatted: "$20.00". Empty: left out. */
  total: string;
}

export interface OrderLineItems01Props {
  llPath?: string;
  /** The order isn't loaded yet. Nothing renders. */
  hidden?: boolean;
  /**
   * The order's lines, from sdk-shopify's `useOrder().order.lineItems` (`OrderLine`s), in the order to
   * show them. The tile formats the money (`formatMoney`): `unitPrice` as the price of one (left out
   * when null), `totalPrice` as the line's total.
   */
  lines?: TList<OrderLine>;

  /** `{price}` becomes one unit's price. */
  unitPriceLabel?: TText;
  /** For screen readers: the number on the photo. `{count}` becomes how many. */
  quantityLabel?: TText;

  showVariant?: TBoolean;
  showUnitPrice?: TBoolean;
  /** Default: white, #FFFFFF. */
  cardColor?: TColor;
  /** The card's corner radius, 0–24. */
  cardRadius?: TNumber;
  /**
   * Which of the card's corners are round. Default `top`: the order's totals (OrderTotals01) carry on
   * below as the card's bottom, as in production, where both sat in one card.
   */
  roundedCorners?: TEnum<"all" | "top" | "bottom" | "none">;
  /** Padding and margin of the card. Default: 16 inside and at the sides, none under it (the totals follow). */
  spacing?: TSpacing;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The variant and the price of one. Default: grey, #707070. */
  detailsColor?: TColor;
  /** Default: the theme's onBackground. */
  totalColor?: TColor;
  /** The photo's width and height, 48–96. */
  imageSize?: TNumber;
  /** The photo's corner radius, 0–48. */
  imageRadius?: TNumber;
  /** The quantity badge on the photo. Default: the theme's onBackground. */
  badgeColor?: TColor;
  /** Default: the theme's onPrimary. */
  badgeTextColor?: TColor;
}

const DEFAULTS = {
  unitPriceLabel: "{price}/ea",
  quantityLabel: "Quantity {count}",
};

/** Shopify's title for a product with no real options: never worth showing. */
const DEFAULT_VARIANT_TITLE = "Default Title";
const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16, marginRight: 16, marginLeft: 16 };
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

/** The card's corners: `radius` on the ones `rounded` names, square on the rest. */
function cornerStyle(rounded: unknown, radius: number) {
  const which = typeof rounded === "string" && CORNERS.has(rounded) ? rounded : "top";
  const top = which === "all" || which === "top" ? radius : 0;
  const bottom = which === "all" || which === "bottom" ? radius : 0;
  return { borderTopLeftRadius: top, borderTopRightRadius: top, borderBottomLeftRadius: bottom, borderBottomRightRadius: bottom };
}

/** Money as the shop writes it ("$29.00"); empty for none, or for a value that isn't money. */
function moneyWords(money: Money | null | undefined): string {
  if (!money || typeof money !== "object" || typeof money.amount !== "string" || money.amount.trim() === "") return "";
  return Number.isFinite(Number(money.amount)) ? formatMoney(money) : "";
}

/** Words from the SDK, or empty for a value that isn't words. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value : "");

/** A line as its row draws it; null for one that isn't a line at all (a bad value), which is skipped. */
function rowOf(line: OrderLine, index: number): LineRow | null {
  if (!line || typeof line !== "object") return null;
  const title = wordsOf(line.title);
  return {
    key: `${line.variantId ?? title}-${index}`,
    title,
    variantTitle: wordsOf(line.variantTitle),
    quantity: Number.isFinite(line.quantity) ? line.quantity : 0,
    imageUrl: typeof line.imageUrl === "string" && line.imageUrl ? line.imageUrl : null,
    unitPrice: moneyWords(line.unitPrice),
    total: moneyWords(line.totalPrice),
  };
}

/** An already-sized Shopify URL (`photo_660x.jpg`, from the SDK's imageTransform) is used as is. */
const SIZE_SUFFIX = /_\d*x\d*(@\dx)?(_crop_[a-z]+)?\.[a-z0-9]+(\?|$)/i;
function sized(url: string, width: number) {
  if (SIZE_SUFFIX.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}width=${width}`;
}

/**
 * The lines of an order, in production's card: each a photo with how many on its corner, the title,
 * the variant and the price of one, and the line's total on the right. A screen reader reads each
 * line as one element. It has no scroll of its own: it sits in the order page's ScrollView. The screen
 * passes sdk-shopify's lines as they are; the tile formats the money (2026-10-13, "Way 1").
 */
export default function OrderLineItems01({
  hidden = false,
  lines = [],
  unitPriceLabel,
  quantityLabel,
  showVariant = true,
  showUnitPrice = true,
  cardColor,
  cardRadius,
  roundedCorners = "top",
  spacing,
  titleColor,
  titleTypography,
  detailsColor,
  totalColor,
  imageSize,
  imageRadius,
  badgeColor,
  badgeTextColor,
}: OrderLineItems01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const rows = Array.isArray(lines) ? lines.map(rowOf).filter((row): row is LineRow => row !== null) : [];
  if (hidden || rows.length === 0) return null;

  const card = getThemeValue(cardColor, "#FFFFFF");
  const colors = {
    title: getThemeValue(titleColor, "colors.onBackground"),
    details: getThemeValue(detailsColor, "#707070"),
    total: getThemeValue(totalColor, "colors.onBackground"),
    photoBackground: "#F1F1F1",
    placeholder: "#B8B8B8",
    badge: getThemeValue(badgeColor, "colors.onBackground"),
    badgeText: getThemeValue(badgeTextColor, "colors.onPrimary"),
  };
  const size = Math.round(clamp(imageSize, 48, 96, 64));
  const photoRadius = clamp(imageRadius, 0, 48, 12);
  const unitPriceWords = textOr(unitPriceLabel, DEFAULTS.unitPriceLabel);
  const quantityWords = textOr(quantityLabel, DEFAULTS.quantityLabel);

  return (
    <View style={[styles.card, spacingStyle(spacing, SPACING), { backgroundColor: card }, cornerStyle(roundedCorners, clamp(cardRadius, 0, 24, 16))]}>
      {rows.map((row) => {
        const variant = showVariant !== false && row.variantTitle && row.variantTitle !== DEFAULT_VARIANT_TITLE ? row.variantTitle : "";
        const unitPrice = showUnitPrice !== false && row.unitPrice ? unitPriceWords.split("{price}").join(row.unitPrice) : "";
        const quantity = quantityWords.split("{count}").join(String(row.quantity));
        return (
          <View
            key={row.key}
            accessible
            accessibilityLabel={[row.title, variant, quantity, unitPrice, row.total].filter(Boolean).join(", ")}
            style={styles.row}
          >
            {/* Not clipped, so the badge can sit over the photo's corner; only the photo is rounded. */}
            <View style={{ width: size, height: size }}>
              <View style={[styles.photo, { backgroundColor: colors.photoBackground, borderRadius: photoRadius }]}>
                {row.imageUrl ? (
                  <Image source={{ uri: sized(row.imageUrl, size * 3) }} style={styles.fill} resizeMode="cover" transition={0} />
                ) : (
                  <View style={styles.placeholder}>
                    <Ionicons name="image-outline" size={22} color={colors.placeholder} />
                  </View>
                )}
              </View>
              {/* Ringed in the card's colour, so it reads as sitting on top of the photo. */}
              <View style={[styles.badge, { backgroundColor: colors.badge, borderColor: card }]}>
                <Text allowFontScaling={fontScaling} style={[{ color: colors.badgeText }, text("body", { size: 10.5, weight: "600" })]}>
                  {row.quantity}
                </Text>
              </View>
            </View>
            <View style={styles.words}>
              <Text allowFontScaling={fontScaling} style={[{ color: colors.title }, text("body", { size: 14 }, titleTypography)]}>
                {row.title}
              </Text>
              {variant ? (
                <Text allowFontScaling={fontScaling} style={[styles.detail, { color: colors.details }, text("body", { size: 12.25 })]}>{variant}</Text>
              ) : null}
              {unitPrice ? (
                <Text allowFontScaling={fontScaling} style={[styles.detail, { color: colors.details }, text("body", { size: 12.25 })]}>{unitPrice}</Text>
              ) : null}
            </View>
            {row.total ? (
              <Text allowFontScaling={fontScaling} style={[{ color: colors.total }, text("body", { size: 14 })]}>{row.total}</Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 16 },
  row: { flexDirection: "row", gap: 14 },
  photo: { flex: 1, overflow: "hidden" },
  fill: { flex: 1 },
  placeholder: { flex: 1, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    right: -6,
    top: -6,
    height: 22,
    minWidth: 22,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    borderWidth: 2,
    paddingHorizontal: 5,
  },
  words: { flex: 1 },
  detail: { marginTop: 2 },
});
