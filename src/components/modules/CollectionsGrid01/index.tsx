import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TNumber, TShopifyCollectionList, TSpacing, TText, TTypography } from "@tiledev/types";
import type { ReactElement } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type ImageStyle, type StyleProp, type ViewStyle } from "react-native";
import { useTheme, withAlpha } from "@/core/providers";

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
  /** A line under the heading. Empty (the default) shows none. */
  subtitle?: TText;
  /**
   * The cards, in order: collections the PM picked (the dashboard's collection list, 2026-10-18). A card
   * shows its `title` and `image`, which start as the collection's and the PM can change, and opens its
   * `handle`. A card without words or a handle is left out; one without an image shows a plain square.
   */
  items?: TShopifyCollectionList;
  /**
   * `grid` (the default): rows of `columns` square cards; `row`: a sideways row of round photos, each with
   * its name in a see-through pill (CollectionsCarousel01's look); `staggered`: two columns whose photos
   * are by turns 3:4 and square; `bento`: blocks of three, two short cards stacked beside a tall one.
   */
  layout?: TEnum<"grid" | "row" | "staggered" | "bento">;
  /** Cards per row in the grid, 1–3 (default 2). Anything else: the default. */
  columns?: TNumber;
  /** Each round photo's width in the row, 80–160 (default 125). */
  circleSize?: TNumber;
  /** The name on a coloured bar across the photo's foot, not under it (every layout but the row). Default: off. */
  nameOnBar?: TBoolean;
  /** The bar behind the name. Default: "colors.primary". */
  nameBarColor?: TColor;

  /** Default: "colors.text". */
  titleColor?: TColor;
  /** Over the default: heading, size 16, semibold, centred (in the row: size 18, at the left). */
  titleTypography?: TTypography;
  /** Default: "colors.muted". */
  subtitleColor?: TColor;
  /** Over the default: body, size 13, centred (in the row: at the left). */
  subtitleTypography?: TTypography;
  /** Default: "colors.text"; on the row's pills "colors.background", on a bar "colors.onPrimary". */
  labelColor?: TColor;
  /** Over the default: body, size 11.9, capitals spaced 1 apart (in the row: size 12, as written). */
  labelTypography?: TTypography;
  /** The pill behind a name in the row. Default: "colors.text" at 29%, so the photo shows through. */
  pillColor?: TColor;
  /** The hairline round each card. Default: "colors.text". */
  borderColor?: TColor;
  /** Padding and margin of the grid. Default: 10 above, 7 below (the row: 16 above, below and at the left). */
  spacing?: TSpacing;

  onPress?: (collectionHandle: string) => void;
}

const DEFAULTS = { title: "", columns: 2, circleSize: 125 };

const SPACING: TSpacing = { marginTop: 10, paddingBottom: 7 };
/** The row's own, as CollectionsCarousel01 has them. */
const ROW_SPACING: TSpacing = { paddingTop: 16, paddingBottom: 16, paddingLeft: 16 };

/** A photo's shape (its width over its height) in the staggered grid: by turns taller, then square. */
const TALL_PHOTO = 3 / 4;
/** The one card left over after the bento's blocks of three: a wide photo. */
const WIDE_PHOTO = 2;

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

/** A circle's width: 80–160, a number or a number in words; anything else is the default. */
function circleWidth(requested: unknown): number {
  const asNumber = typeof requested === "string" && requested.trim() !== "" ? Number(requested) : requested;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(160, Math.max(80, asNumber)) : DEFAULTS.circleSize;
}

/** A photo's shape and size: drawn by the photo, or by the plain square in its place. */
type PhotoShape = StyleProp<ImageStyle & ViewStyle>;

interface CollectionCard {
  handle: string;
  words: string;
  imageUrl: string | null;
}

/**
 * Collection cards under an optional centred heading and a line under it. A tap reports the card's
 * collection and the screen opens it. Its layouts: a grid of square cards, each a whole photo over the
 * collection's name in spaced capitals, in a hairline frame (the default; the Shop tab's landing, a Home
 * tab's shelves); a sideways row of round photos with the name in a see-through pill (CollectionsCarousel01's
 * look, which it replaces in the Tile Store); a staggered grid of two columns; and bento blocks, a tall
 * card beside two short ones. The name can sit on a coloured bar across the photo's foot. A card without
 * words or a collection is left out; with no cards left the tile draws nothing, and so it does when a PM
 * hides it (`hide`).
 */
