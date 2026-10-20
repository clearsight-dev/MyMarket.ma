import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

/** One point: its icon, its words and an optional number. */
export interface IconListItem {
  /** An Ionicons name. Empty, or a name Ionicons doesn't have: the default icon. */
  icon?: TText;
  /** The point's words. A point without words is left out. */
  label?: TText;
  /** A number or short mark over the words in a card, before them in a line ("1", "01"). Empty: none. */
  number?: TText;
}

export interface IconList01Props {
  llPath?: string;
  /** The heading above the points. Empty shows no heading. */
  title?: TText;
  /** Default: on. */
  showTitle?: TBoolean;
  /** Default: centred. */
  titleAlign?: TEnum<"left" | "center">;
  /** The points, in order, at most 6. A point needs words; any other is left out. With none left the tile draws nothing. */
  items?: TList<IconListItem>;
  /**
   * `row` (the default): cards side by side, `columns` to a line, each its number, words and icon stacked
   * and centred. `list`: a line per point, its icon, number and words side by side. `roundedCards`: the
   * row's cards, drawn as the row (its look, rounded cards two to a line, is the layout's values).
   */
  layout?: TEnum<"row" | "list" | "roundedCards">;
  /** Cards to a line in the row: "2", "3" (default) or "4". More points wrap onto the next line, centred. */
  columns?: TEnum<"2" | "3" | "4">;
  /** `pill` (the default): round ends. `rounded`: corners of `cardRadius`. */
  cardShape?: TEnum<"pill" | "rounded">;
  /** A rounded card's corner radius, 0–24 (default 12). */
  cardRadius?: TNumber;
  /** Each card's fill. Default: "colors.brandSoft" in the row; none in the list. */
  cardColor?: TColor;
  /** 16–48 (default 28). */
  iconSize?: TNumber;
  /** Default: "colors.primary". */
  iconColor?: TColor;
  /** Default: "colors.primary". */
  numberColor?: TColor;
  /** The points' words. Default: "colors.text". */
  textColor?: TColor;
  /** Default: "colors.text". */
  titleColor?: TColor;
  /** Over the default: heading, size 18, semibold. */
  titleTypography?: TTypography;
  /** Over the default: body, size 14. */
  labelTypography?: TTypography;
  /** Over the default: heading, size 24, light. */
  numberTypography?: TTypography;
  /** Between cards or lines, 4–24 (default 12). */
  gap?: TNumber;
  /** Inside each card. Default: 24 above and below and 12 at the sides in the row; 12 above and below and 16 at the sides in the list. */
  cardSpacing?: TSpacing;
  /** Padding and margin round the tile. Default: 16 all round. */
  spacing?: TSpacing;
}

const DEFAULTS = { title: "", icon: "checkmark-circle-outline" as IconName, iconSize: 28, cardRadius: 12, gap: 12, maxItems: 6 };

const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 };
const ROW_CARD_SPACING: TSpacing = { paddingTop: 24, paddingRight: 12, paddingBottom: 24, paddingLeft: 12 };
const LIST_CARD_SPACING: TSpacing = { paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 16 };

/** Round ends: a radius past half the card's smaller side draws a pill on every platform. */
const PILL_RADIUS = 999;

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

/** A number in range, or the fallback when it isn't a number (a publish may send "2" or words). */
function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

/** Cards to a line: 2, 3 or 4 (a publish may send 4 or "4"). Anything else is the default, not the nearest. */
function columnCount(requested: unknown): number {
  const asNumber = typeof requested === "string" && requested.trim() !== "" ? Number(requested) : requested;
  return asNumber === 2 || asNumber === 3 || asNumber === 4 ? asNumber : 3;
}

/** Words the PM set, trimmed; anything else is none. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** A point the tile can draw: its words, its number and an icon Ionicons has. */
interface DrawablePoint {
  key: string;
  label: string;
  number: string;
  icon: IconName;
}

/** The points with words, in order, at most 6. A publish may send anything, so each is checked. */
function drawablePoints(items: unknown): DrawablePoint[] {
  if (!Array.isArray(items)) return [];
  const out: DrawablePoint[] = [];
  for (const item of items) {
    if (out.length === DEFAULTS.maxItems) break;
    if (!item || typeof item !== "object") continue;
    const { icon, label, number } = item as IconListItem;
    const words = wordsOf(label);
    if (!words) continue;
    const iconName = wordsOf(icon);
    out.push({
      key: `${out.length}-${words}`,
      label: words,
      number: wordsOf(number),
      icon: (iconName in Ionicons.glyphMap ? iconName : DEFAULTS.icon) as IconName,
    });
  }
  return out;
}

