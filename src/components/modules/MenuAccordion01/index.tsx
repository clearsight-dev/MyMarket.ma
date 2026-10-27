import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type {
  TAspectRatio,
  TBoolean,
  TColor,
  TEnum,
  TImage,
  TLink,
  TList,
  TNumber,
  TShopifyCollectionHandle,
  TSpacing,
  TText,
  TTypography,
  TUrl,
} from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

/** One item of the group: its words and where a tap goes. */
export interface MenuAccordionItem {
  /** The row's words, or the card's name. An item without words is left out. */
  title?: TText;
  /**
   * Where a tap goes (since 2026-10-27, the dashboard's link control): a collection, a product, a page
   * (https only) or one of the app's screens. An item with nowhere to go is left out. Unset: the two
   * fields below, as published before.
   */
  link?: TLink;
  /** Before `link` (read only while `link` is unset; no longer in the panel): the collection a tap opens. */
  collectionHandle?: TShopifyCollectionHandle;
  /** Before `link`: a page a tap opens instead of the collection (https only). */
  linkUrl?: TUrl;
  /** The card's picture, in the `cards` layout: an https:// address, or a picture inside the app's code (`data:image/…`). */
  imageUrl?: TImage;
}

export interface MenuAccordion01Props {
  llPath?: string;
  /** The heading row's words, and the button's name for screen readers. Empty draws nothing. */
  title?: TText;
  /**
   * The group under the heading, in order, at most 15. An item needs words and a collection or a page;
   * any other is left out. With none left the tile draws nothing.
   */
  items?: TList<MenuAccordionItem>;
  /**
   * `links` (the default): a row per item, its words and an arrow. `cards`: a sideways row of cards, each a
   * picture over its name. Two more designs draw as the links, their look the layout's values:
   * `linksOutlined` (the group in a rounded outline, inset from the screen's sides) and `linksFilled` (the
   * rows on a grey fill, without arrows).
   */
  layout?: TEnum<"links" | "cards" | "linksOutlined" | "linksFilled">;
  /** The group is open when the page opens; a tap still closes it. Default: off. */
  accordionStartsOpen?: TBoolean;

  /** An icon before the heading's words (on the plain heading row, not on a picture's pill). Default: off. */
  showIcon?: TBoolean;
  /** An Ionicons name. An unknown name falls back to the default icon. */
  icon?: TText;
  /** An arrow at the end of each row, in `links`. Default: on. */
  showChevron?: TBoolean;
  /** The group's lines (see `rowStyle`). Default: on. */
  showDivider?: TBoolean;
  /**
   * `divided` (the default): a line under the group, and one under the heading while it is open.
   * `outlined`: a 1pt border round the whole group, and the line under the heading while it is open.
   * Both in `dividerColor`.
   */
  rowStyle?: TEnum<"divided" | "outlined">;

  /**
   * A picture in place of the plain heading row, with the heading's words and arrow on a pill over it; a
   * tap on the picture opens and closes the group. An https:// address, or a picture inside the app's
   * code (`data:image/…`). Empty (the default), or any other address: the plain heading row.
   */
  imageUrl?: TImage;
  /**
   * Where the picture goes: `replacesHeading` (the default), in the heading row's place with the words and
   * arrow on a pill over it; `aboveHeading`, on its own above the plain heading row, which opens and closes
   * the group. Anything else: the default.
   */
  picturePlacement?: TEnum<"replacesHeading" | "aboveHeading">;
  /** The picture's width over its height, 0.25–4 (default 2, a wide strip). Anything else: the default. */
  aspectRatio?: TAspectRatio;
  /** Where the pill sits on the picture, when it replaces the heading row: `left` (the default), its lower left corner; `center`, its middle. */
  wordsAlign?: TEnum<"left" | "center">;
  /** The pill behind the heading on the picture, when it replaces the heading row. Default: the theme's background. */
  titlePillColor?: TColor;

