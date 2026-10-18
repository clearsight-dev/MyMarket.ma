import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TNumber, TShopifyCollectionList, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

/** The most cards drawn: they're laid out without recycling, so 15 at most (§6.4's list rule; the Live Layer field's `max`). */
const MAX_ITEMS = 15;

export interface CollectionsGrid01Props {
  llPath?: string;
  /** Hide the whole grid, heading and cards. Default: off. */
  hide?: TBoolean;
  /** The heading above the grid. Empty shows no heading. */
  title?: TText;
  /** Default: on. */
  showTitle?: TBoolean;
  /**
   * The cards, in order: collections the PM picked (the dashboard's collection list, 2026-10-18). A card
   * shows its `title` and `image`, which start as the collection's and the PM can change, and opens its
   * `handle`. A card without words or a handle is left out; one without an image shows a plain square.
   */
  items?: TShopifyCollectionList;
  /** Cards per row, 1–3 (default 2). Anything else: the default. */
  columns?: TNumber;

  /** Default: "colors.text". */
  titleColor?: TColor;
  /** Over the default: heading, size 16, semibold, centred. */
  titleTypography?: TTypography;
  /** Default: "colors.text". */
  labelColor?: TColor;
  /** Over the default: body, size 11.9, capitals spaced 1 apart. */
  labelTypography?: TTypography;
  /** The hairline round each card. Default: "colors.text". */
  borderColor?: TColor;
  /** Padding and margin of the grid. Default: 10 above, 7 below. */
  spacing?: TSpacing;

  onPress?: (collectionHandle: string) => void;
}

const DEFAULTS = { title: "", columns: 2 };

const SPACING: TSpacing = { marginTop: 10, paddingBottom: 7 };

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

/** Cards per row: 1, 2 or 3 (a publish may send "3"). Anything else is the default, not the nearest. */
function columnCount(requested: unknown): number {
  const asNumber = typeof requested === "string" && requested.trim() !== "" ? Number(requested) : requested;
  return asNumber === 1 || asNumber === 2 || asNumber === 3 ? asNumber : DEFAULTS.columns;
}

/**
 * A grid of collection cards: each a square photo, shown whole, over the collection's name in spaced
 * capitals, in a hairline frame, under an optional centred heading. A tap reports the card's
 * collection and the screen opens it. Used as a department landing (the Shop tab) and above a
 * department's products (a Home tab's shelves). A card without words or a collection is left out;
 * with no cards left the tile draws nothing, and so it does when a PM hides it (`hide`).
 */
export default function CollectionsGrid01({
  hide = false,
  title = DEFAULTS.title,
  showTitle = true,
  items = [],
  columns,
  titleColor = "colors.text",
  titleTypography,
  labelColor = "colors.text",
  labelTypography,
  borderColor = "colors.text",
  spacing,
  onPress,
}: CollectionsGrid01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // Only a PM's "on" hides it: a bad publish never takes the grid away.
  if (hide === true) return null;
  const cards = (Array.isArray(items) ? items : []).flatMap((item) => {
    const handle = typeof item?.handle === "string" ? item.handle.trim() : "";
    const words = typeof item?.title === "string" ? item.title.trim() : "";
    return handle && words ? [{ handle, words, imageUrl: typeof item.image === "string" && item.image ? item.image : null }] : [];
  }).slice(0, MAX_ITEMS);
  if (cards.length === 0) return null;

  const headingShown = showTitle && typeof title === "string" && !!title.trim();
  const perRow = columnCount(columns);
  const colors = {
    title: getThemeValue(titleColor),
    label: getThemeValue(labelColor),
    border: getThemeValue(borderColor),
    placeholder: getThemeValue("colors.surface"),
  };

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {headingShown ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[styles.title, { color: colors.title }, text("heading", { size: 16, weight: "600" }, titleTypography)]}
        >
          {title}
        </Text>
      ) : null}
      <View style={styles.grid}>
        {cards.map((card) => (
          <Pressable
            key={card.handle}
            accessibilityRole="link"
            accessibilityLabel={card.words}
            onPress={() => onPress?.(card.handle)}
            // Width by share, so nothing is measured: the grid is the screen's width.
            style={({ pressed }) => [styles.cell, { width: `${100 / perRow}%` }, pressed && styles.pressed]}
          >
            <View style={[styles.card, { borderColor: colors.border }]}>
              {card.imageUrl ? (
                <Image source={{ uri: card.imageUrl }} resizeMode="contain" style={styles.image} />
              ) : (
                <View style={[styles.image, { backgroundColor: colors.placeholder }]} />
              )}
              <Text
                allowFontScaling={fontScaling}
                numberOfLines={2}
                style={[styles.label, { color: colors.label }, text("body", { size: 11.9 }, labelTypography)]}
              >
                {card.words}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { textAlign: "center", paddingHorizontal: 14, paddingBottom: 10.5 },
  grid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 7 },
  cell: { padding: 3.5 },
  pressed: { opacity: 0.7 },
  card: { borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  image: { width: "100%", aspectRatio: 1 },
  label: {
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: 1,
    paddingVertical: 12.6,
    paddingHorizontal: 7,
  },
});
