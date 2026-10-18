import { Image } from "@tiledev/react-native-performant-image";
import type {
  TBoolean,
  TColor,
  TEnum,
  TImage,
  TList,
  TNumber,
  TShopifyCollectionHandle,
  TSpacing,
  TText,
  TTypography,
  TUrl,
} from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useTheme } from "@/core/providers";

/** One slide: its picture, its words (each optional) and where a tap goes. */
export interface BannerSlide {
  /** An https:// address, or a picture inside the app's code (`data:image/…`). A slide without one is left out. */
  imageUrl?: TImage;
  heading?: TText;
  subheading?: TText;
  buttonLabel?: TText;
  /** The collection a tap opens, by its Shopify handle. */
  collectionHandle?: TShopifyCollectionHandle;
  /** A page a tap opens instead of the collection (https only). */
  linkUrl?: TUrl;
}

export interface BannerCarousel01Props {
  llPath?: string;
  /** The slides, in order, at most 10. Empty (the default): the carousel draws nothing. */
  slides?: TList<BannerSlide>;
  /** What screen readers call the carousel. Default: "Banners". */
  accessibilityLabel?: TText;
  /** Default: off. */
  hide?: TBoolean;

  /**
   * `wordsOver` (the default): each slide's heading, line and button over its picture. `wordsBelow`: the
   * picture, then its words under it.
   */
  layout?: TEnum<"wordsOver" | "wordsBelow">;
  /** Each picture's width over its height, 0.25–4 (default 16/9, a wide strip). Anything else: the default. */
  aspectRatio?: TNumber;
  /** A slide's width as a share of the carousel's, 0.3–1 (default 1, one slide at a time). Under 1 the next slide peeks in. */
  slideWidthFraction?: TNumber;
  /** Between slides, 0–24 (default 0; 12 when the next slide peeks in). */
  gap?: TNumber;
  /** Corner radius, 0–24 (default 0, square). */
  cornerRadius?: TNumber;
  /** Padding and margin round the carousel. Default: none, edge to edge. */
  spacing?: TSpacing;

  /** Move to the next slide by itself. Default: off. Moves only while the screen says so (`playing`). */
  autoplay?: TBoolean;
  /** How long each slide shows before the next, 2–10 seconds (default 4). */
  autoplaySeconds?: TNumber;
  /** A dot per slide, the current one marked. Default: on. */
  showDots?: TBoolean;
  /** Where the dots sit: `below` the slides (default) or `over` the foot of the pictures. */
  dotsPosition?: TEnum<"below" | "over">;
  /** Default: "colors.border". */
  dotColor?: TColor;
  /** The current slide's dot. Default: "colors.text" below the slides, "colors.onPrimary" over them. */
  activeDotColor?: TColor;

  /** Where the words sit over the picture: its `bottom` (default) or `top`. */
  wordsPosition?: TEnum<"top" | "bottom">;
  /** How far the words sit from that edge, 0–300 (default 24). */
  wordsOffset?: TNumber;
  /** Default: centred. */
  wordsAlign?: TEnum<"left" | "center">;
  /** Round the words. Default: 16 at the sides over the picture; 12 above and 16 at the sides below it. */
  wordsSpacing?: TSpacing;
  /** The heading's lines: "0" (default) for no limit, else 1–3. */
  headingLines?: TEnum<"0" | "1" | "2" | "3">;
  /** Default: the colour on the brand over the picture, the text colour below it. */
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
  buttonTypography?: TTypography;
  /** A dark fade over each picture (words over it): `none` (default), from `scrimStart` down to the `bottom`, or the `full` height. */
  scrim?: TEnum<"none" | "bottom" | "full">;
  /** The fade's darkness at the foot, 0–1 (default 0.5). */
  scrimOpacity?: TNumber;
  /** Where a `bottom` fade starts, as a share of the height, 0–0.9 (default 0.5). */
  scrimStart?: TNumber;

  /** The screen is showing: only then does `autoplay` move the slides. The screen sets it. */
  playing?: boolean;
  /** A tap on a slide with a collection: the screen opens it. */
  onPress?: (collectionHandle: string) => void;
  /** A tap on a slide with `linkUrl`: the screen opens the page. */
  onPressUrl?: (url: string) => void;
}

const DEFAULTS = { accessibilityLabel: "Banners", aspectRatio: 16 / 9, maxSlides: 10 };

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

/** A slide the carousel can draw: one with a picture, its words trimmed. */
interface DrawableSlide {
  key: string;
  address: string;
  heading: string;
  subheading: string;
  buttonLabel: string;
  collectionHandle: string;
  page: string;
}