  /** The heading's words. Default: the theme's onBackground. */
  titleColor?: TColor;
  /** Over the default: body, size 16, semibold. */
  titleTypography?: TTypography;
  /** Each row's words and each card's name. Default: the theme's onBackground. */
  textColor?: TColor;
  /** Over the default: body, size 14 (a card's name: size 13). */
  labelTypography?: TTypography;
  /** The heading's icon and every arrow. Default: the theme's onBackground. */
  iconColor?: TColor;
  /** The lines, and the outline when outlined. Default: light grey, #E2E2E2. */
  dividerColor?: TColor;
  /** The group's fill. Default: none ("transparent", a layout's way of saying none, too). */
  rowColor?: TColor;
  /** The group's corner radius, 0–16 (default 0, square). */
  rowCornerRadius?: TNumber;
  /** A card's width as a share of the screen's, 0.15–0.6 (default 0.2, about four across). */
  cardWidthFraction?: TNumber;
  /** A card picture's corner radius, 0–16 (default 8). */
  cardRadius?: TNumber;
  /** Behind a card's picture, and in place of a missing one. Default: soft grey, #F1F1F1. */
  imageBackgroundColor?: TColor;
  /** Padding and margin of the plain heading row. Default: 18 above and below, 16 at the sides. */
  headingSpacing?: TSpacing;
  /** Padding and margin of each row, in `links`. Default: 12 above and below, 32 at the left, 16 at the right. */
  rowSpacing?: TSpacing;
  /** Padding and margin round the whole group. Default: none, edge to edge. */
  spacing?: TSpacing;

  /** A tap on an item that links a collection: the screen opens it, by its handle. */
  onPress?: (collectionHandle: string) => void;
  /** A tap on an item that links a page (https): the screen opens the page. */
  onPressUrl?: (url: string) => void;
  /** A tap on an item that links a product: the screen opens it, by its handle. */
  onOpenProduct?: (productHandle: string) => void;
  /** A tap on an item that links one of the app's screens: the screen opens it, by its name. */
  onOpenScreen?: (screen: string) => void;
}

const DEFAULTS = {
  title: "",
  icon: "list-outline" as IconName,
  aspectRatio: 2,
  cardWidthFraction: 0.2,
  cardRadius: 8,
  maxItems: 15,
};

/** How long the group takes to open or close: short, so a tap feels answered at once. */
const OPEN_CLOSE_MS = 220;

const SPACING: TSpacing = {};
const HEADING_SPACING: TSpacing = { paddingTop: 18, paddingRight: 16, paddingBottom: 18, paddingLeft: 16 };
const ROW_SPACING: TSpacing = { paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 32 };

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


/**
 * A shape's width over its height, held to min–max: a "W:H" shape from the dashboard's aspect-ratio
 * control, or a plain number, as published before the control (2026-10-27). Anything else: the fallback.
 */
function shapeOf(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value === "string" && value.includes(":")) {
    const [width, height] = value.split(":").map(Number);
    return width > 0 && height > 0 ? Math.min(max, Math.max(min, width / height)) : fallback;
  }
  return numberInRange(value, min, max, fallback);
}

/** Only an https:// address or a picture in the code can be drawn; anything else is no picture. */
function drawableAddress(imageUrl: unknown): string | null {
  if (typeof imageUrl !== "string") return null;
  const address = imageUrl.trim();
  return /^https:\/\//i.test(address) || /^data:image\//i.test(address) ? address : null;
}

/** Words the PM set, trimmed; anything else is none. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** The callbacks a tap goes through, one for each kind of link. */
interface LinkOpeners {
  onPress?: (collectionHandle: string) => void;
  onPressUrl?: (url: string) => void;
  onOpenProduct?: (productHandle: string) => void;
  onOpenScreen?: (screen: string) => void;
}

/**
 * What a tap does: opens the link's destination through the callback for its kind. Null when it opens
 * nothing: no link, an empty destination, a page that isn't https, or no callback for that kind.
 */
