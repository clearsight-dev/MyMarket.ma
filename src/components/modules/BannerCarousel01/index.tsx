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
  TShopifyProductHandle,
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
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

/** One slide: its picture, its words (each optional) and where a tap goes. */
export interface BannerSlide {
  /** An https:// address, or a picture inside the app's code (`data:image/…`). A slide without one is left out. */
  imageUrl?: TImage;
  heading?: TText;
  subheading?: TText;
  buttonLabel?: TText;
  /**
   * Where a tap goes (since 2026-10-27, the dashboard's link control): a collection, a product, a page
   * (https only) or one of the app's screens, each through its own callback. Null, or an empty destination:
   * no tap. Unset: the three fields below, as published before.
   */
  link?: TLink;
  /** Before `link` (read only while `link` is unset; no longer in the panel): the collection a tap opens. */
  collectionHandle?: TShopifyCollectionHandle;
  /** Before `link`: a page a tap opens instead of the collection (https only). */
  linkUrl?: TUrl;
  /** Before `link`: a product a tap opens instead of the collection; a page set as well wins. */
  productHandle?: TShopifyProductHandle;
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
   * picture, then its words under it. Two more designs draw as one of those, their look the layout's
   * values: `peekingCards` (words over; portrait cards with the next one peeking in) and `twoSideBySide`
   * (words below; two pictures side by side, about half the width each).
   */
  layout?: TEnum<"wordsOver" | "wordsBelow" | "peekingCards" | "twoSideBySide">;
  /** Each picture's width over its height, 0.25–4 (default 16/9, a wide strip). Anything else: the default. */
  aspectRatio?: TAspectRatio;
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
  /** Where the dots sit: `below` the slides (default), `over` the foot of the pictures, or `overTop`, over their top. */
  dotsPosition?: TEnum<"below" | "over" | "overTop">;
  /** The dots `center` (default), at the `left`, or at the `right`. */
  dotsAlign?: TEnum<"left" | "center" | "right">;
  /** Default: light grey, #E2E2E2. */
  dotColor?: TColor;
  /** The current slide's dot. Default: the theme's onBackground below the slides, its onPrimary over them. */
  activeDotColor?: TColor;
  /**
   * A previous and a next arrow over the slides' sides, halfway down the pictures; past the last slide
   * comes the first again, as when it slides by itself. Default: off.
   */
  showArrows?: TBoolean;
  /** Default: the theme's onBackground. */
  arrowColor?: TColor;
  /** A disc behind each arrow. Default: none. */
  arrowBackgroundColor?: TColor;
  /** For screen readers: the previous arrow. Empty: the default. */
  previousLabel?: TText;
  /** For screen readers: the next arrow. Empty: the default. */
  nextLabel?: TText;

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
  /** Default: the theme's onPrimary over the picture, its onBackground below it. */
  headingColor?: TColor;
  headingTypography?: TTypography;
  /** Default: as the heading. */
  subheadingColor?: TColor;
  subheadingTypography?: TTypography;
  /** Default: the theme's primary. */
  buttonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /** Default: none. */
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
  /** A tap on a slide that links a collection: the screen opens it, by its handle. */
  onPress?: (collectionHandle: string) => void;
  /** A tap on a slide that links a page (https): the screen opens the page. */
  onPressUrl?: (url: string) => void;
  /** A tap on a slide that links a product: the screen opens it, by its handle. */
  onOpenProduct?: (productHandle: string) => void;
  /** A tap on a slide that links one of the app's screens: the screen opens it, by its name. */
  onOpenScreen?: (screen: string) => void;
}

const DEFAULTS = { accessibilityLabel: "Banners", aspectRatio: 16 / 9, maxSlides: 10, previousLabel: "Previous slide", nextLabel: "Next slide" };

/** An arrow's round touch area, and how far it sits in from the carousel's side. */
const ARROW_SIZE = 40;
const ARROW_INSET = 4;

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

