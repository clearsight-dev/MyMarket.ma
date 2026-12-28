import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TLink, TNumber, TSpacing, TText, TTypography, TUrl } from "@tiledev/types";
import { I18nManager, Pressable, StyleSheet, Text } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface MenuLink01Props {
  llPath?: string;
  label?: TText;
  /**
   * Where a tap goes (since 2026-10-27, the dashboard's link control): a collection, a product, a page or
   * one of the app's screens, each through its own callback below. A page may be `https://`, `http://`,
   * `mailto:` or `tel:`, as `url` could. Null, or nowhere to go: no row. Unset: `url`.
   */
  link?: TLink;
  /**
   * The page a tap opens while `link` is unset: what was published before `link` (no longer in the panel),
   * or the screen's own (the store's policy pages, from app.json). Only `https://`, `http://`, `mailto:`
   * and `tel:` links show.
   */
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

  /** A tap on a row that opens a page (or `url`): the screen opens it. */
  onPress?: (url: string) => void;
  /** A tap on a row that links a collection: the screen opens it, by its handle. */
  onOpenCollection?: (collectionHandle: string) => void;
  /** A tap on a row that links a product: the screen opens it, by its handle. */
  onOpenProduct?: (productHandle: string) => void;
  /** A tap on a row that links one of the app's screens: the screen opens it, by its name. */
  onOpenScreen?: (screen: string) => void;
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

const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * Where the row goes, its destination trimmed; null when it has nowhere to go: no link, an empty handle or
 * screen, or a page that isn't `https://`, `http://`, `mailto:` or `tel:`.
 */
function destinationOf(link: TLink | null | undefined): TLink | null {
  if (!link || typeof link !== "object") return null;
  if (link.type === "collection") return wordsOf(link.handle) ? { type: "collection", handle: wordsOf(link.handle) } : null;
  if (link.type === "product") return wordsOf(link.handle) ? { type: "product", handle: wordsOf(link.handle) } : null;
  if (link.type === "page") return SAFE_URL.test(wordsOf(link.url)) ? { type: "page", url: wordsOf(link.url) } : null;
  if (link.type === "screen") return wordsOf(link.screen) ? { type: "screen", screen: wordsOf(link.screen) } : null;
  return null;
}

/**
 * One link row: an icon, its label, a chevron, over a divider or in an outlined box. Each link is its
 * own tile, so every one has its own text, link, icon and look. A tap reports the row's `link` (a page, a
 * collection, a product or a screen) through the callback for its kind. Renders nothing without a label
 * or somewhere to go: a row that promises a page and opens nothing is worse than no row.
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
  link,
  onPress,
  onOpenCollection,
  onOpenProduct,
  onOpenScreen,
}: MenuLink01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // Where the row goes: its link, or, while it has none, `url` as a page.
  const goTo = destinationOf(link !== undefined ? link : { type: "page", url: wordsOf(url) });
  if (!label || !goTo) return <EmptyTilePlaceholder tileName="MenuLink01" height={56} message="Add its words and where it opens in the dashboard" />;
  const open = () => {
    if (goTo.type === "page") onPress?.(goTo.url);
    else if (goTo.type === "collection") onOpenCollection?.(goTo.handle);
    else if (goTo.type === "product") onOpenProduct?.(goTo.handle);
    else onOpenScreen?.(goTo.screen);
  };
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
      onPress={open}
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
      {showChevron ? <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={20} color={colors.icon} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  label: { flex: 1 },
  pressed: { opacity: 0.6 },
});
