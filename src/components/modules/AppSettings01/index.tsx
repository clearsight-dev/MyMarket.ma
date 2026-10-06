import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export type AppSettingsRow = "notifications" | "accessibility";

export interface AppSettings01Props {
  llPath?: string;
  /** Whether push notifications are on, for the pill. `null` until it's known: no pill. */
  notificationsOn?: boolean | null;
  /** The pill's words. Cleared, they fall back to the defaults. */
  notificationsOnLabel?: TText;
  notificationsOffLabel?: TText;

  notificationsLabel?: TText;
  accessibilityLabel?: TText;
  /** Ionicons names. An unknown name falls back to the default icon. */
  notificationsIcon?: TText;
  accessibilityIcon?: TText;
  showNotifications?: TBoolean;
  showAccessibility?: TBoolean;
  /** The Enabled/Disabled pill on the Notifications row. */
  showNotificationsStatus?: TBoolean;
  showDividers?: TBoolean;
  showChevrons?: TBoolean;

  textColor?: TColor;
  iconColor?: TColor;
  dividerColor?: TColor;
  pillColor?: TColor;
  labelTypography?: TTypography;
  /** Padding and margin of each row. Default: 18 above and below, 16 at the sides. */
  rowSpacing?: TSpacing;

  onPressRow?: (row: AppSettingsRow) => void;
}

const DEFAULTS = {
  notificationsLabel: "Notifications",
  notificationsOnLabel: "Enabled",
  notificationsOffLabel: "Disabled",
  accessibilityLabel: "Accessibility",
  notificationsIcon: "notifications-outline",
  accessibilityIcon: "options-outline",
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
 * The app's own settings rows: Notifications (with its status) and Accessibility. Either can be hidden,
 * and a row without a label isn't drawn. With neither row drawn, the tile renders nothing.
 */
export default function AppSettings01({
  notificationsOn,
  notificationsOnLabel,
  notificationsOffLabel,
  notificationsLabel = DEFAULTS.notificationsLabel,
  accessibilityLabel = DEFAULTS.accessibilityLabel,
  notificationsIcon = DEFAULTS.notificationsIcon,
  accessibilityIcon = DEFAULTS.accessibilityIcon,
  showNotifications = true,
  showAccessibility = true,
  showNotificationsStatus = true,
  showDividers = true,
  showChevrons = true,
  textColor = "colors.text",
  iconColor = "colors.text",
  dividerColor = "colors.border",
  pillColor = "colors.primary",
  labelTypography,
  rowSpacing,
  onPressRow,
}: AppSettings01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // A row without a label would be a blank row that can still be tapped, read out as just its status.
  const notificationsRowVisible = showNotifications && !!notificationsLabel;
  const accessibilityRowVisible = showAccessibility && !!accessibilityLabel;
  if (!notificationsRowVisible && !accessibilityRowVisible) return null;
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

  const row = (id: AppSettingsRow, iconName: IconName, label: string, value?: string | null) => (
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

  const notificationsStatus =
    notificationsOn == null
      ? null
      : notificationsOn
        ? notificationsOnLabel || DEFAULTS.notificationsOnLabel
        : notificationsOffLabel || DEFAULTS.notificationsOffLabel;

  return (
    <View>
      {notificationsRowVisible
        ? row("notifications", icon(notificationsIcon, DEFAULTS.notificationsIcon), notificationsLabel, showNotificationsStatus ? notificationsStatus : null)
        : null}
      {accessibilityRowVisible ? row("accessibility", icon(accessibilityIcon, DEFAULTS.accessibilityIcon), accessibilityLabel) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  label: { flex: 1 },
  pill: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 3 },
  pressed: { opacity: 0.6 },
});
