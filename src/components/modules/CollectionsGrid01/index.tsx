import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TNumber, TShopifyCollectionList, TSpacing, TText, TTypography } from "@tiledev/types";
import type { ReactElement } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ImageStyle, type StyleProp, type ViewStyle } from "react-native";
import { EmptyTilePlaceholder, useTheme, withAlpha } from "@/core/providers";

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
   * `handle`. A card without words or a handle is left out; one without an image shows a plain square,
   * except in a list where no card has one: that list has no photo column, only the names.
   */
  items?: TShopifyCollectionList;
  /**
   * `grid` (the default): rows of `columns` cards; `row`: a sideways row, of round photos each with its
   * name in a see-through pill unless the PM picks another shape and place (CollectionsCarousel01's look);
   * `staggered`: two columns whose photos are by turns 3:4 and square; `bento`: blocks of three, two short
   * cards stacked beside a tall one; `list`: one collection per line, its photo at the left, the name
   * beside it and an arrow at the end.
   */
  layout?: TEnum<"grid" | "row" | "staggered" | "bento" | "list">;
  /** Cards per row in the grid, 1–4 (default 2). Anything else: the default. */
  columns?: TNumber;
  /**
   * The photo's shape in the grid: `square` (the default: the whole photo in a square), `circle` (a round
   * photo with no outline) or `arch` (the card's top fully round).
   */
  photoShape?: TEnum<"square" | "circle" | "arch">;
  /**
   * The photo's shape in the row: `circle` (the default, CollectionsCarousel01's), `square`, `portrait`
   * (2:3) or `landscape` (3:2). The row has its own, as its default look isn't the grid's.
   */
  rowPhotoShape?: TEnum<"circle" | "square" | "portrait" | "landscape">;
  /** Each round photo's width in the row, 80–160 (default 125). */
  circleSize?: TNumber;
  /** Each card's width in the row when it isn't a circle, as a share of the screen, 0.25–0.9 (default 0.4). */
  cardWidthFraction?: TNumber;
  /**
   * Where each name sits in the grid, the staggered grid and the bento: `under` the photo (the default),
   * `overPhoto` (over the photo's foot, on a light see-through strip), `onPill` (on a dark see-through
   * pill in the photo's middle) or `onBar` (on a coloured bar across the photo's foot).
   */
  namePlacement?: TEnum<"under" | "overPhoto" | "onPill" | "onBar">;
  /** Where each name sits in the row: `onPill` (the default, CollectionsCarousel01's), `under` or `overPhoto`. */
  rowNamePlacement?: TEnum<"onPill" | "under" | "overPhoto">;
  /**
   * No names on the cards, in every layout: the photos alone (and the list's arrows). Screen readers still
   * say each card's collection name. Default: off.
   */
  hideNames?: TBoolean;
  /**
   * The older switch for a name on a bar (2026-10-18, before `namePlacement`): on, a name placed `under`
   * the photo sits on the bar instead, so a grid saved with it keeps its bar. Not in the row or the list.
   * Default: off.
   */
  nameOnBar?: TBoolean;
  /** The bar behind the name. Default: the theme's primary. */
  nameBarColor?: TColor;
  /** The photo's width in the list, 48–160 (default 120): a square at the line's left. */
  besidePhotoWidth?: TNumber;
  /** An arrow at the end of each line in the list. Default: on. */
  showArrow?: TBoolean;
  /** An Ionicons name: the list's arrow. Default: "arrow-forward". */
  arrowIcon?: TText;
  /** The heading's words on a rounded patch of colour. Default: off. */
  titleOnPill?: TBoolean;
  /** The patch behind the heading. Default: the theme's primary (the heading's words then default to its onPrimary). */
  titlePillColor?: TColor;
  /** Each card's fill: behind its name, and round a whole photo. Default: none. */
  cardColor?: TColor;
  /** Each card's corner radius, 0–24 (default 0, square): in the row, its photo's. Not on a circle. */
  cardRadius?: TNumber;
  /** The whole section's fill, inside its spacing's margins. Default: none. */
  backgroundColor?: TColor;

  /** Default: the theme's onBackground (its onPrimary on a pill). */
  titleColor?: TColor;
  /** Over the default: heading, size 16, semibold, centred (in the row: size 18, at the left). */
  titleTypography?: TTypography;
  /** Default: grey, #707070. */
  subtitleColor?: TColor;
  /** Over the default: body, size 13, centred (in the row: at the left). */
  subtitleTypography?: TTypography;
  /**
   * Where each name sits across its card in the grid, the staggered grid and the bento, under the photo or
   * across its foot: `center` (the default) or `left`. Not on a pill, nor in the row or the list.
   */
  labelAlign?: TEnum<"left" | "center">;
  /** Default: the theme's onBackground; on a pill its background, on a bar its onPrimary. */
  labelColor?: TColor;
  /**
   * Over the default: body, size 11.9, capitals spaced 1 apart; on a pill size 12, as written; in the
   * row size 14, as written; in the list size 14, semibold capitals spaced 1 apart.
   */
  labelTypography?: TTypography;
  /** The pill behind a name. Default: the theme's onBackground at 29%, so the photo shows through. */
  pillColor?: TColor;
  /** The hairline round each card (not round a circle, nor in the row). Default: the theme's onBackground. */
  borderColor?: TColor;
  /** Padding and margin of the grid. Default: 10 above, 7 below (the row: 16 above, below and at the left). */
  spacing?: TSpacing;

  onPress?: (collectionHandle: string) => void;
}

