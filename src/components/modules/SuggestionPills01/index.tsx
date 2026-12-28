import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TNumber, TShopifyResourceList, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

/** The most pills drawn: they're laid out without recycling, so 15 at most (§6.4's list rule; the Live Layer field's `max`). */
const MAX_ITEMS = 15;

export interface SuggestionPills01Props {
  llPath?: string;
  /** The heading above the pills. Empty shows no heading. */
  title?: TText;
  /** Default: on. */
  showTitle?: TBoolean;
  /** Default: off. */
  hide?: TBoolean;
  /**
   * `row` (the default): a sideways row that scrolls; `columns`: the pills wrap onto lines, `columns` to
   * a line, each in its share of the width (text links in two columns, as the old Text Collection Grid).
   * Three more designs draw as one of those, their look the layout's values: `outlinedRow` (outlined
   * round pills in the row), `blockRow` and `blockColumns` (the pills and their heading on a grey block,
   * in the row or in columns: the old Thin Collection Carousel and Text Collection Grid).
   */
  layout?: TEnum<"row" | "columns" | "outlinedRow" | "blockRow" | "blockColumns">;
  /** Pills to a line in the columns layout, 1–4 (default 2). Anything else: the default. */
  columns?: TNumber;
  /**
   * The pills, in order: collections and products the PM picked (the dashboard's list with both, since
   * 2026-10-18; collection pills saved before keep working, as their items are the same). A pill shows its
   * `title`, which starts as the collection's or product's name and the PM can change; a collection pill
   * opens its collection (`onPress`), a product pill its product (`onOpenProduct`). A pill without words or
   * a handle is left out. Pills have no picture: `image` is unused.
   */
  items?: TShopifyResourceList;
  /** The icon before each pill's words (Ionicons). Default: "trending-up". */
  icon?: TText;
  /** Default: on. */
  showIcon?: TBoolean;

  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  /** Over the default: heading, size 17.5, semibold. */
  titleTypography?: TTypography;
  /** Default: the theme's onBackground. */
  labelColor?: TColor;
  /** Over the default: body, size 17. */
  labelTypography?: TTypography;
  /** Default: the theme's onBackground. */
  iconColor?: TColor;
  /** Padding and margin of the section. Default: 16 above. */
  spacing?: TSpacing;
  /** The whole section's fill, heading included, inside its spacing's margins. Default: none ("transparent" is none too). */
  backgroundColor?: TColor;
  /** Each pill's fill. Default: none. */
  pillColor?: TColor;
  /** Each pill's outline, when it has one. Default: light grey, #E2E2E2. */
  pillBorderColor?: TColor;
  /** Each pill's outline: `0` (none, the default), `hairline` (one pixel) or `1` (1pt). */
  pillBorderWidth?: TEnum<"0" | "hairline" | "1">;
  /** 0–24 (default 0, square). */
  pillCornerRadius?: TNumber;
  /** Padding and margin of each pill. Default: 6 above and below, 8 at the sides. */
  pillSpacing?: TSpacing;
  /** Between the pills, 0–16 (default 0). */
  pillGap?: TNumber;
  /** The chosen pill's fill and outline. Default: the theme's onBackground. */
  selectedPillColor?: TColor;
  /** The chosen pill's words and icon. Default: the theme's background. */
  selectedLabelColor?: TColor;

  /** A collection pill's tap: `open` (the default) opens the collection, `search` searches for the pill's words. */
  pillTap?: TEnum<"open" | "search">;
  /** A pill's words to search for, when `pillTap` is `search`. */
  onSearch?: (words: string) => void;
  /** The collection on screen, by its handle: its pill is drawn chosen, and isn't a link. Default: none. */
  selectedHandle?: string;
  /** A collection pill's tap, with the collection's handle. */
  onPress?: (collectionHandle: string) => void;
  /**
   * A product pill's tap, with the product's handle: the screen opens the product. A word pill has no room
   * for Add to Cart, so it only opens the product (§6.2 rule 15's exceptions, 2026-10-18).
   */
  onOpenProduct?: (productHandle: string) => void;
}

