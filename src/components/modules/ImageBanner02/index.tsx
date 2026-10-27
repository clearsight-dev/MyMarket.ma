import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type {
  TBoolean,
  TColor,
  TEnum,
  TImage,
  TLink,
  TShopifyCollectionHandle,
  TShopifyProductHandle,
  TSpacing,
  TText,
  TTypography,
  TUrl,
} from "@tiledev/types";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type ImageStyle, type LayoutChangeEvent, type ViewStyle } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

export interface ImageBanner02Props {
  llPath?: string;
  /**
   * The first picture: the big circle at the right in `circles`, the left one side by side. An https://
   * address, or a picture inside the app's code (`data:image/…`). Anything else is a plain circle.
   */
  imageUrl?: TImage;
  /** The second picture: the smaller circle at the lower left in `circles`, the right one side by side. */
  secondImageUrl?: TImage;
  /** Empty hides each. */
  heading?: TText;
  subheading?: TText;
  /** What screen readers say for the banner. Empty: its heading, else the default. */
  accessibilityLabel?: TText;
  /**
   * Where a tap goes (since 2026-10-27, the dashboard's link control): a collection, a product, a page
   * (https only) or one of the app's screens, each through its own callback below. Null, or an empty
   * destination: the banner is pictures, not a link. Unset: the three fields below, as published before.
   */
  link?: TLink;
  /** Before `link` (read only while `link` is unset; no longer in the panel): the collection a tap opens. */
  collectionHandle?: TShopifyCollectionHandle;
  /** Before `link`: a product a tap opens instead of the collection; a page set as well wins. */
  productHandle?: TShopifyProductHandle;
  /** Before `link`: a page a tap opens instead of the product or the collection (https only). */
  linkUrl?: TUrl;
  /** Default: off. */
  hide?: TBoolean;

  /**
   * `circles` (the default): two round pictures that overlap, a big one at the right and a smaller one at
   * the lower left, with the words in a circle of colour at the upper left and a round arrow button
   * between the pictures (the old Circular Double Image Banner). `sideBySide`: the two round pictures
   * side by side, the words centred under them and the arrow button under the words.
   */
  layout?: TEnum<"circles" | "sideBySide">;
  /** The round arrow button: part of the banner's one link, it says there is more. Default: on. */
  showArrow?: TBoolean;
  /** An Ionicons name: the button's arrow. Default: "arrow-forward". */
  arrowIcon?: TText;
  /** The circle behind the words (`circles`). Default: light grey, #E2E2E2. */
  wordsCircleColor?: TColor;
  /** Default: the theme's onBackground. */
  headingColor?: TColor;
  /** Over the default: heading, size 20, bold. */
  headingTypography?: TTypography;
  /** Default: the theme's onBackground. */
  subheadingColor?: TColor;
  /** Over the default: body, size 15, light. */
  subheadingTypography?: TTypography;
  /** The arrow button's circle. Default: the theme's primary. */
  arrowCircleColor?: TColor;
  /** The arrow on it. Default: the theme's onPrimary. */
  arrowColor?: TColor;
  /** Padding and margin of the banner. Default: 16 at the sides, 8 above and below. */
  spacing?: TSpacing;

  /** A tap on a banner that links a collection: the screen opens it, by its handle. */
  onPress?: (collectionHandle: string) => void;
  /** A tap on a banner that links a page (https): the screen opens the page. */
  onPressUrl?: (url: string) => void;
  /** A tap on a banner that links a product: the screen opens it, by its handle. */
  onOpenProduct?: (productHandle: string) => void;
  /** A tap on a banner that links one of the app's screens: the screen opens it, by its name. */
  onOpenScreen?: (screen: string) => void;
}

type IconName = keyof typeof Ionicons.glyphMap;
/** A circle's size and place: drawn by a picture, or by the plain circle in its place. */
type Shape = ImageStyle & ViewStyle;

const DEFAULTS = { accessibilityLabel: "Banner", arrowIcon: "arrow-forward" as IconName };

const SPACING: TSpacing = { paddingTop: 8, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 };

