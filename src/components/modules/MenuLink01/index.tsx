import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography, TUrl } from "@tiledev/types";
import { Pressable, StyleSheet, Text } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface MenuLink01Props {
  llPath?: string;
  label?: TText;
  /** Opened by the screen. Only `https://`, `http://`, `mailto:` and `tel:` links show. */
  url?: TUrl;
  /** An Ionicons name. An unknown name falls back to the default icon. */
  icon?: TText;
  showIcon?: TBoolean;
  showChevron?: TBoolean;
  /** The row's line: under it (`divided`), or all round it (`outlined`). */
  showDivider?: TBoolean;
  /** `divided` (the default): a line under the row. `outlined`: a 1pt border on all four sides. Both in `dividerColor`. */
  rowStyle?: TEnum<"divided" | "outlined">;

  /** Default: the theme's onBackground. */
  textColor?: TColor;
  /** Default: the theme's onBackground. */
  iconColor?: TColor;
  /** Default: light grey, #E2E2E2. */
  dividerColor?: TColor;
  /** The row's fill. Default: none. */
  rowColor?: TColor;
  /** The row's corner radius, 0–16 (default 0, square). */
  rowCornerRadius?: TNumber;
  labelTypography?: TTypography;
  /** Padding and margin of the row. Default: 18 above and below, 16 at the sides. */
  spacing?: TSpacing;

  onPress?: (url: string) => void;
}

const DEFAULTS = { label: "", url: "", icon: "document-text-outline" };

const SPACING: TSpacing = { paddingTop: 18, paddingRight: 16, paddingBottom: 18, paddingLeft: 16 };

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

const SAFE_URL = /^(https?:\/\/\S+|mailto:\S+|tel:[+\d][\d\s()-]*)$/i;

/**
 * One link row: an icon, its label, a chevron, over a divider or in an outlined box. Each link is its
 * own tile, so every one has its own text, link, icon and look. Renders nothing without a label or a
 * usable link: a row that promises a page and opens nothing is worse than no row.
 */
export default function MenuLink01({
  label = DEFAULTS.label,
  url = DEFAULTS.url,
  icon = DEFAULTS.icon,
  showIcon = true,
  showChevron = true,
  showDivider = true,
  rowStyle = "divided",
  textColor,
  iconColor,
  dividerColor,
  rowColor,
  rowCornerRadius,
  labelTypography,
  spacing,
  onPress,
}: MenuLink01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const href = typeof url === "string" ? url.trim() : "";
  if (!label || !SAFE_URL.test(href)) return null;
  const colors = {
    icon: getThemeValue(iconColor, "colors.onBackground"),
  };
  const iconName = (typeof icon === "string" && icon in Ionicons.glyphMap ? icon : DEFAULTS.icon) as IconName;
  const lineWidth = showDivider ? 1 : 0;
  const lineColor = getThemeValue(dividerColor, "#E2E2E2");

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={() => onPress?.(href)}
      style={({ pressed }) => [
        styles.row,
        {
          ...spacingStyle(spacing, SPACING),
          // An unknown style is `divided`.
          ...(rowStyle === "outlined"
            ? { borderWidth: lineWidth, borderColor: lineColor }
            : { borderBottomWidth: lineWidth, borderBottomColor: lineColor }),
          backgroundColor: getThemeValue(rowColor),
          borderRadius: clamp(rowCornerRadius, 0, 16, 0),
        },
        pressed && styles.pressed,
      ]}
    >
      {showIcon ? <Ionicons name={iconName} size={22} color={colors.icon} /> : null}
      <Text allowFontScaling={fontScaling} style={[styles.label, { color: getThemeValue(textColor, "colors.onBackground") }, text("body", { size: 14 }, labelTypography)]}>{label}</Text>
      {showChevron ? <Ionicons name="chevron-forward" size={20} color={colors.icon} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  label: { flex: 1 },
  pressed: { opacity: 0.6 },
});