const DEFAULTS = { title: "", icon: "trending-up", columns: 2 };

const SPACING: TSpacing = { marginTop: 16 };

const PILL_SPACING: TSpacing = { paddingTop: 6, paddingRight: 8, paddingBottom: 6, paddingLeft: 8 };

const PILL_BORDER_WIDTHS: Record<string, number> = { "0": 0, hairline: StyleSheet.hairlineWidth, "1": 1 };

/** A pill is at most this share of the screen; longer words end in "…". */
const PILL_MAX_WIDTH_FRACTION = 0.72;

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

/** Pills to a line: 1 to 4 (a publish may send "3"). Anything else is the default, not the nearest. */
function columnCount(requested: unknown): number {
  const asNumber = typeof requested === "string" && requested.trim() !== "" ? Number(requested) : requested;
  return asNumber === 1 || asNumber === 2 || asNumber === 3 || asNumber === 4 ? asNumber : DEFAULTS.columns;
}

/** A number from the Live Layer within its field's range; a word or nothing is the fallback. */
function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

/**
 * A sideways row of word pills under an optional heading, each with an icon before its words, as a
 * search page's "Shop by category" or "You might be interested in"; or the same pills in columns, wrapping
 * onto lines (`layout`). A tap reports the pill's collection (`onPress`) or product (`onOpenProduct`) and
 * the screen opens it. The whole section can sit on a colour of its own (`backgroundColor`). The pill of the collection on screen (`selectedHandle`) is drawn filled and isn't a
 * link. A pill without words or a handle is left out; with none left the tile draws nothing.
 */
