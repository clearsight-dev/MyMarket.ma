import { Ionicons } from "@expo/vector-icons";
import { formatMoney, type Money } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { I18nManager, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export type CustomerAccountRow = "orderHistory" | "storeCredit";

export interface CustomerAccountDetails01Props {
  llPath?: string;
  /**
   * The shopper's store-credit balance, from sdk-shopify's `useStoreCredit().balance`, formatted here for
   * the Store Credit pill ("$19.75"). None (null) while signed out, or when there's no balance to show:
   * no pill.
   */
  storeCredit?: Money | null;

  orderHistoryLabel?: TText;
  storeCreditLabel?: TText;
  /** Ionicons names. An unknown name falls back to the default icon. */
  orderHistoryIcon?: TText;
  storeCreditIcon?: TText;
  showOrderHistory?: TBoolean;
  /** For a store that doesn't offer store credit. */
  showStoreCredit?: TBoolean;
  /** The balance pill on the Store Credit row. */
  showStoreCreditBalance?: TBoolean;
  /** Each row's line: under it (`divided`), or all round it (`outlined`). */
  showDividers?: TBoolean;
  showChevrons?: TBoolean;
  /** The icon at the start of each row. */
  showIcons?: TBoolean;
  /** `divided` (the default): a line under each row. `outlined`: a 1pt border on all four sides. Both in `dividerColor`. */
  rowStyle?: TEnum<"divided" | "outlined">;

  /** Default: the theme's onBackground. */
  textColor?: TColor;
  /** Each row's icon and arrow. Default: the theme's onBackground. */
  iconColor?: TColor;
  /** Default: light grey, #E2E2E2. */
  dividerColor?: TColor;
  /** Each row's fill. Default: none. */
  rowColor?: TColor;
  /** Each row's corner radius, 0–16 (default 0, square). */
  rowCornerRadius?: TNumber;
  /** The pill's outline and words. Default: the theme's primary. */
  pillColor?: TColor;
  labelTypography?: TTypography;
  /** Padding and margin of each row. Default: 18 above and below, 16 at the sides. */
  rowSpacing?: TSpacing;

  onPressRow?: (row: CustomerAccountRow) => void;
}

const DEFAULTS = {
  orderHistoryLabel: "Order History",
  storeCreditLabel: "Store Credit",
  orderHistoryIcon: "cube-outline",
  storeCreditIcon: "wallet-outline",
};

const ROW_SPACING: TSpacing = { paddingTop: 18, paddingRight: 16, paddingBottom: 18, paddingLeft: 16 };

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

/** Money as the shop writes it ("$19.75"); empty for none, or for a value that isn't money. */
function moneyWords(money: Money | null | undefined): string {
  if (!money || typeof money !== "object" || typeof money.amount !== "string" || money.amount.trim() === "") return "";
  return Number.isFinite(Number(money.amount)) ? formatMoney(money) : "";
}

const icon = (name: unknown, fallback: string) =>
  (typeof name === "string" && name in Ionicons.glyphMap ? name : fallback) as IconName;

/**
 * The shopper's own rows: Order History and Store Credit (with its balance). Either can be hidden, and
 * a row without a label isn't drawn. With neither row drawn, the tile renders nothing. The screen passes
 * sdk-shopify's balance as it is; the tile formats it (2026-10-13, "Way 1").
 */
export default function CustomerAccountDetails01({
  storeCredit,
  orderHistoryLabel = DEFAULTS.orderHistoryLabel,
  storeCreditLabel = DEFAULTS.storeCreditLabel,
  orderHistoryIcon = DEFAULTS.orderHistoryIcon,
  storeCreditIcon = DEFAULTS.storeCreditIcon,
  showOrderHistory = true,
  showStoreCredit = true,
  showStoreCreditBalance = true,
  showDividers = true,
  showChevrons = true,
  showIcons = true,
  rowStyle = "divided",
  textColor,
  iconColor,
  dividerColor,
  rowColor,
  rowCornerRadius,
  pillColor,
  labelTypography,
  rowSpacing,
  onPressRow,
}: CustomerAccountDetails01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // A row without a label would be a blank row that can still be tapped, read out as just its balance.
  const orderHistoryRowVisible = showOrderHistory && !!orderHistoryLabel;
  const storeCreditRowVisible = showStoreCredit && !!storeCreditLabel;
  if (!orderHistoryRowVisible && !storeCreditRowVisible) return null;
  const colors = {
    text: getThemeValue(textColor, "colors.onBackground"),
    icon: getThemeValue(iconColor, "colors.onBackground"),
    pillBackground: getThemeValue(pillColor, "colors.primary"),
  };
  const lineWidth = showDividers ? 1 : 0;
  const lineColor = getThemeValue(dividerColor, "#E2E2E2");
  const rowLook = {
    ...spacingStyle(rowSpacing, ROW_SPACING),
    // An unknown style is `divided`.
    ...(rowStyle === "outlined"
      ? { borderWidth: lineWidth, borderColor: lineColor }
      : { borderBottomWidth: lineWidth, borderBottomColor: lineColor }),
    backgroundColor: getThemeValue(rowColor),
    borderRadius: clamp(rowCornerRadius, 0, 16, 0),
  };

  const row = (id: CustomerAccountRow, iconName: IconName, label: string, value?: string | null) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={() => onPressRow?.(id)}
      style={({ pressed }) => [styles.row, rowLook, pressed && styles.pressed]}
    >
      {showIcons ? <Ionicons name={iconName} size={22} color={colors.icon} /> : null}
      <Text allowFontScaling={fontScaling} style={[styles.label, { color: colors.text }, text("body", { size: 14 }, labelTypography)]}>{label}</Text>
      {value ? (
        <View style={[styles.pill, { borderColor: colors.pillBackground }]}>
          <Text allowFontScaling={fontScaling} style={[{ color: colors.pillBackground }, text("body", { size: 10.5 })]}>{value}</Text>
        </View>
      ) : null}
      {showChevrons ? <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={20} color={colors.icon} /> : null}
    </Pressable>
  );

  return (
    <View>
      {orderHistoryRowVisible ? row("orderHistory", icon(orderHistoryIcon, DEFAULTS.orderHistoryIcon), orderHistoryLabel) : null}
      {storeCreditRowVisible
        ? row("storeCredit", icon(storeCreditIcon, DEFAULTS.storeCreditIcon), storeCreditLabel, showStoreCreditBalance ? moneyWords(storeCredit) : null)
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  label: { flex: 1 },
  pill: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 3 },
  pressed: { opacity: 0.6 },
});
