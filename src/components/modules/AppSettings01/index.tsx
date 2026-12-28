import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { I18nManager, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export type AppSettingsRow = "notificationHistory" | "notifications" | "accessibility";

export interface AppSettings01Props {
  llPath?: string;
  /** Whether push notifications are on, for the pill. `null` until it's known: no pill. */
  notificationsOn?: boolean | null;
  /** The pill's words. Cleared, they fall back to the defaults. */
  notificationsOnLabel?: TText;
  notificationsOffLabel?: TText;

  /** The row to the notifications the store has sent, drawn first. */
  notificationHistoryLabel?: TText;
  notificationsLabel?: TText;
  accessibilityLabel?: TText;
  /** Ionicons names. An unknown name falls back to the default icon. */
  notificationHistoryIcon?: TText;
  notificationsIcon?: TText;
  accessibilityIcon?: TText;
  /** Default: off. */
  showNotificationHistory?: TBoolean;
  showNotifications?: TBoolean;
  showAccessibility?: TBoolean;
  /** The Enabled/Disabled pill on the Notifications row. */
  showNotificationsStatus?: TBoolean;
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

  onPressRow?: (row: AppSettingsRow) => void;
}

const DEFAULTS = {
  notificationHistoryLabel: "Notification Center",
  notificationsLabel: "Notifications",
  notificationsOnLabel: "Enabled",
  notificationsOffLabel: "Disabled",
  accessibilityLabel: "Accessibility",
  notificationHistoryIcon: "notifications-outline",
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

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

const icon = (name: unknown, fallback: string) =>
  (typeof name === "string" && name in Ionicons.glyphMap ? name : fallback) as IconName;

/**
 * The app's own settings rows: Notification Center (off by default), Notifications (with its status)
 * and Accessibility. Each can be hidden, and a row without a label isn't drawn. With no row drawn, the
 * tile renders nothing.
 */
export default function AppSettings01({
  notificationsOn,
  notificationsOnLabel,
  notificationsOffLabel,
  notificationHistoryLabel = DEFAULTS.notificationHistoryLabel,
  notificationsLabel = DEFAULTS.notificationsLabel,
  accessibilityLabel = DEFAULTS.accessibilityLabel,
  notificationHistoryIcon = DEFAULTS.notificationHistoryIcon,
  notificationsIcon = DEFAULTS.notificationsIcon,
  accessibilityIcon = DEFAULTS.accessibilityIcon,
  showNotificationHistory = false,
  showNotifications = true,
  showAccessibility = true,
  showNotificationsStatus = true,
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
}: AppSettings01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // A row without a label would be a blank row that can still be tapped, read out as just its status.
  const notificationHistoryRowVisible = showNotificationHistory === true && !!notificationHistoryLabel;
  const notificationsRowVisible = showNotifications && !!notificationsLabel;
  const accessibilityRowVisible = showAccessibility && !!accessibilityLabel;
  if (!notificationHistoryRowVisible && !notificationsRowVisible && !accessibilityRowVisible) return null;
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

  const row = (id: AppSettingsRow, iconName: IconName, label: string, value?: string | null) => (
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

  const notificationsStatus =
    notificationsOn == null
      ? null
      : notificationsOn
        ? notificationsOnLabel || DEFAULTS.notificationsOnLabel
        : notificationsOffLabel || DEFAULTS.notificationsOffLabel;

  return (
    <View>
      {notificationHistoryRowVisible
        ? row("notificationHistory", icon(notificationHistoryIcon, DEFAULTS.notificationHistoryIcon), notificationHistoryLabel)
        : null}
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