/**
 * The `circles` design, as shares of the banner's width: a square, each circle's size and its top-left
 * corner (the old Circular Double Image Banner, drawn inside the square rather than off its edges).
 */
const CIRCLES = {
  firstPicture: { size: 0.68, left: 0.32, top: 0.04 },
  secondPicture: { size: 0.54, left: 0, top: 0.44 },
  words: { size: 0.4, left: 0.04, top: 0.03 },
  arrow: { size: 0.18, left: 0.45, top: 0.62 },
};
/** Side by side: each picture's share of the width, and the room between them. */
const SIDE_BY_SIDE = { size: 0.48, gap: 0.04 };
/** The arrow button under the words, side by side. */
const ARROW_SIZE = 56;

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

/** An Ionicons name, or the fallback for a name the set doesn't have. */
function iconOrDefault(name: unknown, fallback: IconName): IconName {
  return typeof name === "string" && name.trim() in Ionicons.glyphMap ? (name.trim() as IconName) : fallback;
}

/**
 * Two round pictures and a few words, one link: as overlapping circles with the words in a circle of
 * colour and a round arrow button between the pictures (`circles`, the default), or side by side with
 * the words and the button under them (`sideBySide`). A tap reports the banner's `link` (a collection, a
 * product, a page or a screen) through the callback for its kind, and the screen opens it. A picture that is missing
 * or can't be drawn is a plain circle; with neither picture it draws nothing (a placeholder on dev).
 */