function tapFor(link: TLink | null | undefined, open: LinkOpeners): (() => void) | null {
  if (!link || typeof link !== "object") return null;
  const { onPress, onPressUrl, onOpenProduct, onOpenScreen } = open;
  if (link.type === "collection") {
    const handle = wordsOf(link.handle);
    return handle && onPress ? () => onPress(handle) : null;
  }
  if (link.type === "product") {
    const handle = wordsOf(link.handle);
    return handle && onOpenProduct ? () => onOpenProduct(handle) : null;
  }
  if (link.type === "page") {
    const url = wordsOf(link.url);
    return /^https:\/\//i.test(url) && onPressUrl ? () => onPressUrl(url) : null;
  }
  if (link.type === "screen") {
    const screen = wordsOf(link.screen);
    return screen && onOpenScreen ? () => onOpenScreen(screen) : null;
  }
  return null;
}

/**
 * The link that the fields before `link` make, for values published before it (2026-10-27), chosen as a
 * tap chose before: an https page, else a product, else a collection, each only when the screen can open
 * it. Null when none is.
 */
function linkFromOldFields(linkUrl: unknown, productHandle: unknown, collectionHandle: unknown, open: LinkOpeners): TLink | null {
  const url = wordsOf(linkUrl);
  if (/^https:\/\//i.test(url) && open.onPressUrl) return { type: "page", url };
  if (wordsOf(productHandle) && open.onOpenProduct) return { type: "product", handle: wordsOf(productHandle) };
  if (wordsOf(collectionHandle) && open.onPress) return { type: "collection", handle: wordsOf(collectionHandle) };
  return null;
}

/** An item the group can draw: words, and somewhere to go. */
interface DrawableItem {
  key: string;
  title: string;
  link: TLink;
  picture: string | null;
}

/** A callback for every kind of link that does nothing: asks `tapFor` whether a link has somewhere to go at all. */
const OPENS_EVERY_KIND: LinkOpeners = { onPress: () => {}, onPressUrl: () => {}, onOpenProduct: () => {}, onOpenScreen: () => {} };

/** The items with words and somewhere to go, in order, at most 15. A publish may send anything, so each is checked. */
function drawableItems(items: unknown): DrawableItem[] {
  if (!Array.isArray(items)) return [];
  const out: DrawableItem[] = [];
  for (const item of items) {
    if (out.length === DEFAULTS.maxItems) break;
    if (!item || typeof item !== "object") continue;
    const { title, link, collectionHandle, linkUrl, imageUrl } = item as MenuAccordionItem;
    const words = wordsOf(title);
    // The item's link, or, while it has none, what the fields before it said (a page wins).
    const opens = link !== undefined ? link : linkFromOldFields(linkUrl, undefined, collectionHandle, OPENS_EVERY_KIND);
    if (!words || !opens || !tapFor(opens, OPENS_EVERY_KIND)) continue;
    out.push({ key: `${out.length}-${words}`, title: words, link: opens, picture: drawableAddress(imageUrl) });
  }
  return out;
}

/** Whether the phone asks for less motion (iOS Reduce Motion, Android's Remove animations). */
function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(!!enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => setReduceMotion(!!enabled));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduceMotion;
}

/**
 * A heading row that opens and closes the group under it: rows of links, each with an arrow, or a
 * sideways row of cards, each a picture over its name. The PM fills the group (words, and a collection
 * or a page each); a tap reports the item's page, else its collection, and the screen opens it. The
 * heading can be a picture with its words on a pill over it, or a picture above the heading row. Closed when the page opens unless
 * `accordionStartsOpen`; it opens and closes with a short slide, at once when the phone asks for less
 * motion. Outlined or divided, with a fill and corners. Renders nothing without a heading or an item
 * to show: a group that opens to nothing is worse than no group.
 */