/** The slides with a picture, in order, at most 10. A publish may send anything, so each is checked. */
function drawableSlides(slides: unknown): DrawableSlide[] {
  if (!Array.isArray(slides)) return [];
  const out: DrawableSlide[] = [];
  for (const slide of slides) {
    if (out.length === DEFAULTS.maxSlides) break;
    if (!slide || typeof slide !== "object") continue;
    const { imageUrl, heading, subheading, buttonLabel, collectionHandle, linkUrl } = slide as BannerSlide;
    const address = drawableAddress(imageUrl);
    if (!address) continue;
    const page = wordsOf(linkUrl);
    out.push({
      key: `${out.length}-${address}`,
      address,
      heading: wordsOf(heading),
      subheading: wordsOf(subheading),
      buttonLabel: wordsOf(buttonLabel),
      collectionHandle: wordsOf(collectionHandle),
      page: /^https:\/\//i.test(page) ? page : "",
    });
  }
  return out;
}

/**
 * Pictures that slide sideways, one at a time or with the next one peeking in, each alone or with a
 * heading, a line and a button over or under it, and a dot per slide. A tap reports the slide's page
 * (`linkUrl`), else its collection, and the screen opens it. With `autoplay` it moves on by itself every
 * few seconds, only while the screen is showing (`playing`), and waits while the shopper swipes.
 * Without a slide that has a picture it draws nothing.
 */