export default function ImageBanner02({
  imageUrl,
  secondImageUrl,
  heading,
  subheading,
  accessibilityLabel,
  link,
  collectionHandle,
  productHandle,
  linkUrl,
  hide = false,
  layout = "circles",
  showArrow = true,
  arrowIcon = DEFAULTS.arrowIcon,
  wordsCircleColor,
  headingColor,
  headingTypography,
  subheadingColor,
  subheadingTypography,
  arrowCircleColor,
  arrowColor,
  spacing,
  onPress,
  onPressUrl,
  onOpenProduct,
  onOpenScreen,
}: ImageBanner02Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  // Only a PM's "on" hides it: a bad publish never takes the banner away.
  if (hide === true) return null;
  const first = drawableAddress(imageUrl);
  const second = drawableAddress(secondImageUrl);
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod.
  if (!first && !second) return <EmptyTilePlaceholder tileName="ImageBanner02" height={300} message="Add two pictures in the dashboard" />;

  const outer = spacingStyle(spacing, SPACING);
  // Until the banner has been measured, the screen less its own sides.
  const sides = Number(outer.paddingLeft ?? 0) + Number(outer.paddingRight ?? 0) + Number(outer.marginLeft ?? 0) + Number(outer.marginRight ?? 0);
  const width = measuredWidth || Math.max(0, screenWidth - sides);
  // Anything off the list (a bad publish included) is the circles.
  const sideBySide = layout === "sideBySide";
  const headingWords = wordsOf(heading);
  const lineWords = wordsOf(subheading);
  const label = wordsOf(accessibilityLabel) || headingWords || DEFAULTS.accessibilityLabel;
  // Where a tap goes: the banner's link, or, while it has none, what the fields before it said.
  const openers = { onPress, onPressUrl, onOpenProduct, onOpenScreen };
  const tap = tapFor(link !== undefined ? link : linkFromOldFields(linkUrl, productHandle, collectionHandle, openers), openers);
  // Only a PM's "off" takes the arrow away.
  const arrowShown = showArrow !== false;
  const colors = {
    wordsCircle: getThemeValue(wordsCircleColor, "#E2E2E2"),
    heading: getThemeValue(headingColor, "colors.onBackground"),
    line: getThemeValue(subheadingColor, "colors.onBackground"),
    arrowCircle: getThemeValue(arrowCircleColor, "colors.primary"),
    arrow: getThemeValue(arrowColor, "colors.onPrimary"),
    placeholder: "#F1F1F1",
  };

  const circle = (size: number): Shape => ({ width: size, height: size, borderRadius: size / 2, overflow: "hidden" });
  /** A round picture, or a plain circle in its place. */
  const picture = (address: string | null, size: number, place: Shape | null, testID: string) =>
    address ? (
      <Image testID={testID} source={{ uri: address }} resizeMode="cover" style={[circle(size), place]} />
    ) : (
      <View testID={testID} style={[circle(size), { backgroundColor: colors.placeholder }, place]} />
    );
  const words = (lines: { heading: number; line: number }) =>
    headingWords || lineWords ? (
      <>
        {headingWords ? (
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={lines.heading}
            style={[styles.centred, { color: colors.heading }, text("heading", { size: 20, weight: "700" }, headingTypography)]}
          >
            {headingWords}
          </Text>
        ) : null}
        {lineWords ? (
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={lines.line}
            style={[styles.centred, { color: colors.line, marginTop: headingWords ? 4 : 0 }, text("body", { size: 15, weight: "300" }, subheadingTypography)]}
          >
            {lineWords}
          </Text>
        ) : null}
      </>
    ) : null;
  const arrow = (size: number, place: Shape | null) =>
    arrowShown ? (
      <View testID="image-banner-arrow" style={[circle(size), styles.arrowCircle, { backgroundColor: colors.arrowCircle }, place]}>
        <Ionicons name={iconOrDefault(arrowIcon, DEFAULTS.arrowIcon)} size={Math.round(size * 0.4)} color={colors.arrow} />
      </View>
    ) : null;

  let content: ReactNode;
  if (sideBySide) {
    const size = Math.floor(width * SIDE_BY_SIDE.size);
    const wordsShown = words({ heading: 2, line: 3 });
    content = (
      <>
        <View style={[styles.pair, { gap: Math.max(0, width - 2 * size) }]}>
          {picture(first, size, null, "image-banner-first-picture")}
          {picture(second, size, null, "image-banner-second-picture")}
        </View>
        {wordsShown ? <View style={styles.wordsUnder}>{wordsShown}</View> : null}
        {arrow(ARROW_SIZE, styles.arrowUnder)}
      </>
    );
  } else {
    // A square of the banner's width, each circle placed in it by its share of the width.
    const at = (share: { size: number; left: number; top: number }) => ({
      size: Math.round(width * share.size),
      place: { position: "absolute", left: Math.round(width * share.left), top: Math.round(width * share.top) } as Shape,
    });
    const firstPicture = at(CIRCLES.firstPicture);
    const secondPicture = at(CIRCLES.secondPicture);
    const wordsCircle = at(CIRCLES.words);
    const arrowCircle = at(CIRCLES.arrow);
    const wordsShown = words({ heading: 2, line: 2 });
    // The big picture behind, the smaller over it, the words over both, the arrow on top.
    content = (
      <View style={{ width, height: width }}>
        {picture(first, firstPicture.size, firstPicture.place, "image-banner-first-picture")}
        {picture(second, secondPicture.size, secondPicture.place, "image-banner-second-picture")}
        {wordsShown ? (
          <View
            testID="image-banner-words-circle"
            style={[circle(wordsCircle.size), styles.wordsCircle, { backgroundColor: colors.wordsCircle }, wordsCircle.place]}
          >
            {wordsShown}
          </View>
        ) : null}
        {arrow(arrowCircle.size, arrowCircle.place)}
      </View>
    );
  }

  const measure = (event: LayoutChangeEvent) => setMeasuredWidth(Math.round(event.nativeEvent.layout.width));
  return (
    <View style={outer}>
      {tap ? (
        <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={tap} onLayout={measure} style={({ pressed }) => pressed && styles.pressed}>
          {content}
        </Pressable>
      ) : (
        <View accessible accessibilityRole="image" accessibilityLabel={label} onLayout={measure}>
          {content}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centred: { textAlign: "center" },
  // The words in their circle: in its middle, with room so they never touch its edge.
  wordsCircle: { alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  arrowCircle: { alignItems: "center", justifyContent: "center" },
  pair: { flexDirection: "row" },
  wordsUnder: { alignItems: "center", paddingTop: 16, paddingHorizontal: 8 },
  arrowUnder: { alignSelf: "center", marginTop: 12 },
  pressed: { opacity: 0.85 },
});
