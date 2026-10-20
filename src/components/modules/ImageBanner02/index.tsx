import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type {
  TBoolean,
  TColor,
  TEnum,
  TImage,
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
  /** The collection a tap opens, by its Shopify handle. Empty: the banner is pictures, not a link. */
  collectionHandle?: TShopifyCollectionHandle;
  /** A product a tap opens instead of the collection, by its Shopify handle. A page set as well wins. */
  productHandle?: TShopifyProductHandle;
  /** A page a tap opens instead of the product or the collection (https only). */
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
  /** The circle behind the words (`circles`). Default: "colors.brandSoft". */
  wordsCircleColor?: TColor;
  /** Default: "colors.text". */
  headingColor?: TColor;
  /** Over the default: heading, size 20, bold. */
  headingTypography?: TTypography;
  /** Default: "colors.text". */
  subheadingColor?: TColor;
  /** Over the default: body, size 15, light. */
  subheadingTypography?: TTypography;
  /** The arrow button's circle. Default: "colors.primary". */
  arrowCircleColor?: TColor;
  /** The arrow on it. Default: "colors.onPrimary". */
  arrowColor?: TColor;
  /** Padding and margin of the banner. Default: 16 at the sides, 8 above and below. */
  spacing?: TSpacing;

  /** A tap, with the banner's collection: the screen opens it. Only when there is a collection. */
  onPress?: (collectionHandle: string) => void;
  /** A tap on a banner with `linkUrl`: the screen opens the page. */
  onPressUrl?: (url: string) => void;
  /** A tap on a banner with `productHandle` (and no page): the screen opens the product. */
  onOpenProduct?: (productHandle: string) => void;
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

/** An Ionicons name, or the fallback for a name the set doesn't have. */
function iconOrDefault(name: unknown, fallback: IconName): IconName {
  return typeof name === "string" && name.trim() in Ionicons.glyphMap ? (name.trim() as IconName) : fallback;
}

/** A colour the PM set, else the fallback (an emptied colour is the fallback). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

/**
 * Two round pictures and a few words, one link: as overlapping circles with the words in a circle of
 * colour and a round arrow button between the pictures (`circles`, the default), or side by side with
 * the words and the button under them (`sideBySide`). A tap reports the banner's page (`linkUrl`), else
 * its product (`productHandle`), else its collection, and the screen opens it. A picture that is missing
 * or can't be drawn is a plain circle; with neither picture it draws nothing (a placeholder on dev).
 */
export default function ImageBanner02({
  imageUrl,
  secondImageUrl,
  heading,
  subheading,
  accessibilityLabel,
  collectionHandle,
  productHandle,
  linkUrl,
  hide = false,
  layout = "circles",
  showArrow = true,
  arrowIcon = DEFAULTS.arrowIcon,
  wordsCircleColor = "colors.brandSoft",
  headingColor = "colors.text",
  headingTypography,
  subheadingColor = "colors.text",
  subheadingTypography,
  arrowCircleColor = "colors.primary",
  arrowColor = "colors.onPrimary",
  spacing,
  onPress,
  onPressUrl,
  onOpenProduct,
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
  const handle = wordsOf(collectionHandle);
  const product = wordsOf(productHandle);
  const page = /^https:\/\//i.test(wordsOf(linkUrl)) ? wordsOf(linkUrl) : "";
  // Where a tap goes: the page when there is one and a way to open it, else the product, else the collection.
  const tap =
    page && onPressUrl
      ? () => onPressUrl(page)
      : product && onOpenProduct
        ? () => onOpenProduct(product)
        : handle && onPress
          ? () => onPress(handle)
          : null;
  // Only a PM's "off" takes the arrow away.
  const arrowShown = showArrow !== false;
  const colors = {
    wordsCircle: getThemeValue(colorOr(wordsCircleColor, "colors.brandSoft")),
    heading: getThemeValue(colorOr(headingColor, "colors.text")),
    line: getThemeValue(colorOr(subheadingColor, "colors.text")),
    arrowCircle: getThemeValue(colorOr(arrowCircleColor, "colors.primary")),
    arrow: getThemeValue(colorOr(arrowColor, "colors.onPrimary")),
    placeholder: getThemeValue("colors.surface"),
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