/**
 * A few short points, each an icon and its words, and a number if the PM gives one, under an optional
 * heading: a store's promises or reasons to buy. Side by side as cards (round-ended pills or rounded,
 * on a soft fill), two to four to a line, or one point per line. Each card is one element for screen
 * readers, its number and words. Nothing to tap. Without a point that has words it draws nothing.
 */
export default function IconList01({
  title = DEFAULTS.title,
  showTitle = true,
  titleAlign = "center",
  items,
  layout = "row",
  columns = "3",
  cardShape = "pill",
  cardRadius,
  cardColor,
  iconSize,
  iconColor = "colors.primary",
  numberColor = "colors.primary",
  textColor = "colors.text",
  titleColor = "colors.text",
  titleTypography,
  labelTypography,
  numberTypography,
  gap,
  cardSpacing,
  spacing,
}: IconList01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const [rowWidth, setRowWidth] = useState(0);

  const points = drawablePoints(items);
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (points.length === 0) return <EmptyTilePlaceholder tileName="IconList01" height={80} />;

  // Every layout but the list (`row`, `roundedCards`, or one off the list) is the row.
  const list = layout === "list";
  const heading = showTitle !== false ? wordsOf(title) : "";
  const between = numberInRange(gap, 4, 24, DEFAULTS.gap);
  const perLine = columnCount(columns);
  const outer = spacingStyle(spacing, SPACING);
  // Until the row has been measured, the screen less the tile's own sides.
  const width = rowWidth || screenWidth - Number(outer.paddingLeft ?? 0) - Number(outer.paddingRight ?? 0);
  // Rounded down, so a line of cards and its gaps never adds up to a hair more than the row.
  const cardWidth = Math.floor((width - between * (perLine - 1)) / perLine);
  const fill = typeof cardColor === "string" && cardColor.trim() ? cardColor : list ? null : "colors.brandSoft";
  const card = {
    backgroundColor: fill ? getThemeValue(fill) : undefined,
    borderRadius: cardShape === "rounded" ? numberInRange(cardRadius, 0, 24, DEFAULTS.cardRadius) : PILL_RADIUS,
    ...spacingStyle(cardSpacing, list ? LIST_CARD_SPACING : ROW_CARD_SPACING),
  };
  const colors = { icon: getThemeValue(iconColor), number: getThemeValue(numberColor), text: getThemeValue(textColor) };
  const size = numberInRange(iconSize, 16, 48, DEFAULTS.iconSize);

  const numberOf = (point: DrawablePoint) =>
    point.number ? (
      <Text allowFontScaling={fontScaling} style={[{ color: colors.number }, text("heading", { size: 24, weight: "300" }, numberTypography)]}>
        {point.number}
      </Text>
    ) : null;
  const wordsFor = (point: DrawablePoint) => (
    <Text
      allowFontScaling={fontScaling}
      style={[list ? styles.lineWords : styles.centred, { color: colors.text }, text("body", { size: 14 }, labelTypography)]}
    >
      {point.label}
    </Text>
  );
  const iconFor = (point: DrawablePoint) => <Ionicons name={point.icon} size={size} color={colors.icon} />;
  // One element for screen readers: the number and the words; the icon is decoration.
  const spokenAs = (point: DrawablePoint) => [point.number, point.label].filter(Boolean).join(", ");

  return (
    <View style={outer}>
      {heading ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[
            styles.heading,
            titleAlign === "left" ? null : styles.centred,
            { color: getThemeValue(titleColor) },
            text("heading", { size: 18, weight: "600" }, titleTypography),
          ]}
        >
          {heading}
        </Text>
      ) : null}
      {list ? (
        <View style={{ gap: between }}>
          {points.map((point) => (
            <View key={point.key} accessible accessibilityLabel={spokenAs(point)} style={[styles.line, card]}>
              {iconFor(point)}
              {numberOf(point)}
              {wordsFor(point)}
            </View>
          ))}
        </View>
      ) : (
        <View
          testID="icon-list-row"
          onLayout={(event: LayoutChangeEvent) => setRowWidth(Math.round(event.nativeEvent.layout.width))}
          style={[styles.row, { gap: between }]}
        >
          {points.map((point) => (
            <View key={point.key} accessible accessibilityLabel={spokenAs(point)} style={[styles.card, card, { width: cardWidth }]}>
              {numberOf(point)}
              {wordsFor(point)}
              {iconFor(point)}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { marginBottom: 16 },
  centred: { textAlign: "center" },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center" },
  card: { alignItems: "center", justifyContent: "space-between", gap: 10 },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  lineWords: { flex: 1 },
});
