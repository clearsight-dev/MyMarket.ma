import { formatMoney, type Money } from "@tiledev/sdk-shopify";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface PriceUnderTitleProps {
  /** The chosen variant's price (sdk-shopify's `selection.price.price`). One that can't be read draws nothing. */
  price?: Money | null;
  /** What it cost before the sale (`selection.price.compareAtPrice`); struck through only when it is above `price`. */
  compareAtPrice?: Money | null;
}

/** A `Money` as the shopper reads it (the shop's format); nothing for none, or an amount that isn't a number. */
function moneyText(money: Money | null | undefined): string {
  return money && typeof money === "object" && typeof money.amount === "string" && money.amount.trim() !== "" && Number.isFinite(Number(money.amount))
    ? formatMoney(money)
    : "";
}

/**
 * The selected variant's price right under the product's title, with the compare-at price struck through beside it
 * on a sale. Drawn by the Product screen when `product.tile2`'s `showPriceUnderTitle` is on (default off; fleet-lift-2
 * story 27, lifted from Paisley Grace `db18c8c`, which drew it always). A screen piece, not a Live Layer tile.
 */
export default function PriceUnderTitle({ price, compareAtPrice }: PriceUnderTitleProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const priceText = moneyText(price);
  if (!priceText) return null;
  const compareAtText =
    moneyText(compareAtPrice) && Number(compareAtPrice?.amount) > Number(price?.amount) ? moneyText(compareAtPrice) : "";
  return (
    <View style={styles.row} testID="price-under-title">
      <Text
        allowFontScaling={fontScaling}
        accessibilityLabel={`Price ${priceText}`}
        style={[{ color: getThemeValue("colors.onBackground") }, text("heading", { size: 16 })]}
      >
        {priceText}
      </Text>
      {compareAtText ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityLabel={`Was ${compareAtText}`}
          testID="price-under-title-compare-at"
          style={[styles.strike, { color: "#707070" }, text("body", { size: 14 })]}
        >
          {compareAtText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // In line with the title's 16 at the sides; a hair under it.
  row: { flexDirection: "row", alignItems: "baseline", gap: 8, paddingHorizontal: 16, paddingTop: 4 },
  strike: { textDecorationLine: "line-through" },
});
