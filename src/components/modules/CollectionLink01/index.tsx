import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TShopifyCollectionHandle, TSpacing, TText, TTypography } from "@tiledev/types";
import { I18nManager, Pressable, StyleSheet, Text } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

export interface CollectionLink01Props {
  llPath?: string;
  /** The row's text. Empty hides the row. */
  title?: TText;
  /** The collection the row opens, by its Shopify handle. Empty hides the row. */
  collectionHandle?: TShopifyCollectionHandle;
  /** Default: off (production's rows had no arrow). */
  showChevron?: TBoolean;
  /** Default: on. */
  showDivider?: TBoolean;

  /** Default: the theme's onBackground. */
  textColor?: TColor;
  /** Default: the theme's onBackground. */
  chevronColor?: TColor;
  /** Default: light grey, #E2E2E2. */
  dividerColor?: TColor;
  /** None by default: the screen's background shows through. */
  backgroundColor?: TColor;
  /** Over the default: body, size 18. */
  titleTypography?: TTypography;
  /** Lines the title may take, 1–3 (default 2). Anything else: the default. */
  titleMaxLines?: TNumber;
  /** Padding and margin of the row. Default: 22 above and below, 16 at the sides. */
  spacing?: TSpacing;

  onPress?: (collectionHandle: string) => void;
}

const DEFAULTS = { title: "", collectionHandle: "", titleMaxLines: 2 };

const SPACING: TSpacing = { paddingTop: 22, paddingRight: 16, paddingBottom: 22, paddingLeft: 16 };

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

/** The title's line limit: 1, 2 or 3 (a publish may send "3"). Anything else is the default, not the nearest. */
function titleLines(requested: unknown): number {
  const asNumber = typeof requested === "string" && requested.trim() !== "" ? Number(requested) : requested;
  return asNumber === 1 || asNumber === 2 || asNumber === 3 ? asNumber : DEFAULTS.titleMaxLines;
}

/**
 * One row of the Shop tab: a collection's title and, if the PM wants one, an arrow. Each collection
 * is its own tile, so every row has its own text and look. A tap reports the collection's handle and
 * the screen opens it. Renders nothing without a title or a handle: a row that opens nothing is
 * worse than no row.
 */
export default function CollectionLink01({
  title = DEFAULTS.title,
  collectionHandle = DEFAULTS.collectionHandle,
  showChevron = false,
  showDivider = true,
  textColor,
  chevronColor,
  dividerColor,
  backgroundColor,
  titleTypography,
  titleMaxLines,
  spacing,
  onPress,
}: CollectionLink01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const handle = typeof collectionHandle === "string" ? collectionHandle.trim() : "";
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (typeof title !== "string" || !title.trim() || !handle) return <EmptyTilePlaceholder tileName="CollectionLink01" height={52} message="Add its words and collection in the dashboard" />;

  const colors = {
    text: getThemeValue(textColor, "colors.onBackground"),
    chevron: getThemeValue(chevronColor, "colors.onBackground"),
    divider: getThemeValue(dividerColor, "#E2E2E2"),
    background: getThemeValue(backgroundColor),
  };

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={title}
      onPress={() => onPress?.(handle)}
      style={({ pressed }) => [
        styles.row,
        {
          ...spacingStyle(spacing, SPACING),
          backgroundColor: colors.background,
          borderBottomWidth: showDivider ? StyleSheet.hairlineWidth : 0,
          borderBottomColor: colors.divider,
        },
        pressed && styles.pressed,
      ]}
    >
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={titleLines(titleMaxLines)}
        style={[styles.title, { color: colors.text }, text("body", { size: 18 }, titleTypography)]}
      >
        {title}
      </Text>
      {showChevron ? <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={22} color={colors.chevron} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1 },
  pressed: { opacity: 0.6 },
});