export default function BannerCarousel01({
  slides,
  accessibilityLabel,
  hide = false,
  layout = "wordsOver",
  aspectRatio,
  slideWidthFraction,
  gap,
  cornerRadius,
  spacing,
  autoplay = false,
  autoplaySeconds,
  showDots = true,
  dotsPosition = "below",
  dotColor = "colors.border",
  activeDotColor,
  wordsPosition = "bottom",
  wordsOffset,
  wordsAlign = "center",
  wordsSpacing,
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
  buttonTypography,
  scrim = "none",
  scrimOpacity,
  scrimStart,
  playing = false,
  onPress,
  onPressUrl,
}: BannerCarousel01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [carouselWidth, setCarouselWidth] = useState(0);
  const [currentSlide, setCurrentSlide] = useState(0);
  // The slide on screen, for the timer: it reads the latest without restarting at each move.
  const slideOnScreen = useRef(0);
  const [swiping, setSwiping] = useState(false);
  const list = useRef<FlatList<DrawableSlide>>(null);

  const shown = hide ? [] : drawableSlides(slides);
  const width = carouselWidth || windowWidth;
  const share = numberInRange(slideWidthFraction, 0.3, 1, 1);
  const peeking = share < 1;
  const slideGap = numberInRange(gap, 0, 24, peeking ? 12 : 0);
  const slideWidth = Math.round(width * share);
  const step = slideWidth + slideGap;
  const seconds = numberInRange(autoplaySeconds, 2, 10, 4);
  const moving = autoplay === true && playing === true && !swiping && shown.length > 1;

  // Moves on by itself while the screen is showing, wrapping round at the end; a swipe waits it out.
  useEffect(() => {
    if (!moving) return undefined;
    const timer = setInterval(() => {
      const next = (slideOnScreen.current + 1) % shown.length;
      slideOnScreen.current = next;
      setCurrentSlide(next);
      list.current?.scrollToOffset({ offset: next * step, animated: true });
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [moving, shown.length, step, seconds]);

  if (shown.length === 0) return null;

  const over = layout !== "wordsBelow";
  const centred = wordsAlign !== "left";
  const shape = numberInRange(aspectRatio, 0.25, 4, DEFAULTS.aspectRatio);
  const radius = numberInRange(cornerRadius, 0, 24, 0);
  const lines = Math.round(numberInRange(headingLines, 0, 3, 0));
  const inkDefault = over ? "colors.onPrimary" : "colors.text";
  const headingInk = getThemeValue(typeof headingColor === "string" && headingColor.trim() ? headingColor : inkDefault);
  const lineInk = getThemeValue(typeof subheadingColor === "string" && subheadingColor.trim() ? subheadingColor : (headingColor ?? inkDefault));
  const borderWidth = numberInRange(buttonBorderWidth, 0, 2, 0);
  const fade = numberInRange(scrimOpacity, 0, 1, 0.5);
  const dotsOver = dotsPosition === "over";
  const currentDot = getThemeValue(
    typeof activeDotColor === "string" && activeDotColor.trim() ? activeDotColor : dotsOver ? "colors.onPrimary" : "colors.text",
  );
  const label = wordsOf(accessibilityLabel) || DEFAULTS.accessibilityLabel;
  // A PM may remove slides while the carousel shows the last one.
  const dotOn = Math.min(currentSlide, shown.length - 1);

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const landedOn = Math.min(shown.length - 1, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / Math.max(step, 1))));
    slideOnScreen.current = landedOn;
    setCurrentSlide(landedOn);
    setSwiping(false);
  };

  const renderSlide = ({ item, index }: { item: DrawableSlide; index: number }) => {
    const tap =
      item.page && onPressUrl
        ? () => onPressUrl(item.page)
        : item.collectionHandle && onPress
          ? () => onPress(item.collectionHandle)
          : null;
    const button = item.buttonLabel ? (
      <View
        style={[
          styles.button,
          {
            backgroundColor: getThemeValue(buttonColor),
            borderRadius: numberInRange(buttonCornerRadius, 0, 24, 0),
            borderWidth,
            borderColor: borderWidth && buttonBorderColor ? getThemeValue(buttonBorderColor) : "transparent",
            alignSelf: centred ? "center" : "flex-start",
            marginTop: item.heading || item.subheading ? 10 : 0,
          },
        ]}
      >
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={1}
          style={[styles.centred, { color: getThemeValue(buttonTextColor) }, text("body", { size: 14 }, buttonTypography)]}
        >
          {item.buttonLabel}
        </Text>
      </View>
    ) : null;
    const words =
      item.heading || item.subheading || button ? (
        <>
          {item.heading ? (
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={lines || undefined}
              style={[centred && styles.centred, { color: headingInk }, text("heading", { size: 22, weight: "700" }, headingTypography)]}
            >
              {item.heading}
            </Text>
          ) : null}
          {item.subheading ? (
            <Text
              allowFontScaling={fontScaling}
              style={[
                centred && styles.centred,
                { color: lineInk, marginTop: item.heading ? 4 : 0 },
                text("body", { size: 15 }, subheadingTypography),
              ]}
            >
              {item.subheading}
            </Text>
          ) : null}
          {button}
        </>
      ) : null;
    const shade =
      over && (scrim === "bottom" || scrim === "full") && fade > 0 ? (
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(0,0,0,0)", `rgba(0,0,0,${fade})`]}
          locations={[scrim === "full" ? 0 : numberInRange(scrimStart, 0, 0.9, 0.5), 1]}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        />
      ) : null;
    const offset = numberInRange(wordsOffset, 0, 300, 24);
    const content = (
      <>
        <View>
          <Image source={{ uri: item.address }} resizeMode="cover" style={[styles.picture, { aspectRatio: shape, borderRadius: radius }]} />
          {shade}
          {over && words ? (
            <View
              pointerEvents="none"
              style={[
                styles.wordsOver,
                spacingStyle(wordsSpacing, { paddingLeft: 16, paddingRight: 16 }),
                wordsPosition === "top" ? { top: offset } : { bottom: offset },
                { alignItems: centred ? "center" : "flex-start" },
              ]}
            >
              {words}
            </View>
          ) : null}
        </View>
        {!over && words ? (
          <View style={[spacingStyle(wordsSpacing, { paddingTop: 12, paddingLeft: 16, paddingRight: 16 }), { alignItems: centred ? "center" : "flex-start" }]}>
            {words}
          </View>
        ) : null}
      </>
    );
    const name = item.heading || `Slide ${index + 1} of ${shown.length}`;
    const place = { width: slideWidth, marginRight: index === shown.length - 1 ? 0 : slideGap };
    return tap ? (
      <Pressable accessibilityRole="link" accessibilityLabel={name} onPress={tap} style={({ pressed }) => [place, pressed && styles.pressed]}>
        {content}
      </Pressable>
    ) : (
      <View accessible accessibilityRole="image" accessibilityLabel={name} style={place}>
        {content}
      </View>
    );
  };

  const dots =
    showDots && shown.length > 1 ? (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={[styles.dots, dotsOver && styles.dotsOver]}
      >
        {shown.map((slide, index) => (
          <View
            key={slide.key}
            testID={index === dotOn ? "banner-carousel-current-dot" : "banner-carousel-dot"}
            style={[styles.dot, { backgroundColor: index === dotOn ? currentDot : getThemeValue(dotColor) }]}
          />
        ))}
      </View>
    ) : null;

  return (
    <View
      accessibilityLabel={label}
      style={spacingStyle(spacing, SPACING)}
      onLayout={(event: LayoutChangeEvent) => setCarouselWidth(Math.round(event.nativeEvent.layout.width))}
    >
      <View>
        <FlatList
          ref={list}
          testID="banner-carousel-slides"
          horizontal
          data={shown}
          keyExtractor={(slide) => slide.key}
          renderItem={renderSlide}
          showsHorizontalScrollIndicator={false}
          pagingEnabled={!peeking && slideGap === 0}
          snapToInterval={peeking || slideGap > 0 ? step : undefined}
          decelerationRate="fast"
          onScrollBeginDrag={() => setSwiping(true)}
          onMomentumScrollEnd={onScrollEnd}
          getItemLayout={(_data, index) => ({ length: step, offset: step * index, index })}
        />
        {dotsOver ? dots : null}
      </View>
      {dotsOver ? null : dots}
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { width: "100%", overflow: "hidden" },
  wordsOver: { position: "absolute", left: 0, right: 0 },
  centred: { textAlign: "center" },
  button: { paddingVertical: 10, paddingHorizontal: 18 },
  dots: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, paddingTop: 10 },
  dotsOver: { position: "absolute", left: 0, right: 0, bottom: 10, paddingTop: 0 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pressed: { opacity: 0.85 },
});
