import { Image } from "@tiledev/react-native-performant-image";
import type {
  TBoolean,
  TColor,
  TEnum,
  TImage,
  TNumber,
  TShopifyCollectionHandle,
  TShopifyProductHandle,
  TSpacing,
  TText,
  TTypography,
  TUrl,
} from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

export interface ImageBanner01Props {
  llPath?: string;
  /**
   * The picture: an https:// address, or a picture inside the app's code (a `data:image/…` address, for
   * one that must show with no network and in the web preview). Anything else draws nothing.
   */
  imageUrl?: TImage;
  /**
   * The picture's width over its height, 0.25–10 (default 480/697, a tall portrait; 8 a thin strip across
   * the screen). Anything else: the default.
   */
  aspectRatio?: TNumber;
  /** What screen readers say for the banner. Empty: its heading, else the default. */
  accessibilityLabel?: TText;
  /** The collection a tap opens, by its Shopify handle. Empty: the banner is a picture, not a link. */
  collectionHandle?: TShopifyCollectionHandle;
  /** A page a tap opens instead of the collection (https only), through `onPressUrl`. */
  linkUrl?: TUrl;
  /**
   * A product a tap opens instead of the collection, by its Shopify handle, through `onOpenProduct`.
   * A page (`linkUrl`) set as well wins. Empty: none.
   */
  productHandle?: TShopifyProductHandle;
  /** Default: off. */
  hide?: TBoolean;
  /** Corner radius, 0–24 (default 0, square). */
  cornerRadius?: TNumber;
  /**
   * Padding and margin of the banner. Default: none, edge to edge. With a card border, the padding is
   * inside the card and the margin outside it.
   */
  spacing?: TSpacing;
  /** A border round the whole banner, making it a card: 0–4 (default 0, none). */
  cardBorderWidth?: TNumber;
  /** The card's border. Default: "colors.border". */
  cardBorderColor?: TColor;

  /**
   * `picture` (the default): the picture alone. `wordsOver`: the heading, line and button over the
   * picture, which is one link. `wordsBeside`: the picture beside a column with them, where only the
   * button is a link. `wordsAbove`: them above the picture, centred, the whole banner one link (a sale's
   * card, with a card border). `wordsBelow`: them under the picture, centred, the whole banner one link;
   * on a colour of their own (`wordsBackgroundColor`), or in a card over the picture's foot (`wordsOverlap`).
   */
  layout?: TEnum<"picture" | "wordsOver" | "wordsBeside" | "wordsAbove" | "wordsBelow">;
  /** Which side the picture takes in `wordsBeside`: `left` (default) or `right`. */
  picturePosition?: TEnum<"left" | "right">;
  /** Empty hides each. */
  heading?: TText;
  subheading?: TText;
  buttonLabel?: TText;
  /**
   * Where the words sit over the picture: its `bottom` (default), its `top`, or its `middle`, halfway
   * down (a thin strip's words).
   */
  wordsPosition?: TEnum<"top" | "middle" | "bottom">;
  /** How far the words sit from the top or bottom edge, 0–300 (default 24). Not in the middle. */
  wordsOffset?: TNumber;
  /** Default: centred over, above or under the picture; left beside it, or with the button beside the words. */
  wordsAlign?: TEnum<"left" | "center">;
  /**
   * Round the words. Default: 16 at the sides over the picture; 16 on the inner side beside it; 16
   * under them above it, between them and the picture; 16 above them under it, or, on a colour or in a
   * card, 12 above and below and 16 at the sides (and the card 16 in from the picture's sides).
   */
  wordsSpacing?: TSpacing;
  /**
   * Under the picture (`wordsBelow`): how far the words rise over its foot as a card, 0–160 (default 0:
   * under it). The card is the words' colour, else the page's.
   */
  wordsOverlap?: TNumber;
  /** Behind the words under the picture (`wordsBelow`), joined to its foot. Default: none. */
  wordsBackgroundColor?: TColor;
  /** Between the heading and the line, 0–24 (default 4). */
  wordsGap?: TNumber;
  /** Before the button: above it, or at its left beside the words; 0–40 (default 10). */
  buttonGap?: TNumber;
  /** The heading's lines: "0" (default) for no limit, else 1–3. */
  headingLines?: TEnum<"0" | "1" | "2" | "3">;
  /** Default: the colour on the brand over the picture, the text colour beside it. */
  headingColor?: TColor;
  headingTypography?: TTypography;
  /** Default: as the heading. */
  subheadingColor?: TColor;
  subheadingTypography?: TTypography;
  /** Default: "colors.primary". */
  buttonColor?: TColor;
  /** Default: "colors.onPrimary". */
  buttonTextColor?: TColor;
  buttonBorderColor?: TColor;
  /** 0–2 (default 0, none). */
  buttonBorderWidth?: TNumber;
  /** 0–24 (default 0, square). */
  buttonCornerRadius?: TNumber;
  /** `fit` (default) its words, or the `full` width of the words. */
  buttonWidth?: TEnum<"fit" | "full">;
  /**
   * The button `below` the words (default), or `beside` them at their right. Over, above or under the
   * picture; beside the picture it stays under the words.
   */
  buttonPosition?: TEnum<"below" | "beside">;
  buttonTypography?: TTypography;
  /** A dark fade over the picture: `none` (default), from `scrimStart` down to the `bottom`, or the `full` height. */
  scrim?: TEnum<"none" | "bottom" | "full">;
  /** The fade's darkness at the foot, 0–1 (default 0.5). */
  scrimOpacity?: TNumber;
  /** Where a `bottom` fade starts, as a share of the height, 0–0.9 (default 0.5). */
  scrimStart?: TNumber;
  /** The banner's ground beside the picture (`wordsBeside`), and behind the words and picture above or under it. Default: none. */
  backgroundColor?: TColor;
  /**
   * A small logo on a tag in a corner of the picture: an https:// address or a picture inside the app's
   * code. Empty (the default), or anything else: none. It draws once its shape is known.
   */
  logoUrl?: TImage;
  /** Which corner of the picture: `topLeft` (default), `topRight`, `bottomLeft` or `bottomRight`. */
  logoPosition?: TEnum<"topLeft" | "topRight" | "bottomLeft" | "bottomRight">;
  /** How wide the logo draws, 40–200 (default 80). Its height follows from its shape. */
  logoWidth?: TNumber;
  /** The tag behind the logo. Default: "colors.background". */
  logoBackgroundColor?: TColor;