type IconName = keyof typeof Ionicons.glyphMap;

const DEFAULTS = {
  title: "",
  columns: 2,
  circleSize: 125,
  cardWidthFraction: 0.4,
  besidePhotoWidth: 120,
  arrowIcon: "arrow-forward" as IconName,
};

const SPACING: TSpacing = { marginTop: 10, paddingBottom: 7 };
/** The row's own, as CollectionsCarousel01 has them. */
const ROW_SPACING: TSpacing = { paddingTop: 16, paddingBottom: 16, paddingLeft: 16 };

/** A photo's shape (its width over its height) in the staggered grid: by turns taller, then square. */
const TALL_PHOTO = 3 / 4;
/** The one card left over after the bento's blocks of three: a wide photo. */
const WIDE_PHOTO = 2;

const GRID_SHAPES = ["square", "circle", "arch"] as const;
const ROW_SHAPES = ["circle", "square", "portrait", "landscape"] as const;
const NAME_PLACEMENTS = ["under", "overPhoto", "onPill", "onBar"] as const;
const ROW_NAME_PLACEMENTS = ["onPill", "under", "overPhoto"] as const;
type NamePlacement = (typeof NAME_PLACEMENTS)[number];
type RowPhotoShape = (typeof ROW_SHAPES)[number];

/** Each row shape's width over its height. */
const ROW_PHOTO_ASPECT: Record<RowPhotoShape, number> = { circle: 1, square: 1, portrait: 2 / 3, landscape: 3 / 2 };

/** The light strip under a name over the photo's foot: the page colour, see-through. */
const STRIP_OPACITY = 0.7;
/** A corner as round as its side allows: a circle. */
const FULLY_ROUND = 9999;
/** The grid's own room at its sides (`styles.grid`) and round each card (`styles.cell`). */
const GRID_SIDE_PADDING = 7;
const CELL_PADDING = 3.5;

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

/** Cards per row: 1 to 4 (a publish may send "3"). Anything else is the default, not the nearest. */
function columnCount(requested: unknown): number {
  const asNumber = typeof requested === "string" && requested.trim() !== "" ? Number(requested) : requested;
  return asNumber === 1 || asNumber === 2 || asNumber === 3 || asNumber === 4 ? asNumber : DEFAULTS.columns;
}

/** A circle's width: 80–160, a number or a number in words; anything else is the default. */
function circleWidth(requested: unknown): number {
  const asNumber = typeof requested === "string" && requested.trim() !== "" ? Number(requested) : requested;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(160, Math.max(80, asNumber)) : DEFAULTS.circleSize;
}

/** A number from the Live Layer within its field's range; a word or nothing is the fallback. */
function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

/** One of a choice's values; anything else (a bad publish) is the fallback. */
function oneOf<Choice extends string>(value: unknown, choices: readonly Choice[], fallback: Choice): Choice {
  return typeof value === "string" && (choices as readonly string[]).includes(value) ? (value as Choice) : fallback;
}