/** A slide the carousel can draw: one with a picture, its words trimmed. */
interface DrawableSlide {
  key: string;
  address: string;
  heading: string;
  subheading: string;
  buttonLabel: string;
  /** The slide's link as published; undefined while it has none, so the fields before it apply. */
  link: TLink | null | undefined;
  collectionHandle: string;
  productHandle: string;
  page: string;
}

/** The slides with a picture, in order, at most 10. A publish may send anything, so each is checked. */
function drawableSlides(slides: unknown): DrawableSlide[] {
  if (!Array.isArray(slides)) return [];
  const out: DrawableSlide[] = [];
  for (const slide of slides) {
    if (out.length === DEFAULTS.maxSlides) break;
    if (!slide || typeof slide !== "object") continue;
    const { imageUrl, heading, subheading, buttonLabel, link, collectionHandle, linkUrl, productHandle } = slide as BannerSlide;
    const address = drawableAddress(imageUrl);
    if (!address) continue;
    const page = wordsOf(linkUrl);
    out.push({
      key: `${out.length}-${address}`,
      address,
      heading: wordsOf(heading),
      subheading: wordsOf(subheading),
      buttonLabel: wordsOf(buttonLabel),
      link,
      collectionHandle: wordsOf(collectionHandle),
      productHandle: wordsOf(productHandle),
      page: /^https:\/\//i.test(page) ? page : "",
    });
  }
  return out;
}