  /** A tap, with the banner's collection: the screen opens it. Only when there is a collection. */
  onPress?: (collectionHandle: string) => void;
  /** A tap on a banner with `linkUrl`: the screen opens the page. */
  onPressUrl?: (url: string) => void;
  /** A tap on a banner with `productHandle` (and no page): the screen opens the product. */
  onOpenProduct?: (productHandle: string) => void;
}

const DEFAULTS = { accessibilityLabel: "Banner", aspectRatio: 480 / 697 };

/** The logo tag's logo: how wide it draws, and the shapes it is held to. */
const LOGO_WIDTH = { min: 40, max: 200, default: 80 };
const LOGO_SHAPE = { min: 0.25, max: 10 };

const SPACING: TSpacing = {};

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

/** Only an https:// address or a picture in the code can be drawn; anything else is no picture. */
function drawableAddress(imageUrl: unknown): string | null {
  if (typeof imageUrl !== "string") return null;
  const address = imageUrl.trim();
  return /^https:\/\//i.test(address) || /^data:image\//i.test(address) ? address : null;
}

/** Words the PM set, trimmed; anything else is none. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * The logo's width over its height, measured from the picture: nothing until it is known, so the logo
 * never draws at a wrong size and then jumps.
 */
function useLogoShape(address: string | null): number | null {
  const [measuredShape, setMeasuredShape] = useState<{ address: string; shape: number } | null>(null);
  useEffect(() => {
    if (!address) return;
    let stillMounted = true;
    Image.getSize(
      address,
      (pictureWidth, pictureHeight) => {
        if (stillMounted && pictureWidth > 0 && pictureHeight > 0) setMeasuredShape({ address, shape: pictureWidth / pictureHeight });
      },
      () => undefined,
    );
    return () => {
      stillMounted = false;
    };
  }, [address]);
  if (!address || measuredShape?.address !== address) return null;
  return Math.min(LOGO_SHAPE.max, Math.max(LOGO_SHAPE.min, measuredShape.shape));
}

/**
 * One picture across the screen at its own shape, so nothing below it jumps when it loads, alone or
 * with words: over the picture, above or under it (the whole banner one link), or beside it (the button
 * the link). A tap reports the banner's page (`linkUrl`), else its product (`productHandle`), else its
 * collection, and the screen opens it. A card border (`cardBorderWidth`) frames the whole banner, the
 * spacing's padding inside it. A small logo can sit on a tag in a corner of the picture. Without a
 * picture it draws nothing.
 */