/** An Ionicons name, or the fallback for a name the set doesn't have. */
function iconOrDefault(name: unknown, fallback: IconName): IconName {
  return typeof name === "string" && name in Ionicons.glyphMap ? (name as IconName) : fallback;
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
 * tab's shelves), or of round photos or arches; a sideways row of round photos with the name in a
 * see-through pill (CollectionsCarousel01's look, which it replaces in the Tile Store), or of square,
 * portrait or landscape cards; a staggered grid of two columns; bento blocks, a tall card beside two short
 * ones; and a list, a line per collection with its photo, its name and an arrow. The name sits under the
 * photo, over its foot, on a pill or on a coloured bar, or isn't drawn (`hideNames`: screen readers still
 * say it). A card without words or a collection is left out;
 * with no cards left the tile draws nothing, and so it does when a PM hides it (`hide`).
 */
export default function CollectionsGrid01({
  hide = false,
  title = DEFAULTS.title,
  showTitle = true,
  subtitle,
  items = [],
  layout = "grid",
  columns,
  photoShape = "square",
  rowPhotoShape = "circle",
  circleSize,
  cardWidthFraction,
  namePlacement = "under",
  rowNamePlacement = "onPill",
  hideNames = false,
  nameOnBar = false,
  nameBarColor,
  besidePhotoWidth,
  showArrow = true,
  arrowIcon = DEFAULTS.arrowIcon,
  titleOnPill = false,
  titlePillColor,
  cardColor,
  cardRadius,
  backgroundColor,
  titleColor,
  titleTypography,
  subtitleColor,
  subtitleTypography,
  labelAlign = "center",
  labelColor,
  labelTypography,
  pillColor,
  borderColor,
  spacing,
  onPress,
}: CollectionsGrid01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  // Only a PM's "on" hides it: a bad publish never takes the grid away.
  if (hide === true) return null;
  const cards: CollectionCard[] = (Array.isArray(items) ? items : []).flatMap((item) => {
    const handle = typeof item?.handle === "string" ? item.handle.trim() : "";
    const words = typeof item?.title === "string" ? item.title.trim() : "";
    return handle && words ? [{ handle, words, imageUrl: typeof item.image === "string" && item.image ? item.image : null }] : [];
  }).slice(0, MAX_ITEMS);
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (cards.length === 0) return <EmptyTilePlaceholder tileName="CollectionsGrid01" height={360} />;

  // Anything off the list (a bad publish included) is the grid.
  const inRow = layout === "row";
  const staggered = layout === "staggered";
  const bento = layout === "bento";
  const inList = layout === "list";
  const inGrid = !inRow && !staggered && !bento && !inList;
  // Where the names sit. The grid's, the staggered grid's and the bento's is the PM's place, where the older
  // switch (`nameOnBar`, only a PM's "on") still puts a name under the photo on the bar; the list's is beside.
  const gridPlacement = oneOf(namePlacement, NAME_PLACEMENTS, "under");
  // Only a PM's "on" takes the names away (a bad publish keeps them). A card's link keeps its name for screen readers.
  const namesShown = hideNames !== true;
  const placement: NamePlacement = inList
    ? "under"
    : inRow
      ? oneOf(rowNamePlacement, ROW_NAME_PLACEMENTS, "onPill")
      : gridPlacement === "under" && nameOnBar === true
        ? "onBar"
        : gridPlacement;
  // The photo's shape: the grid's choice (the staggered grid and the bento have their own), and the row's.
  const gridShape = inGrid ? oneOf(photoShape, GRID_SHAPES, "square") : "square";
  const rowShape = oneOf(rowPhotoShape, ROW_SHAPES, "circle");
  // Only "left" moves the names off the middle; anything else (a bad publish included) is centred.
  const namesAtLeft = labelAlign === "left";
  const headingShown = showTitle && typeof title === "string" && !!title.trim();
  // Only a PM's "on" puts the heading on a pill.
  const headingOnPill = titleOnPill === true;
  const subtitleShown = typeof subtitle === "string" && !!subtitle.trim();
  const perRow = columnCount(columns);
  const corners = numberInRange(cardRadius, 0, 24, 0);
  const sectionSpacing = spacingStyle(spacing, inRow ? ROW_SPACING : SPACING);
  const colors = {
    title: getThemeValue(titleColor, headingOnPill ? "colors.onPrimary" : "colors.onBackground"),
    titlePill: getThemeValue(titlePillColor, "colors.primary"),
    subtitle: getThemeValue(subtitleColor, "#707070"),
    label: getThemeValue(labelColor, placement === "onPill" ? "colors.background" : placement === "onBar" ? "colors.onPrimary" : "colors.onBackground"),
    border: getThemeValue(borderColor, "colors.onBackground"),
    placeholder: "#F1F1F1",
    pill: getThemeValue(pillColor, withAlpha(getThemeValue("colors.onBackground"), 0.29)),
    nameBar: getThemeValue(nameBarColor, "colors.primary"),
    strip: withAlpha(getThemeValue("colors.background"), STRIP_OPACITY),
    // None unless the PM sets one.
    card: getThemeValue(cardColor),
    section: getThemeValue(backgroundColor),
  };

  const headingWords = headingShown ? (
    <Text
      allowFontScaling={fontScaling}
      accessibilityRole="header"
      style={[
        !headingOnPill && (inRow ? styles.rowTitle : styles.title),
        !headingOnPill && subtitleShown && (inRow ? styles.rowTitleOverSubtitle : styles.titleOverSubtitle),
        { color: colors.title },
        inRow
          ? text("heading", { size: 18, weight: "600", lineHeight: 27 }, titleTypography)
          : text("heading", { size: 16, weight: "600" }, titleTypography),
      ]}
    >
      {title}
    </Text>
  ) : null;
  // On a pill: the words on a rounded patch as wide as they are, in the heading's place (centred, or at the
  // row's left).
  const heading = headingWords && headingOnPill ? (
    <View
      style={[
        inRow ? styles.rowTitlePlace : styles.titlePlace,
        subtitleShown && (inRow ? styles.rowTitleOverSubtitle : styles.titleOverSubtitle),
      ]}
    >
      <View style={[styles.headingPill, { backgroundColor: colors.titlePill }]}>{headingWords}</View>
    </View>
  ) : (
    headingWords
  );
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

  /** The name on a dark see-through pill in the photo's middle (CollectionsCarousel01's). */
  const nameOnPill = (card: CollectionCard) => (
    <View style={styles.pillOver}>
      {/* Its own box, so the pill's 90% is of the photo, not of the words. */}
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
    </View>
  );

  /** The name across the photo's foot: on the coloured bar, or on the light strip. */
  const nameAcrossFoot = (card: CollectionCard, fill: string | undefined) => (
    <View style={[styles.nameBar, { backgroundColor: fill }]}>
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={1}
        style={[styles.label, styles.labelOnBar, namesAtLeft && styles.labelAtLeft, { color: colors.label }, text("body", { size: 11.9 }, labelTypography)]}
      >
        {card.words}
      </Text>
    </View>
  );

  /**
   * A card's frame in the grid, the staggered grid and the bento: its photo (whole in the grid's square,
   * filling its shape elsewhere) over its name, or with the name over the photo. `fillsPlace`: the frame
   * and the photo take the card's height (the bento's tall card). `frameWidth`: the frame's width, for the
   * arch's round top.
   */
  const cardFace = (card: CollectionCard, photoShape: PhotoShape, fit: "contain" | "cover", fillsPlace = false, frameWidth = 0) => {
    const nameUnder = placement === "under";
    const round = gridShape === "circle";
    // A circle has no frame: with its name under it the photo is round, with its name over it the frame is.
    const photo = round && nameUnder ? [photoShape, styles.roundCorners] : photoShape;
    return (
      <View
        style={[
          styles.card,
          { borderColor: colors.border },
          fillsPlace && styles.fill,
          colors.card ? { backgroundColor: colors.card } : null,
          !round && corners > 0 ? { borderRadius: corners } : null,
          // The arch: a half circle on top, as wide as the card.
          gridShape === "arch" && frameWidth > 0 ? { borderTopLeftRadius: frameWidth / 2, borderTopRightRadius: frameWidth / 2 } : null,
          round && styles.noOutline,
          round && !nameUnder && styles.roundCorners,
        ]}
      >
        {card.imageUrl ? (
          <Image source={{ uri: card.imageUrl }} resizeMode={fit} style={photo} />
        ) : (
          <View style={[photo, { backgroundColor: colors.placeholder }]} />
        )}
        {!namesShown ? null : nameUnder ? (
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={2}
            style={[styles.label, namesAtLeft && styles.labelAtLeft, { color: colors.label }, text("body", { size: 11.9 }, labelTypography)]}
          >
            {card.words}
          </Text>
        ) : placement === "onPill" ? (
          nameOnPill(card)
        ) : (
          nameAcrossFoot(card, placement === "onBar" ? colors.nameBar : colors.strip)
        )}
      </View>
    );
  };

  /**
   * A card in the row that isn't CollectionsCarousel01's circle with a pill: a circle with its name under
   * it or over its foot, or a square, portrait or landscape card the PM's share of the screen wide.
   */
  const rowCard = (card: CollectionCard) => {
    const circle = rowShape === "circle";
    const width = circle
      ? circleWidth(circleSize)
      : Math.round(screenWidth * numberInRange(cardWidthFraction, 0.25, 0.9, DEFAULTS.cardWidthFraction));
    const cardCorners = corners > 0 ? { borderRadius: corners } : null;
    return (
      <Pressable
        key={card.handle}
        accessibilityRole="link"
        accessibilityLabel={card.words}
        onPress={() => onPress?.(card.handle)}
        style={({ pressed }) => [
          { width, marginRight: circle ? 16 : 12 },
          colors.card ? [styles.clip, { backgroundColor: colors.card }, cardCorners] : null,
          pressed && styles.pressed,
        ]}
      >
        <View
          style={[
            styles.rowPhoto,
            { aspectRatio: ROW_PHOTO_ASPECT[rowShape], backgroundColor: colors.placeholder },
            circle ? { borderRadius: width / 2 } : cardCorners,
          ]}
        >
          {card.imageUrl ? <Image source={{ uri: card.imageUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
          {!namesShown ? null : placement === "onPill" ? (
            nameOnPill(card)
          ) : placement === "overPhoto" ? (
            <View style={[styles.nameBar, { backgroundColor: colors.strip }]}>
              <Text
                allowFontScaling={fontScaling}
                numberOfLines={1}
                style={[circle ? styles.rowNameOnStripCentred : styles.rowNameOnStrip, { color: colors.label }, text("body", { size: 14 }, labelTypography)]}
              >
                {card.words}
              </Text>
            </View>
          ) : null}
        </View>
        {namesShown && placement === "under" ? (
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={2}
            style={[
              circle ? styles.rowNameUnderCircle : styles.rowNameUnder,
              colors.card ? styles.rowNameOnCard : null,
              { color: colors.label },
              circle ? text("body", { size: 12, lineHeight: 18 }, labelTypography) : text("body", { size: 14 }, labelTypography),
            ]}
          >
            {card.words}
          </Text>
        ) : null}
      </Pressable>
    );
  };

  let body: ReactElement;
  if (inRow) {
    // CollectionsCarousel01's row: round photos, each name in a see-through pill; or the PM's shape and place.
    const size = circleWidth(circleSize);
    const carouselCircles = rowShape === "circle" && placement === "onPill";
    body = (
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {cards.map((card) =>
          carouselCircles ? (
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
              {namesShown ? (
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
              ) : null}
            </Pressable>
          ) : (
            rowCard(card)
          ),
        )}
      </ScrollView>
    );
  } else if (inList) {
    // A line per collection: the photo at the left, the name beside it, an arrow at the end. When no
    // collection in the list has a photo, there is no photo column (no row of empty squares): the name
    // starts at the line's left. When some do, the others keep a plain square so the names line up.
    const photoWidth = numberInRange(besidePhotoWidth, 48, 160, DEFAULTS.besidePhotoWidth);
    // Only a PM's "off" takes the arrow away.
    const arrow = showArrow === false ? null : iconOrDefault(arrowIcon, DEFAULTS.arrowIcon);
    const someCollectionHasPhoto = cards.some((card) => card.imageUrl);
    body = (
      <View style={styles.list}>
        {cards.map((card) => (
          <Pressable
            key={card.handle}
            accessibilityRole="link"
            accessibilityLabel={card.words}
            onPress={() => onPress?.(card.handle)}
            style={({ pressed }) => [
              styles.listLine,
              // Without the name between them, the arrow still sits at the line's end.
              !namesShown && styles.listLineWithoutName,
              !someCollectionHasPhoto && styles.listLineWithoutPhotos,
              { borderColor: colors.border },
              colors.card ? { backgroundColor: colors.card } : null,
              corners > 0 ? { borderRadius: corners } : null,
              pressed && styles.pressed,
            ]}
          >
            {!someCollectionHasPhoto ? null : card.imageUrl ? (
              <Image source={{ uri: card.imageUrl }} resizeMode="cover" style={[styles.listPhoto, { width: photoWidth }]} />
            ) : (
              <View style={[styles.listPhoto, { width: photoWidth, backgroundColor: colors.placeholder }]} />
            )}
            {namesShown ? (
              <Text
                allowFontScaling={fontScaling}
                numberOfLines={2}
                style={[styles.listName, { color: colors.label }, text("body", { size: 14, weight: "600" }, labelTypography)]}
              >
                {card.words}
              </Text>
            ) : null}
            {arrow ? <Ionicons name={arrow} size={20} color={colors.label} /> : null}
          </Pressable>
        ))}
      </View>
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
    // The grid's square shows the whole photo; a circle and an arch fill their shape.
    const fit = gridShape === "square" ? "contain" : "cover";
    // The frame's width, for the arch's top: the screen less the section's and the grid's sides, shared out.
    const sides =
      (sectionSpacing.marginLeft ?? 0) + (sectionSpacing.marginRight ?? 0) + (sectionSpacing.paddingLeft ?? 0) + (sectionSpacing.paddingRight ?? 0);
    const frameWidth = Math.max(0, (screenWidth - sides - 2 * GRID_SIDE_PADDING) / perRow - 2 * CELL_PADDING);
    body = (
      <View style={styles.grid}>
        {/* Width by share, so nothing is measured: the grid is the screen's width. */}
        {cards.map((card) => link(card, [styles.cell, { width: `${100 / perRow}%` }], cardFace(card, styles.image, fit, false, frameWidth)))}
      </View>
    );
  }

  return (
    <View style={[sectionSpacing, colors.section ? { backgroundColor: colors.section } : null]}>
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
  // The heading on a pill: the pill in the heading's place, centred (at the left in the row).
  titlePlace: { alignItems: "center", paddingHorizontal: 14, paddingBottom: 10.5 },
  rowTitlePlace: { alignItems: "flex-start", marginBottom: 8, paddingRight: 10 },
  headingPill: { borderRadius: FULLY_ROUND, paddingHorizontal: 14, paddingVertical: 5 },
  grid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: GRID_SIDE_PADDING },
  // The staggered grid's and the bento's cards are 7 apart and 10.5 from the screen's edges, as the grid's.
  staggered: { flexDirection: "row", alignItems: "flex-start", gap: 7, paddingHorizontal: 10.5 },
  bento: { gap: 7, paddingHorizontal: 10.5 },
  bentoBlock: { flexDirection: "row", gap: 7 },
  column: { flex: 1, gap: 7 },
  fill: { flex: 1 },
  cell: { padding: CELL_PADDING },
  pressed: { opacity: 0.7 },
  card: { borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  // A circle in the grid: no frame.
  noOutline: { borderWidth: 0 },
  roundCorners: { borderRadius: FULLY_ROUND, overflow: "hidden" },
  clip: { overflow: "hidden" },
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
  // A name at the card's left, a little further in than when centred.
  labelAtLeft: { textAlign: "left", paddingHorizontal: 10 },
  // Across the photo's foot.
  nameBar: { position: "absolute", left: 0, right: 0, bottom: 0 },
  labelOnBar: { paddingVertical: 6 },
  // The row (CollectionsCarousel01's look).
  circle: { overflow: "hidden", marginRight: 16, alignItems: "center", justifyContent: "center" },
  pillHolder: { maxWidth: "90%" },
  pill: { borderRadius: 50, paddingVertical: 4, paddingHorizontal: 6 },
  rowLabel: { textAlign: "center" },
  // A pill over a photo of any shape: in its middle.
  pillOver: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  // The row's other cards: the photo filling its shape, the name under it or over its foot, at the left.
  rowPhoto: { width: "100%", overflow: "hidden" },
  rowNameUnder: { paddingTop: 8 },
  rowNameUnderCircle: { paddingTop: 6, textAlign: "center" },
  rowNameOnCard: { paddingHorizontal: 8, paddingBottom: 8 },
  rowNameOnStrip: { paddingVertical: 8, paddingHorizontal: 10 },
  rowNameOnStripCentred: { paddingVertical: 6, paddingHorizontal: 10, textAlign: "center" },
  // The list: a line per collection, 10 apart and 10.5 from the screen's edges.
  list: { gap: 10, paddingHorizontal: 10.5 },
  listLine: { flexDirection: "row", alignItems: "center", borderWidth: StyleSheet.hairlineWidth, overflow: "hidden", paddingRight: 16 },
  listLineWithoutName: { justifyContent: "space-between" },
  listPhoto: { aspectRatio: 1 },
  // No photo to set the line's height: the line's own room, like a plain menu row.
  listLineWithoutPhotos: { paddingLeft: 16, paddingVertical: 22 },
  listName: { flex: 1, paddingHorizontal: 14, textTransform: "uppercase", letterSpacing: 1 },
});