/**
 * Pictures that slide sideways, one at a time or with the next one peeking in, each alone or with a
 * heading, a line and a button over or under it, a dot per slide (under the slides, or over the pictures'
 * foot or top) and, if wanted, previous and next arrows over their sides. A tap reports the slide's `link`
 * (a collection, a product, a page or a screen) through the callback for its kind, and the screen opens it. With
 * `autoplay` it moves on by itself every few seconds, only while the screen is showing (`playing`), and
 * waits while the shopper swipes. Without a slide that has a picture it draws nothing.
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
  dotsAlign = "center",
  dotColor,
  activeDotColor,
  showArrows = false,
  arrowColor,
  arrowBackgroundColor,
  previousLabel,
  nextLabel,
  wordsPosition = "bottom",
  wordsOffset,
  wordsAlign = "center",
  wordsSpacing,
  headingLines = "0",
  headingColor,
  headingTypography,
  subheadingColor,
  subheadingTypography,
  buttonColor,
  buttonTextColor,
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
  onOpenProduct,
  onOpenScreen,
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

  if (hide) return null;
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (shown.length === 0) return <EmptyTilePlaceholder tileName="BannerCarousel01" height={220} />;

  // The words under the pictures in the words-below layouts; over them in the others (a bad publish included).
  const over = layout !== "wordsBelow" && layout !== "twoSideBySide";
  const centred = wordsAlign !== "left";
  const shape = shapeOf(aspectRatio, 0.25, 4, DEFAULTS.aspectRatio);
  const radius = numberInRange(cornerRadius, 0, 24, 0);
  const lines = Math.round(numberInRange(headingLines, 0, 3, 0));
  const headingInk = getThemeValue(headingColor, over ? "colors.onPrimary" : "colors.onBackground");
  const lineInk = getThemeValue(subheadingColor, headingInk);
  const borderWidth = numberInRange(buttonBorderWidth, 0, 2, 0);
  const fade = numberInRange(scrimOpacity, 0, 1, 0.5);
  const dotsAtTop = dotsPosition === "overTop";
  const dotsOver = dotsPosition === "over" || dotsAtTop;
  const currentDot = getThemeValue(activeDotColor, dotsOver ? "colors.onPrimary" : "colors.onBackground");
  const otherDot = getThemeValue(dotColor, "#E2E2E2");
  const label = wordsOf(accessibilityLabel) || DEFAULTS.accessibilityLabel;
  // A PM may remove slides while the carousel shows the last one.
  const dotOn = Math.min(currentSlide, shown.length - 1);

  // An arrow's tap: that slide, scrolled to as the timer does.
  const goTo = (slide: number) => {
    slideOnScreen.current = slide;
    setCurrentSlide(slide);
    list.current?.scrollToOffset({ offset: slide * step, animated: true });
  };

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const landedOn = Math.min(shown.length - 1, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / Math.max(step, 1))));
    slideOnScreen.current = landedOn;
    setCurrentSlide(landedOn);
    setSwiping(false);
  };

  const renderSlide = ({ item, index }: { item: DrawableSlide; index: number }) => {
    // Where a tap goes: the slide's link, or, while it has none, what the fields before it said.
    const openers = { onPress, onPressUrl, onOpenProduct, onOpenScreen };
    const tap = tapFor(
      item.link !== undefined ? item.link : linkFromOldFields(item.page, item.productHandle, item.collectionHandle, openers),
      openers,
    );
    const button = item.buttonLabel ? (
      <View
        style={[
          styles.button,
          {
            backgroundColor: getThemeValue(buttonColor, "colors.primary"),
            borderRadius: numberInRange(buttonCornerRadius, 0, 24, 0),
            borderWidth,
            // Without a colour of the PM's the border draws nothing.
            borderColor: borderWidth ? getThemeValue(buttonBorderColor) || "transparent" : "transparent",
            alignSelf: centred ? "center" : "flex-start",
            marginTop: item.heading || item.subheading ? 10 : 0,
          },
        ]}
      >
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={1}
          style={[styles.centred, { color: getThemeValue(buttonTextColor, "colors.onPrimary") }, text("body", { size: 14 }, buttonTypography)]}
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
        style={[styles.dots, dotsOver && (dotsAtTop ? styles.dotsOverTop : styles.dotsOver), dotsAlign === "left" && styles.dotsLeft, dotsAlign === "right" && styles.dotsRight]}
      >
        {shown.map((slide, index) => (
          <View
            key={slide.key}
            testID={index === dotOn ? "banner-carousel-current-dot" : "banner-carousel-dot"}
            style={[styles.dot, { backgroundColor: index === dotOn ? currentDot : otherDot }]}
          />
        ))}
      </View>
    ) : null;

  // Halfway down the pictures (not the words under them), over the slides' sides.
  const arrowTop = Math.max(0, Math.round(slideWidth / shape / 2 - ARROW_SIZE / 2));
  const arrowDisc = getThemeValue(arrowBackgroundColor);
  const arrowInk = getThemeValue(arrowColor, "colors.onBackground");
  const arrow = (side: "previous" | "next") => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        side === "previous" ? wordsOf(previousLabel) || DEFAULTS.previousLabel : wordsOf(nextLabel) || DEFAULTS.nextLabel
      }
      hitSlop={4}
      onPress={() => goTo(side === "previous" ? (dotOn - 1 + shown.length) % shown.length : (dotOn + 1) % shown.length)}
      style={({ pressed }) => [
        styles.arrow,
        side === "previous" ? { left: ARROW_INSET } : { right: ARROW_INSET },
        { top: arrowTop },
        arrowDisc ? { backgroundColor: arrowDisc } : null,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={side === "previous" ? "chevron-back" : "chevron-forward"} size={24} color={arrowInk} />
    </Pressable>
  );
  const arrows = showArrows === true && shown.length > 1;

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
        {arrows ? arrow("previous") : null}
        {arrows ? arrow("next") : null}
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
  dotsOverTop: { position: "absolute", left: 0, right: 0, top: 10, paddingTop: 0 },
  dotsLeft: { justifyContent: "flex-start", paddingHorizontal: 12 },
  dotsRight: { justifyContent: "flex-end", paddingHorizontal: 12 },
  arrow: { position: "absolute", width: ARROW_SIZE, height: ARROW_SIZE, borderRadius: ARROW_SIZE / 2, alignItems: "center", justifyContent: "center" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pressed: { opacity: 0.85 },
});