export default function CollectionsGrid01({
  hide = false,
  title = DEFAULTS.title,
  showTitle = true,
  subtitle,
  items = [],
  layout = "grid",
  columns,
  circleSize,
  nameOnBar = false,
  nameBarColor = "colors.primary",
  titleColor = "colors.text",
  titleTypography,
  subtitleColor = "colors.muted",
  subtitleTypography,
  labelColor,
  labelTypography,
  pillColor,
  borderColor = "colors.text",
  spacing,
  onPress,
}: CollectionsGrid01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // Only a PM's "on" hides it: a bad publish never takes the grid away.
  if (hide === true) return null;
  const cards: CollectionCard[] = (Array.isArray(items) ? items : []).flatMap((item) => {
    const handle = typeof item?.handle === "string" ? item.handle.trim() : "";
    const words = typeof item?.title === "string" ? item.title.trim() : "";
    return handle && words ? [{ handle, words, imageUrl: typeof item.image === "string" && item.image ? item.image : null }] : [];
  }).slice(0, MAX_ITEMS);
  if (cards.length === 0) return null;

  // Anything off the list (a bad publish included) is the grid.
  const inRow = layout === "row";
  const staggered = layout === "staggered";
  const bento = layout === "bento";
  // Only a PM's "on" puts the name on a bar; the row's circles have their pill.
  const barUnderName = nameOnBar === true && !inRow;
  const headingShown = showTitle && typeof title === "string" && !!title.trim();
  const subtitleShown = typeof subtitle === "string" && !!subtitle.trim();
  const perRow = columnCount(columns);
  const colors = {
    title: getThemeValue(titleColor),
    subtitle: getThemeValue(subtitleColor),
    label: getThemeValue(labelColor ?? (inRow ? "colors.background" : barUnderName ? "colors.onPrimary" : "colors.text")),
    border: getThemeValue(borderColor),
    placeholder: getThemeValue("colors.surface"),
    pill: pillColor ? getThemeValue(pillColor) : withAlpha(getThemeValue("colors.text"), 0.29),
    nameBar: getThemeValue(nameBarColor),
  };

  const heading = headingShown ? (
    <Text
      allowFontScaling={fontScaling}
      accessibilityRole="header"
      style={[
        inRow ? styles.rowTitle : styles.title,
        subtitleShown && (inRow ? styles.rowTitleOverSubtitle : styles.titleOverSubtitle),
        { color: colors.title },
        inRow
          ? text("heading", { size: 18, weight: "600", lineHeight: 27 }, titleTypography)
          : text("heading", { size: 16, weight: "600" }, titleTypography),
      ]}
    >
      {title}
    </Text>
  ) : null;
  const line = subtitleShown ? (
    <Text
      allowFontScaling={fontScaling}
      style={[inRow ? styles.rowSubtitle : styles.subtitle, { color: colors.subtitle }, text("body", { size: 13 }, subtitleTypography)]}
    >
      {subtitle}
    </Text>
  ) : null;

  /** A card's link: a tap reports its collection. Its place in the layout is the caller's. */
  const link = (card: CollectionCard, place: StyleProp<ViewStyle>, face: ReactElement) => (
    <Pressable
      key={card.handle}
      accessibilityRole="link"
      accessibilityLabel={card.words}
      onPress={() => onPress?.(card.handle)}
      style={({ pressed }) => [place, pressed && styles.pressed]}
    >
      {face}
    </Pressable>
  );

  /**
   * A card's frame: its photo (whole in the grid, filling its shape elsewhere) over its name, or with the
   * name on a bar across the photo's foot. `fillsPlace`: the frame and the photo take the card's height
   * (the bento's tall card).
   */
  const cardFace = (card: CollectionCard, photoShape: PhotoShape, fit: "contain" | "cover", fillsPlace = false) => (
    <View style={[styles.card, { borderColor: colors.border }, fillsPlace && styles.fill]}>
      {card.imageUrl ? (
        <Image source={{ uri: card.imageUrl }} resizeMode={fit} style={photoShape} />
      ) : (
        <View style={[photoShape, { backgroundColor: colors.placeholder }]} />
      )}
      {barUnderName ? (
        <View style={[styles.nameBar, { backgroundColor: colors.nameBar }]}>
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            style={[styles.label, styles.labelOnBar, { color: colors.label }, text("body", { size: 11.9 }, labelTypography)]}
          >
            {card.words}
          </Text>
        </View>
      ) : (
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={2}
          style={[styles.label, { color: colors.label }, text("body", { size: 11.9 }, labelTypography)]}
        >
          {card.words}
        </Text>
      )}
    </View>
  );

  let body: ReactElement;
  if (inRow) {
    // CollectionsCarousel01's row: round photos, each name in a see-through pill.
    const size = circleWidth(circleSize);
    body = (
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {cards.map((card) => (
          <Pressable
            key={card.handle}
            accessibilityRole="link"
            accessibilityLabel={card.words}
            onPress={() => onPress?.(card.handle)}
            style={({ pressed }) => [
              styles.circle,
              { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.placeholder },
              pressed && styles.pressed,
            ]}
          >
            {card.imageUrl ? <Image source={{ uri: card.imageUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
            {/* Its own box, so the pill's 90% is of the circle, not of the words. */}
            <View style={styles.pillHolder}>
              <View style={[styles.pill, { backgroundColor: colors.pill }]}>
                <Text
                  allowFontScaling={fontScaling}
                  numberOfLines={2}
                  style={[styles.rowLabel, { color: colors.label }, text("body", { size: 12, lineHeight: 18 }, labelTypography)]}
                >
                  {card.words}
                </Text>
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    );
  } else if (staggered) {
    // Two columns, the cards taking turns: the left column's first photo is the taller and the right
    // column's square, then each column swaps, so the cards never line up across.
    const columnsOfCards = [cards.filter((_, index) => index % 2 === 0), cards.filter((_, index) => index % 2 === 1)];
    body = (
      <View style={styles.staggered}>
        {columnsOfCards.map((column, columnIndex) => (
          <View key={columnIndex === 0 ? "left" : "right"} style={styles.column}>
            {column.map((card, rowIndex) =>
              link(card, null, cardFace(card, [styles.image, { aspectRatio: (rowIndex + columnIndex) % 2 === 0 ? TALL_PHOTO : 1 }], "cover")),
            )}
          </View>
        ))}
      </View>
    );
  } else if (bento) {
    // Blocks of three: two short (square) cards stacked beside a tall one as high as both, the tall one at
    // the right in the first block, then at the left, by turns. Two left over sit side by side; one, wide.
    const blocks: CollectionCard[][] = [];
    for (let start = 0; start < cards.length; start += 3) blocks.push(cards.slice(start, start + 3));
    const shortCard = (card: CollectionCard) => link(card, null, cardFace(card, styles.image, "cover"));
    body = (
      <View style={styles.bento}>
        {blocks.map((block, blockIndex) => {
          const key = block[0].handle;
          if (block.length === 3) {
            const tallAtRight = blockIndex % 2 === 0;
            const [tall, ...pair] = tallAtRight ? [block[2], block[0], block[1]] : block;
            const tallCard = link(tall, styles.fill, cardFace(tall, styles.photoFillingCard, "cover", true));
            const stacked = (
              <View key="stacked" style={styles.column}>
                {pair.map(shortCard)}
              </View>
            );
            return (
              <View key={key} style={styles.bentoBlock}>
                {tallAtRight ? [stacked, tallCard] : [tallCard, stacked]}
              </View>
            );
          }
          if (block.length === 2) {
            return (
              <View key={key} style={styles.bentoBlock}>
                {block.map((card) => link(card, styles.fill, cardFace(card, styles.image, "cover")))}
              </View>
            );
          }
          return link(block[0], null, cardFace(block[0], [styles.image, { aspectRatio: WIDE_PHOTO }], "cover"));
        })}
      </View>
    );
  } else {
    body = (
      <View style={styles.grid}>
        {/* Width by share, so nothing is measured: the grid is the screen's width. */}
        {cards.map((card) => link(card, [styles.cell, { width: `${100 / perRow}%` }], cardFace(card, styles.image, "contain")))}
      </View>
    );
  }

  return (
    <View style={spacingStyle(spacing, inRow ? ROW_SPACING : SPACING)}>
      {heading}
      {line}
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { textAlign: "center", paddingHorizontal: 14, paddingBottom: 10.5 },
  // With a line under it, the heading's room below goes under the line.
  titleOverSubtitle: { paddingBottom: 4 },
  subtitle: { textAlign: "center", paddingHorizontal: 14, paddingBottom: 10.5 },
  // The row's heading and line, at the left, as CollectionsCarousel01's.
  rowTitle: { marginBottom: 8, paddingRight: 10 },
  rowTitleOverSubtitle: { marginBottom: 2 },
  rowSubtitle: { marginBottom: 8, paddingRight: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 7 },
  // The staggered grid's and the bento's cards are 7 apart and 10.5 from the screen's edges, as the grid's.
  staggered: { flexDirection: "row", alignItems: "flex-start", gap: 7, paddingHorizontal: 10.5 },
  bento: { gap: 7, paddingHorizontal: 10.5 },
  bentoBlock: { flexDirection: "row", gap: 7 },
  column: { flex: 1, gap: 7 },
  fill: { flex: 1 },
  cell: { padding: 3.5 },
  pressed: { opacity: 0.7 },
  card: { borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  image: { width: "100%", aspectRatio: 1 },
  // The bento's tall card: its photo takes the height its name leaves.
  photoFillingCard: { width: "100%", flex: 1 },
  label: {
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: 1,
    paddingVertical: 12.6,
    paddingHorizontal: 7,
  },
  // Across the photo's foot.
  nameBar: { position: "absolute", left: 0, right: 0, bottom: 0 },
  labelOnBar: { paddingVertical: 6 },
  // The row (CollectionsCarousel01's look).
  circle: { overflow: "hidden", marginRight: 16, alignItems: "center", justifyContent: "center" },
  pillHolder: { maxWidth: "90%" },
  pill: { borderRadius: 50, paddingVertical: 4, paddingHorizontal: 6 },
  rowLabel: { textAlign: "center" },
});