export default function SuggestionPills01({
  title = DEFAULTS.title,
  showTitle = true,
  hide = false,
  layout = "row",
  columns,
  items = [],
  icon = DEFAULTS.icon,
  showIcon = true,
  titleColor,
  titleTypography,
  labelColor,
  labelTypography,
  iconColor,
  spacing,
  backgroundColor,
  pillColor,
  pillBorderColor,
  pillBorderWidth = "0",
  pillCornerRadius,
  pillSpacing,
  pillGap,
  selectedPillColor,
  selectedLabelColor,
  selectedHandle,
  pillTap = "open",
  onPress,
  onSearch,
  onOpenProduct,
}: SuggestionPills01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const pills = (Array.isArray(items) ? items : []).flatMap((item) => {
    const handle = typeof item?.handle === "string" ? item.handle.trim() : "";
    const words = typeof item?.title === "string" ? item.title.trim() : "";
    // Only a product is a product: anything else is a collection, as every pill was before products.
    const isProduct = item?.type === "product";
    return handle && words ? [{ handle, words, isProduct }] : [];
  }).slice(0, MAX_ITEMS);
  if (hide) return null;
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (pills.length === 0) return <EmptyTilePlaceholder tileName="SuggestionPills01" height={96} />;

  const headingShown = showTitle && typeof title === "string" && !!title.trim();
  const iconName = (typeof icon === "string" && icon.trim() ? icon.trim() : DEFAULTS.icon) as keyof typeof Ionicons.glyphMap;
  const colors = {
    title: getThemeValue(titleColor, "colors.onBackground"),
    label: getThemeValue(labelColor, "colors.onBackground"),
    icon: getThemeValue(iconColor, "colors.onBackground"),
    pill: getThemeValue(pillColor),
    section: getThemeValue(backgroundColor),
    pillBorder: getThemeValue(pillBorderColor, "#E2E2E2"),
    selectedPill: getThemeValue(selectedPillColor, "colors.onBackground"),
    selectedLabel: getThemeValue(selectedLabelColor, "colors.background"),
  };
  // "transparent", a layout's way of saying none, is none.
  const sectionFill = colors.section === "transparent" ? undefined : colors.section;
  const chosenHandle = typeof selectedHandle === "string" ? selectedHandle.trim() : "";
  const borderWidth = PILL_BORDER_WIDTHS[String(pillBorderWidth)] ?? 0;
  // The columns' layouts wrap; anything else (the row's layouts, a bad publish included) is the row.
  const inColumns = layout === "columns" || layout === "blockColumns";
  const gap = numberInRange(pillGap, 0, 16, 0);
  // Pills with a shape of their own start level with the heading; bare words are set in by their padding.
  const drawnPills = borderWidth > 0 || (!!colors.pill && colors.pill !== "transparent");
  const pillLook = [
    styles.pill,
    spacingStyle(pillSpacing, PILL_SPACING),
    {
      // In the row, a share of the screen; in columns, its own column.
      maxWidth: inColumns ? ("100%" as const) : Math.round(screenWidth * PILL_MAX_WIDTH_FRACTION),
      borderRadius: numberInRange(pillCornerRadius, 0, 24, 0),
      borderWidth,
    },
  ];

  /** A pill: a link to its collection or product, or the collection on screen, drawn chosen. */
  const pillElement = (pill: (typeof pills)[number]) => {
    // Only a collection's pill is the collection on screen.
    const chosen = !pill.isProduct && !!chosenHandle && pill.handle === chosenHandle;
    // A product and a collection may share a handle.
    const key = `${pill.isProduct ? "product" : "collection"}:${pill.handle}`;
    const searches = pillTap === "search" && !!onSearch && !pill.isProduct;
    const inside = (
      <>
        {showIcon ? <Ionicons name={iconName} size={16} color={chosen ? colors.selectedLabel : colors.icon} /> : null}
        {/* Shrinks only when the cap bites, so a pill is as wide as its words until then. */}
        <View style={styles.labelBox}>
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[{ color: chosen ? colors.selectedLabel : colors.label }, text("body", { size: 17 }, labelTypography)]}
          >
            {pill.words}
          </Text>
        </View>
      </>
    );
    // The collection on screen: filled, its outline the fill's colour so it keeps its size, and not a link.
    return chosen ? (
      <View
        key={key}
        accessible
        accessibilityLabel={pill.words}
        accessibilityState={{ selected: true }}
        style={[pillLook, { backgroundColor: colors.selectedPill, borderColor: colors.selectedPill }]}
      >
        {inside}
      </View>
    ) : (
      <Pressable
        key={key}
        accessibilityRole={searches ? "button" : "link"}
        accessibilityLabel={pill.words}
        onPress={() => (searches ? onSearch(pill.words) : pill.isProduct ? onOpenProduct?.(pill.handle) : onPress?.(pill.handle))}
        style={({ pressed }) => [
          pillLook,
          colors.pill ? { backgroundColor: colors.pill } : null,
          borderWidth ? { borderColor: colors.pillBorder } : null,
          pressed && styles.pressed,
        ]}
      >
        {inside}
      </Pressable>
    );
  };

  return (
    <View style={[spacingStyle(spacing, SPACING), sectionFill ? { backgroundColor: sectionFill } : null]}>
      {headingShown ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[styles.heading, { color: colors.title }, text("heading", { size: 17.5, weight: "600" }, titleTypography)]}
        >
          {title}
        </Text>
      ) : null}
      {inColumns ? (
        // The pills wrap onto lines, each in its share of the width; the gap is between lines and columns.
        <View style={[styles.columns, { rowGap: gap }]}>
          {pills.map((pill) => (
            <View key={`${pill.isProduct ? "product" : "collection"}:${pill.handle}`} style={[styles.cell, { width: `${100 / columnCount(columns)}%`, paddingRight: gap }]}>
              {pillElement(pill)}
            </View>
          ))}
        </View>
      ) : (
        // "handled": with the search field's keyboard up, the first tap opens the pill rather than only
        // closing the keyboard.
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.row, drawnPills && styles.rowOfShapes, { gap }]}
        >
          {pills.map(pillElement)}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: 16, paddingBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 6 },
  rowOfShapes: { paddingHorizontal: 16 },
  // The columns: the row's sides; each pill as wide as its words, at most its column.
  columns: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 12, paddingVertical: 6 },
  cell: { alignItems: "flex-start" },
  pill: { flexDirection: "row", alignItems: "center", gap: 4 },
  labelBox: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
});
