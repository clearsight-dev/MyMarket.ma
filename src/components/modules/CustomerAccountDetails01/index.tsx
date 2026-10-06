import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export type CustomerAccountRow = "orderHistory" | "storeCredit";

export interface CustomerAccountDetails01Props {
  llPath?: string;
  /** The Store Credit pill, already formatted ("$19.75"). None while signed out. */
  storeCreditValue?: string | null;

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
  showDividers?: TBoolean;
  showChevrons?: TBoolean;

  textColor?: TColor;
  iconColor?: TColor;
  dividerColor?: TColor;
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
const icon = (name: unknown, fallback: string) =>
  (typeof name === "string" && name in Ionicons.glyphMap ? name : fallback) as IconName;

/**
 * The shopper's own rows: Order History and Store Credit (with its balance). Either can be hidden, and
 * a row without a label isn't drawn. With neither row drawn, the tile renders nothing.
 */
export default function CustomerAccountDetails01({
  storeCreditValue,
  orderHistoryLabel = DEFAULTS.orderHistoryLabel,
  storeCreditLabel = DEFAULTS.storeCreditLabel,
  orderHistoryIcon = DEFAULTS.orderHistoryIcon,
  storeCreditIcon = DEFAULTS.storeCreditIcon,
  showOrderHistory = true,
  showStoreCredit = true,
  showStoreCreditBalance = true,
  showDividers = true,
  showChevrons = true,
  textColor = "colors.text",
  iconColor = "colors.text",
  dividerColor = "colors.border",
  pillColor = "colors.primary",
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
    text: getThemeValue(textColor),
    icon: getThemeValue(iconColor),
    pillBackground: getThemeValue(pillColor),
  };
  const rowStyle = {
    ...spacingStyle(rowSpacing, ROW_SPACING),
    borderBottomWidth: showDividers ? 1 : 0,
    borderBottomColor: getThemeValue(dividerColor),
  };

  const row = (id: CustomerAccountRow, iconName: IconName, label: string, value?: string | null) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={() => onPressRow?.(id)}
      style={({ pressed }) => [styles.row, rowStyle, pressed && styles.pressed]}
    >
      <Ionicons name={iconName} size={22} color={colors.icon} />
      <Text allowFontScaling={fontScaling} style={[styles.label, { color: colors.text }, text("body", { size: 14 }, labelTypography)]}>{label}</Text>
      {value ? (
        <View style={[styles.pill, { borderColor: colors.pillBackground }]}>
          <Text allowFontScaling={fontScaling} style={[{ color: colors.pillBackground }, text("body", { size: 10.5 })]}>{value}</Text>
        </View>
      ) : null}
      {showChevrons ? <Ionicons name="chevron-forward" size={20} color={colors.icon} /> : null}
    </Pressable>
  );

  return (
    <View>
      {orderHistoryRowVisible ? row("orderHistory", icon(orderHistoryIcon, DEFAULTS.orderHistoryIcon), orderHistoryLabel) : null}
      {storeCreditRowVisible
        ? row("storeCredit", icon(storeCreditIcon, DEFAULTS.storeCreditIcon), storeCreditLabel, showStoreCreditBalance ? storeCreditValue : null)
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