export default function MenuAccordion01({
  title = DEFAULTS.title,
  items,
  layout = "links",
  accordionStartsOpen = false,
  showIcon = false,
  icon = DEFAULTS.icon,
  showChevron = true,
  showDivider = true,
  rowStyle = "divided",
  imageUrl,
  picturePlacement = "replacesHeading",
  aspectRatio,
  wordsAlign = "left",
  titlePillColor,
  titleColor,
  titleTypography,
  textColor,
  labelTypography,
  iconColor,
  dividerColor,
  rowColor,
  rowCornerRadius,
  cardWidthFraction,
  cardRadius,
  imageBackgroundColor,
  headingSpacing,
  rowSpacing,
  spacing,
  onPress,
  onPressUrl,
  onOpenProduct,
  onOpenScreen,
}: MenuAccordion01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  // Only a PM's "on" starts it open (a bad publish keeps it closed).
  const [open, setOpen] = useState(accordionStartsOpen === true);
  // While it slides, the group's height follows `opening`; at rest it is its own height, or none.
  const [sliding, setSliding] = useState(false);
  const [groupHeight, setGroupHeight] = useState(0);
  // 0 closed, 1 open: the group's height and the arrow's turn.
  const opening = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => () => opening.stopAnimation(), [opening]);

  const heading = wordsOf(title);
  const shown = drawableItems(items);
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (!heading || shown.length === 0) return <EmptyTilePlaceholder tileName="MenuAccordion01" height={120} message="Add a heading and items in the dashboard" />;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    // With less motion asked for, or before the group has been measured, it opens at once.
    if (reduceMotion || groupHeight === 0) {
      opening.setValue(next ? 1 : 0);
      return;
    }
    setSliding(true);
    Animated.timing(opening, { toValue: next ? 1 : 0, duration: OPEN_CLOSE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(
      ({ finished }) => {
        // A tap during the slide starts a new one, which ends the sliding itself.
        if (finished) setSliding(false);
      },
    );
  };

  const colors = {
    title: getThemeValue(titleColor, "colors.onBackground"),
    text: getThemeValue(textColor, "colors.onBackground"),
    icon: getThemeValue(iconColor, "colors.onBackground"),
    line: getThemeValue(dividerColor, "#E2E2E2"),
  };
  // "transparent", a layout's way of saying none, is none.
  const rowFill = getThemeValue(rowColor);
  const lineWidth = showDivider ? 1 : 0;
  const outlined = rowStyle === "outlined";
  const picture = drawableAddress(imageUrl);
  // Only a PM's "above" moves the picture off the heading row (a bad publish keeps it there).
  const pictureAbove = picture && picturePlacement === "aboveHeading" ? picture : null;
  const pictureHeading = pictureAbove ? null : picture;
  const pictureShape = { aspectRatio: shapeOf(aspectRatio, 0.25, 4, DEFAULTS.aspectRatio) };
  // Every layout but the cards (the links' layouts, or one off the list) is the links.
  const cards = layout === "cards";
  const turn = opening.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });
  const arrow = (
    <Animated.View style={{ transform: [{ rotate: turn }] }}>
      <Ionicons name="chevron-down" size={20} color={colors.icon} />
    </Animated.View>
  );
  const headingWords = (
    <Text
      allowFontScaling={fontScaling}
      style={[!pictureHeading && styles.headingWords, { color: colors.title }, text("body", { size: 16, weight: "600" }, titleTypography)]}
    >
      {heading}
    </Text>
  );

  const report = (item: DrawableItem) => {
    tapFor(item.link, { onPress, onPressUrl, onOpenProduct, onOpenScreen })?.();
  };

  const rows = shown.map((item) => (
    <Pressable
      key={item.key}
      accessibilityRole="link"
      accessibilityLabel={item.title}
      onPress={() => report(item)}
      style={({ pressed }) => [styles.row, spacingStyle(rowSpacing, ROW_SPACING), pressed && styles.pressed]}
    >
      <Text allowFontScaling={fontScaling} style={[styles.rowWords, { color: colors.text }, text("body", { size: 14 }, labelTypography)]}>
        {item.title}
      </Text>
      {showChevron ? <Ionicons name="chevron-forward" size={20} color={colors.icon} /> : null}
    </Pressable>
  ));

  const cardWidth = Math.round(screenWidth * numberInRange(cardWidthFraction, 0.15, 0.6, DEFAULTS.cardWidthFraction));
  const cardPictureShape = {
    width: cardWidth,
    aspectRatio: 1,
    borderRadius: numberInRange(cardRadius, 0, 16, DEFAULTS.cardRadius),
    backgroundColor: getThemeValue(imageBackgroundColor, "#F1F1F1"),
  };
  const cardRow = (
    // At most 15 cards: FlatList (FlashList is for lists over 15), every card drawn at once.
    <FlatList
      horizontal
      data={shown}
      keyExtractor={(item) => item.key}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.cards}
      renderItem={({ item, index }) => (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={item.title}
          onPress={() => report(item)}
          style={({ pressed }) => [{ width: cardWidth, marginRight: index === shown.length - 1 ? 0 : 12 }, pressed && styles.pressed]}
        >
          {item.picture ? (
            <Image source={{ uri: item.picture }} resizeMode="cover" style={[styles.cardPicture, cardPictureShape]} />
          ) : (
            <View style={cardPictureShape} />
          )}
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={2}
            style={[styles.cardName, { color: colors.text }, text("body", { size: 13 }, labelTypography)]}
          >
            {item.title}
          </Text>
        </Pressable>
      )}
    />
  );

  const groupHeightStyle = sliding
    ? { height: opening.interpolate({ inputRange: [0, 1], outputRange: [0, groupHeight] }) }
    : open
      ? null
      : { height: 0 };

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      <View
        style={[
          styles.box,
          outlined ? { borderWidth: lineWidth, borderColor: colors.line } : { borderBottomWidth: lineWidth, borderBottomColor: colors.line },
          {
            backgroundColor: rowFill === "transparent" ? undefined : rowFill,
            borderRadius: numberInRange(rowCornerRadius, 0, 16, 0),
          },
        ]}
      >
        {pictureAbove ? <Image source={{ uri: pictureAbove }} resizeMode="cover" style={[styles.headingPicture, pictureShape]} /> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={heading}
          accessibilityState={{ expanded: open }}
          onPress={toggle}
          style={({ pressed }) => [!pictureHeading && [styles.headingRow, spacingStyle(headingSpacing, HEADING_SPACING)], pressed && styles.pressed]}
        >
          {pictureHeading ? (
            <View>
              <Image source={{ uri: pictureHeading }} resizeMode="cover" style={[styles.headingPicture, pictureShape]} />
              <View pointerEvents="none" style={[styles.overPicture, wordsAlign === "center" ? styles.overPictureCentre : styles.overPictureLeft]}>
                <View style={[styles.pill, { backgroundColor: getThemeValue(titlePillColor, "colors.background") }]}>
                  {headingWords}
                  {arrow}
                </View>
              </View>
            </View>
          ) : (
            <>
              {showIcon ? (
                <Ionicons name={(typeof icon === "string" && icon in Ionicons.glyphMap ? icon : DEFAULTS.icon) as IconName} size={22} color={colors.icon} />
              ) : null}
              {headingWords}
              {arrow}
            </>
          )}
        </Pressable>
        <Animated.View
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? "auto" : "no-hide-descendants"}
          pointerEvents={open ? "auto" : "none"}
          style={[styles.groupClip, groupHeightStyle]}
        >
          <View
            testID="menu-accordion-group"
            onLayout={(event: LayoutChangeEvent) => setGroupHeight(Math.round(event.nativeEvent.layout.height))}
            style={[styles.group, { borderTopWidth: lineWidth, borderTopColor: colors.line }]}
          >
            {cards ? cardRow : rows}
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: "hidden" },
  headingRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  headingWords: { flex: 1 },
  headingPicture: { width: "100%" },
  overPicture: { ...StyleSheet.absoluteFillObject, padding: 16 },
  overPictureLeft: { justifyContent: "flex-end", alignItems: "flex-start" },
  overPictureCentre: { justifyContent: "center", alignItems: "center" },
  pill: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, paddingHorizontal: 14 },
  groupClip: { overflow: "hidden" },
  group: { paddingVertical: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowWords: { flex: 1 },
  cards: { paddingHorizontal: 16, paddingVertical: 8 },
  cardPicture: { overflow: "hidden" },
  cardName: { textAlign: "center", marginTop: 8 },
  pressed: { opacity: 0.6 },
});