export default function ImageBanner01({
  imageUrl,
  aspectRatio,
  accessibilityLabel,
  collectionHandle,
  linkUrl,
  productHandle,
  hide = false,
  cornerRadius,
  spacing,
  cardBorderWidth,
  cardBorderColor = "colors.border",
  layout = "picture",
  picturePosition = "left",
  heading,
  subheading,
  buttonLabel,
  wordsPosition = "bottom",
  wordsOffset,
  wordsAlign,
  wordsSpacing,
  wordsGap,
  buttonGap,
  headingLines = "0",
  headingColor,
  headingTypography,
  subheadingColor,
  subheadingTypography,
  buttonColor = "colors.primary",
  buttonTextColor = "colors.onPrimary",
  buttonBorderColor,
  buttonBorderWidth,
  buttonCornerRadius,
  buttonWidth = "fit",
  buttonPosition = "below",
  buttonTypography,
  scrim = "none",
  scrimOpacity,
  scrimStart,
  backgroundColor,
  wordsOverlap,
  wordsBackgroundColor,
  logoUrl,
  logoPosition = "topLeft",
  logoWidth,
  logoBackgroundColor,
  onPress,
  onPressUrl,
  onOpenProduct,
}: ImageBanner01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const address = drawableAddress(imageUrl);
  const logoAddress = drawableAddress(logoUrl);
  // Before the early return, so hiding never changes the hook order.
  const logoShape = useLogoShape(hide || !address ? null : logoAddress);
  if (hide) return null;
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (!address) return <EmptyTilePlaceholder tileName="ImageBanner01" height={200} message="Add a picture in the dashboard" />;

  const mode =
    layout === "wordsOver" || layout === "wordsBeside" || layout === "wordsAbove" || layout === "wordsBelow" ? layout : "picture";
  const shape = numberInRange(aspectRatio, 0.25, 10, DEFAULTS.aspectRatio);
  const radius = numberInRange(cornerRadius, 0, 24, 0);
  const headingWords = mode === "picture" ? "" : wordsOf(heading);
  const lineWords = mode === "picture" ? "" : wordsOf(subheading);
  const buttonWords = mode === "picture" ? "" : wordsOf(buttonLabel);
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

  const over = mode === "wordsOver";
  const above = mode === "wordsAbove";
  const below = mode === "wordsBelow";
  // The button at the words' right: over, above or under the picture, with words to sit beside.
  const buttonBeside = buttonPosition === "beside" && mode !== "wordsBeside" && !!buttonWords && !!(headingWords || lineWords);
  const centred = wordsAlign === "center" || (wordsAlign !== "left" && (over || above || below) && !buttonBeside);
  const lines = Math.round(numberInRange(headingLines, 0, 3, 0));
  const inkDefault = over ? "colors.onPrimary" : "colors.text";
  const headingInk = getThemeValue(typeof headingColor === "string" && headingColor.trim() ? headingColor : inkDefault);
  const lineInk = getThemeValue(typeof subheadingColor === "string" && subheadingColor.trim() ? subheadingColor : (headingColor ?? inkDefault));
  const borderWidth = numberInRange(buttonBorderWidth, 0, 2, 0);
  const full = buttonWidth === "full";
  const button = buttonWords ? (
    <View
      style={[
        styles.button,
        {
          backgroundColor: getThemeValue(buttonColor),
          borderRadius: numberInRange(buttonCornerRadius, 0, 24, 0),
          borderWidth,
          borderColor: borderWidth && buttonBorderColor ? getThemeValue(buttonBorderColor) : "transparent",
          alignSelf: buttonBeside ? "center" : full ? "stretch" : centred ? "center" : "flex-start",
          ...(buttonBeside ? { marginLeft: numberInRange(buttonGap, 0, 40, 10) } : { marginTop: numberInRange(buttonGap, 0, 40, 10) }),
        },
      ]}
    >
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={1}
        style={[styles.centred, { color: getThemeValue(buttonTextColor) }, text("body", { size: 14 }, buttonTypography)]}
      >
        {buttonWords}
      </Text>
    </View>
  ) : null;
  const headingAndLine = (
    <>
      {headingWords ? (
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={lines || undefined}
          style={[centred && styles.centred, { color: headingInk }, text("heading", { size: 24, weight: "700" }, headingTypography)]}
        >
          {headingWords}
        </Text>
      ) : null}
      {lineWords ? (
        <Text
          allowFontScaling={fontScaling}
          style={[
            centred && styles.centred,
            { color: lineInk, marginTop: headingWords ? numberInRange(wordsGap, 0, 24, 4) : 0 },
            text("body", { size: 16 }, subheadingTypography),
          ]}
        >
          {lineWords}
        </Text>
      ) : null}
    </>
  );
  const words = buttonBeside ? (
    // The heading and line in a column, the button at its right.
    <View style={styles.wordsAndButton}>
      <View style={[styles.wordsColumn, { alignItems: centred ? "center" : "flex-start" }]}>{headingAndLine}</View>
      {button}
    </View>
  ) : headingWords || lineWords || button ? (
    <>
      {headingAndLine}
      {button}
    </>
  ) : null;

  const pictureImage = (corners: number) => (
    <Image
      source={{ uri: address }}
      resizeMode="cover"
      style={[styles.picture, { aspectRatio: shape, borderRadius: corners }]}
    />
  );
  const image = pictureImage(radius);

  // The logo's tag, in its corner of the picture, rounded where the picture is.
  const logoAt = logoPosition === "topRight" || logoPosition === "bottomLeft" || logoPosition === "bottomRight" ? logoPosition : "topLeft";
  const logoTag =
    logoAddress && logoShape ? (
      <View
        pointerEvents="none"
        style={[
          styles.logoTag,
          logoAt === "topLeft" && { top: 0, left: 0, borderTopLeftRadius: radius },
          logoAt === "topRight" && { top: 0, right: 0, borderTopRightRadius: radius },
          logoAt === "bottomLeft" && { bottom: 0, left: 0, borderBottomLeftRadius: radius },
          logoAt === "bottomRight" && { bottom: 0, right: 0, borderBottomRightRadius: radius },
          { backgroundColor: getThemeValue(wordsOf(logoBackgroundColor) || "colors.background") },
        ]}
      >
        <Image
          source={{ uri: logoAddress }}
          resizeMode="contain"
          style={{ width: numberInRange(logoWidth, LOGO_WIDTH.min, LOGO_WIDTH.max, LOGO_WIDTH.default), aspectRatio: logoShape }}
        />
      </View>
    ) : null;
  /** The picture with its logo tag over it, when it has one. */
  const withLogo = (picture: ReactNode) =>
    logoTag ? (
      <View>
        {picture}
        {logoTag}
      </View>
    ) : (
      picture
    );
  const fade = numberInRange(scrimOpacity, 0, 1, 0.5);
  const shade =
    over && (scrim === "bottom" || scrim === "full") && fade > 0 ? (
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(0,0,0,0)", `rgba(0,0,0,${fade})`]}
        locations={[scrim === "full" ? 0 : numberInRange(scrimStart, 0, 0.9, 0.5), 1]}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
    ) : null;

  // The card round the whole banner sits on the view that carries the spacing: its padding is inside the
  // border, its margin outside. No border (the default) leaves the spacing as it was.
  const cardWidth = numberInRange(cardBorderWidth, 0, 4, 0);
  const cardInk = typeof cardBorderColor === "string" && cardBorderColor.trim() ? cardBorderColor : "colors.border";
  const outer = {
    ...spacingStyle(spacing, SPACING),
    ...(cardWidth > 0 ? { borderWidth: cardWidth, borderColor: getThemeValue(cardInk) } : {}),
  };
  const linked = (content: ReactNode, style: object, name: string) =>
    tap ? (
      <Pressable accessibilityRole="link" accessibilityLabel={name} onPress={tap} style={({ pressed }) => [style, pressed && styles.pressed]}>
        {content}
      </Pressable>
    ) : (
      <View accessible accessibilityRole="image" accessibilityLabel={name} style={style}>
        {content}
      </View>
    );

  if (mode === "wordsBeside") {
    const column = spacingStyle(wordsSpacing, picturePosition === "right" ? { paddingRight: 16 } : { paddingLeft: 16 });
    return (
      <View
        style={[
          outer,
          styles.beside,
          picturePosition === "right" && styles.besideReversed,
          backgroundColor ? { backgroundColor: getThemeValue(backgroundColor) } : null,
        ]}
      >
        <View style={styles.half} accessible accessibilityRole="image" accessibilityLabel={label}>
          {withLogo(image)}
        </View>
        <View style={[styles.half, column, { alignItems: centred ? "center" : "flex-start" }]}>
          {headingWords || lineWords ? (
            <>
              {headingWords ? (
                <Text
                  allowFontScaling={fontScaling}
                  numberOfLines={lines || undefined}
                  style={[centred && styles.centred, { color: headingInk }, text("heading", { size: 24, weight: "700" }, headingTypography)]}
                >
                  {headingWords}
                </Text>
              ) : null}
              {lineWords ? (
                <Text
                  allowFontScaling={fontScaling}
                  style={[
                    centred && styles.centred,
                    { color: lineInk, marginTop: headingWords ? numberInRange(wordsGap, 0, 24, 4) : 0 },
                    text("body", { size: 16 }, subheadingTypography),
                  ]}
                >
                  {lineWords}
                </Text>
              ) : null}
            </>
          ) : null}
          {/* Beside the picture only the button is a link; without one the words are words. */}
          {button ? linked(button, full ? styles.fullWidth : {}, buttonWords) : null}
        </View>
      </View>
    );
  }

  if (above) {
    // The words, then the picture under them; the whole banner one link (a sale's card).
    const wordsBlock = spacingStyle(wordsSpacing, { paddingBottom: 16 });
    const ground = backgroundColor ? { backgroundColor: getThemeValue(backgroundColor) } : {};
    return linked(
      <>
        {words ? <View style={[wordsBlock, { alignItems: centred ? "center" : "flex-start" }]}>{words}</View> : null}
        {withLogo(image)}
      </>,
      { ...outer, ...ground },
      label,
    );
  }

  if (below) {
    // The picture, then the words under it; the whole banner one link. On a colour of their own the words
    // are a box joined to the picture's foot, rounded with it; risen over its foot, a card in from its sides.
    const overlap = numberInRange(wordsOverlap, 0, 160, 0);
    const card = overlap > 0;
    const wordsInk = wordsOf(wordsBackgroundColor);
    const onColour = card || !!wordsInk;
    const joined = onColour && !card;
    const boxRoom: TSpacing = { paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 16 };
    const wordsBlock = spacingStyle(wordsSpacing, card ? { ...boxRoom, marginRight: 16, marginLeft: 16 } : onColour ? boxRoom : { paddingTop: 16 });
    const ground = backgroundColor ? { backgroundColor: getThemeValue(backgroundColor) } : {};
    const wordsUnder = words ? (
      <View
        style={[
          wordsBlock,
          { alignItems: centred ? "center" : "flex-start" },
          onColour ? { backgroundColor: getThemeValue(wordsInk || "colors.background") } : null,
          card ? { marginTop: (wordsBlock.marginTop ?? 0) - overlap, borderRadius: radius } : null,
        ]}
      >
        {words}
      </View>
    ) : null;
    const content =
      joined && radius > 0 ? (
        <View style={[styles.joined, { borderRadius: radius }]}>
          {withLogo(pictureImage(0))}
          {wordsUnder}
        </View>
      ) : (
        <>
          {withLogo(joined ? pictureImage(0) : image)}
          {wordsUnder}
        </>
      );
    return linked(content, { ...outer, ...ground }, label);
  }

  const offset = numberInRange(wordsOffset, 0, 300, 24);
  const block = spacingStyle(wordsSpacing, { paddingLeft: 16, paddingRight: 16 });
  const picture =
    words || shade || logoTag ? (
      <View>
        {image}
        {shade}
        {logoTag}
        {words ? (
          <View
            pointerEvents="none"
            style={[
              styles.words,
              block,
              wordsPosition === "middle" ? styles.wordsInMiddle : wordsPosition === "top" ? { top: offset } : { bottom: offset },
              { alignItems: centred ? "center" : "flex-start" },
            ]}
          >
            {words}
          </View>
        ) : null}
      </View>
    ) : (
      image
    );
  return linked(picture, outer, label);
}

const styles = StyleSheet.create({
  picture: { width: "100%", overflow: "hidden" },
  words: { position: "absolute", left: 0, right: 0 },
  // Halfway down the picture: the words' box as tall as the picture, its words centred in it.
  wordsInMiddle: { top: 0, bottom: 0, justifyContent: "center" },
  centred: { textAlign: "center" },
  button: { paddingVertical: 12, paddingHorizontal: 20 },
  beside: { flexDirection: "row", alignItems: "center" },
  besideReversed: { flexDirection: "row-reverse" },
  half: { flex: 1 },
  fullWidth: { alignSelf: "stretch" },
  pressed: { opacity: 0.85 },
  wordsAndButton: { flexDirection: "row", alignItems: "center", alignSelf: "stretch" },
  wordsColumn: { flex: 1 },
  // The picture and the words' box under it, as one piece with the picture's corners.
  joined: { overflow: "hidden" },
  logoTag: { position: "absolute", paddingVertical: 6, paddingHorizontal: 10 },
});
