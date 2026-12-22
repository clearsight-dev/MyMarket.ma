import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LivePreviewVideo, type LiveStream, type LiveStreamProduct } from "@tiledev/sdk-apptile-live-selling";
import { Image } from "@tiledev/react-native-performant-image";
import { formatMoney } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useReducer, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface LiveNowCard01Props {
  llPath?: string;
  /**
   * The show on air right now: sdk-apptile-live-selling's `LiveStream` (`useOngoingLive().liveNow`).
   * The card draws its `title`, poster (`thumbnailUrl`; none: the card's plain colour), how long ago it
   * started (`startedAtMs`; none: no time), the AUCTION pill (`isAuction`) and how many products the host
   * has lined up (`products.length`; not a list: no products pill). The summary reads the products'
   * `price`s (on an auction show their `baseBidPrice`s), and the product photos their `thumbnailUrl`s.
   * Nothing renders without one.
   */
  live?: LiveStream | null;
  /** The shop's currency ("USD"): the products' prices and opening bids are in it. */
  currencyCode?: string;
  /**
   * How many are watching: the app's live session's `viewerCount`, once its room has said it (the
   * session is in this show's room). Null while it isn't known: no viewer pill.
   */
  viewerCount?: number | null;
  /** The card was tapped: open the show. */
  onPress?: () => void;
  /**
   * The show plays on the card, without sound, over its poster: the screen's live session is on this
   * show, the screen is on show and the show isn't in the bubble. Off: the poster alone. Never on the
   * web, where there is no live video.
   */
  videoActive?: boolean;

  /** Hide the card, even while a show is on air. Default: off. */
  hide?: TBoolean;
  /**
   * `overlay` (the default): the words over the poster, the card's shape set by `cardAspectRatio`.
   * `banner`: the title above a poster of a set height (`posterHeight`), which holds one tag at its top
   * left and, when `watchLabel` has words, a pill in its middle.
   */
  layout?: TEnum<"overlay" | "banner">;
  /** The title as drawn. `{title}` becomes the show's title ("Now Live: {title}"). Default: the title alone. */
  titleTemplate?: TText;
  /** The pill that says the show is on air. */
  liveLabel?: TText;
  /** The same pill on an auction show. Empty: `liveLabel`. */
  liveAuctionLabel?: TText;
  /** The pill on an auction show. */
  auctionLabel?: TText;
  /** The title of a show that has none. */
  titleFallback?: TText;
  /** The products pill with one product. */
  oneProductLabel?: TText;
  /** The products pill. `{count}` becomes how many. */
  productsLabel?: TText;
  /** In the summary, before the lowest price: "from $12.00". */
  summaryFromLabel?: TText;
  /** In the summary on an auction show, before the lowest opening bid: "bids from $10.00". */
  summaryBidsFromLabel?: TText;
  /** The summary's last words ("Tap to join"). Empty: none. */
  summaryNudge?: TText;
  /** Between the summary's parts. */
  summarySeparator?: TText;
  /** The button's words. */
  buttonLabel?: TText;
  /** The banner's pill in the middle of the poster ("Watch Now"). Empty: no pill. */
  watchLabel?: TText;
  /** An Ionicons name: the icon before the watch pill's words. None, or one Ionicons doesn't have: `expand-outline`. */
  watchIcon?: TText;
  /** When the show started, under a minute ago. The minute, hour and day words work the same way. */
  justNowLabel?: TText;
  oneMinuteAgoLabel?: TText;
  /** `{count}` becomes how many minutes. */
  minutesAgoLabel?: TText;
  oneHourAgoLabel?: TText;
  /** `{count}` becomes how many hours. */
  hoursAgoLabel?: TText;
  oneDayAgoLabel?: TText;
  /** `{count}` becomes how many days. */
  daysAgoLabel?: TText;
  /** After a viewer count in thousands: 1.2k. */
  thousandsSuffix?: TText;
  /** After a viewer count in millions: 1.5M. */
  millionsSuffix?: TText;
  /** For screen readers: the card. `{title}` becomes the show; what else the card shows follows it. */
  cardAccessibilityLabel?: TText;
  /** For screen readers: the viewer count. `{count}` becomes how many. */
  watchingLabel?: TText;

  showViewerCount?: TBoolean;
  showTime?: TBoolean;
  showProductCount?: TBoolean;
  showAuction?: TBoolean;
  /**
   * A line under the title: how many products (the products pill's words), where their prices start (on
   * an auction show, their opening bids) and `summaryNudge`, each left out when there is none. Default: off.
   */
  showSummary?: TBoolean;
  /** A round button at the card's foot, which opens the show as the card does. Default: off. */
  showButton?: TBoolean;
  /** The first products' photos, overlapping circles beside the button, then "+N" for the rest. Default: off. */
  showProductPhotos?: TBoolean;
  /** How many photos, 1–5 (default 3). */
  maxProductPhotos?: TNumber;

  /** The card's width over its height, 0.6–1.6 (default 1.28, wider than tall). Not the banner's. */
  cardAspectRatio?: TAspectRatio;
  /** The banner's poster height, 160–320 (default 240). */
  posterHeight?: TNumber;
  /** The LIVE pill. Default: the theme's onBackground. */
  liveColor?: TColor;
  /** The other pills. Default: see-through dark, rgba(17,17,17,0.45). */
  pillColor?: TColor;
  /** The words and icons on the poster. Default: white, #FFFFFF. */
  posterTextColor?: TColor;
  /** The banner's title, above the poster. Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The pills' corners, 0–16 (the banner's tag too). None: fully round. */
  pillRadius?: TNumber;
  /** The banner's watch pill. Default: see-through dark, rgba(17,17,17,0.45). */
  watchPillColor?: TColor;
  /** Default: the theme's background. */
  buttonColor?: TColor;
  /** Default: the theme's primary. */
  buttonTextColor?: TColor;
  /** The ring round each product photo. Default: the theme's primary. */
  productPhotoRingColor?: TColor;
  /** Card corner radius, 0–24. */
  cardRadius?: TNumber;
  /** Padding and margin around the card. Default: 16 at the sides, 8 below. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  titleTemplate: "{title}",
  liveLabel: "LIVE",
  auctionLabel: "AUCTION",
  titleFallback: "Live now",
  oneProductLabel: "1 Product",
  productsLabel: "{count} Products",
  summaryFromLabel: "from",
  summaryBidsFromLabel: "bids from",
  summarySeparator: "  •  ",
  buttonLabel: "Watch Now",
  watchIcon: "expand-outline" as IconName,
  justNowLabel: "just now",
  oneMinuteAgoLabel: "1 minute ago",
  minutesAgoLabel: "{count} minutes ago",
  oneHourAgoLabel: "1 hour ago",
  hoursAgoLabel: "{count} hours ago",
  oneDayAgoLabel: "1 day ago",
  daysAgoLabel: "{count} days ago",
  thousandsSuffix: "k",
  millionsSuffix: "M",
  cardAccessibilityLabel: "Live now: {title}",
  watchingLabel: "{count} watching",
};

/** The card's width over its height by default, wider than tall: the host in their room. */
const CARD_SHAPE = 1.28;
/** The banner's poster height by default. */
const POSTER_HEIGHT = 240;
/** A radius past any pill's height: fully round. */
const ROUND = 999;
const MINUTE_MS = 60_000;
/** Darkens the bottom of the poster, so the title and time read on any photo. */
const SCRIM = ["transparent", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.85)"] as const;
const SCRIM_STOPS = [0, 0.5, 1] as const;

const SPACING: TSpacing = { paddingRight: 16, paddingBottom: 8, paddingLeft: 16 };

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

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};


/**
 * A shape's width over its height, held to min–max: a "W:H" shape from the dashboard's aspect-ratio
 * control, or a plain number, as published before the control (2026-10-27). Anything else: the fallback.
 */
function shapeOf(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value === "string" && value.includes(":")) {
    const [width, height] = value.split(":").map(Number);
    return width > 0 && height > 0 ? Math.min(max, Math.max(min, width / height)) : fallback;
  }
  return clamp(value, min, max, fallback);
}

/** An Ionicons name the app can draw (its own name, not one every object has, like "constructor"), else the default. */
const iconOr = (name: unknown, fallback: IconName): IconName =>
  typeof name === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, name) ? (name as IconName) : fallback;

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** A template with `{count}` filled in. */
const withCount = (template: string, count: number | string) => template.split("{count}").join(String(count));

/** A count that was sent, as a whole number of 0 or more; anything else isn't known. */
const knownCount = (count: unknown) =>
  typeof count === "number" && Number.isFinite(count) && count >= 0 ? Math.floor(count) : null;

type TimeAgoWords = Pick<
  typeof DEFAULTS,
  "justNowLabel" | "oneMinuteAgoLabel" | "minutesAgoLabel" | "oneHourAgoLabel" | "hoursAgoLabel" | "oneDayAgoLabel" | "daysAgoLabel"
>;

/** "12 minutes ago": how long before `nowMs` the show started. Empty without a time. */
function timeAgo(fromMs: unknown, nowMs: number, words: TimeAgoWords): string {
  if (typeof fromMs !== "number" || !fromMs || !Number.isFinite(fromMs)) return "";
  const minutes = Math.floor((nowMs - fromMs) / MINUTE_MS);
  if (minutes < 1) return words.justNowLabel;
  if (minutes < 60) return minutes === 1 ? words.oneMinuteAgoLabel : withCount(words.minutesAgoLabel, minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? words.oneHourAgoLabel : withCount(words.hoursAgoLabel, hours);
  const days = Math.floor(hours / 24);
  return days === 1 ? words.oneDayAgoLabel : withCount(words.daysAgoLabel, days);
}

/**
 * The lowest price among the show's products, or on an auction show their lowest opening bid
 * (`baseBidPrice`). A product with none, or with 0 (a lot the host didn't price), is left out; null
 * when none has one.
 */
function lowestPrice(products: unknown, isAuctionShow: boolean): number | null {
  if (!Array.isArray(products)) return null;
  let lowest: number | null = null;
  for (const product of products as (Partial<LiveStreamProduct> | null)[]) {
    const amount = Number(isAuctionShow ? product?.baseBidPrice : product?.price);
    if (Number.isFinite(amount) && amount > 0 && (lowest === null || amount < lowest)) lowest = amount;
  }
  return lowest;
}

/** 1.2k, 1.5M: a viewer count short enough for a pill. */
function shortCount(count: number, suffixes: Pick<typeof DEFAULTS, "thousandsSuffix" | "millionsSuffix">): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}${suffixes.millionsSuffix}`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, "")}${suffixes.thousandsSuffix}`;
  return String(count);
}

/** A pill on the poster: an icon and a few words. */
function Pill({ icon, label, fill, ink, corners }: { icon: ReactNode; label: string; fill: string; ink: string; corners: number }) {
  const { text, fontScaling } = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: fill, borderRadius: corners }]}>
      {icon}
      <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 13, weight: "600" })]}>
        {label}
      </Text>
    </View>
  );
}

/**
 * The show on air right now: the LIVE pill, the viewer count when it's known and the AUCTION pill along
 * the top; the title, how long ago it started and the products pill along the bottom. Under them the
 * show itself plays, muted, when the screen says so (`videoActive`, through the SDK's
 * `LivePreviewVideo`), over its poster; otherwise, and on the web, the poster (decided 2026-10-05, Head
 * of Engineering: "the Live tab's 'Live now' card plays the show muted"). The whole card is one button
 * that opens the show. Nothing renders when nothing is on air. It takes sdk-apptile-live-selling's
 * `LiveStream` as it is, with the session's viewer count beside it (2026-10-13, "Way 1").
 *
 * Each off by default: a summary under the title, and at the foot a button and the products' photos.
 * The button is part of the card, so the card stays one button. A template for the title, and square pills.
 *
 * **The banner** (`layout`, off by default): the title (with the summary and the time) above the
 * poster, which is `posterHeight` tall; on it one tag at the top left, the auction words on an auction
 * show (`liveAuctionLabel`, else `auctionLabel`) and `liveLabel` on any other, and a watch pill in the
 * middle when `watchLabel` has words. The viewer count, the products pill, the button and the product
 * photos are the overlay's, and the card's shape is the poster's height. The whole banner is one button.
 *
 * A PM can hide the card (`hide`), even while a show is on air.
 */
export default function LiveNowCard01({
  live = null,
  currencyCode = "USD",
  viewerCount = null,
  onPress,
  videoActive = false,
  hide = false,
  layout = "overlay",
  titleTemplate,
  liveLabel,
  liveAuctionLabel,
  auctionLabel,
  titleFallback,
  oneProductLabel,
  productsLabel,
  summaryFromLabel,
  summaryBidsFromLabel,
  summaryNudge,
  summarySeparator,
  buttonLabel,
  watchLabel,
  watchIcon,
  justNowLabel,
  oneMinuteAgoLabel,
  minutesAgoLabel,
  oneHourAgoLabel,
  hoursAgoLabel,
  oneDayAgoLabel,
  daysAgoLabel,
  thousandsSuffix,
  millionsSuffix,
  cardAccessibilityLabel,
  watchingLabel,
  showViewerCount = true,
  showTime = true,
  showProductCount = true,
  showAuction = true,
  showSummary = false,
  showButton = false,
  showProductPhotos = false,
  maxProductPhotos = 3,
  cardAspectRatio,
  posterHeight = POSTER_HEIGHT,
  liveColor,
  pillColor,
  posterTextColor,
  titleColor,
  titleTypography,
  pillRadius,
  watchPillColor,
  buttonColor,
  buttonTextColor,
  productPhotoRingColor,
  cardRadius = 16,
  spacing,
}: LiveNowCard01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();

  // Only a PM's "on" hides it: a bad publish never takes the show off the page.
  const hidden = hide === true;
  // "12 minutes ago" is worked out as the card draws, so while it shows one it draws again every
  // minute: a card left on screen never says the show started longer ago than it did.
  const showsATime = !hidden && showTime !== false && typeof live?.startedAtMs === "number" && live.startedAtMs > 0;
  const [, drawAgain] = useReducer((minutesPassed: number) => minutesPassed + 1, 0);
  useEffect(() => {
    if (!showsATime) return;
    const everyMinute = setInterval(drawAgain, MINUTE_MS);
    return () => clearInterval(everyMinute);
  }, [showsATime]);

  // After every hook, so hiding never changes the hook order.
  if (hidden) return null;
  if (!live || typeof live !== "object") return <EmptyTilePlaceholder tileName="LiveNowCard01" height={240} message="Shows while a live show is on" />;

  const ink = getThemeValue(posterTextColor, "#FFFFFF");
  const showTitle = textOr(live.title, textOr(titleFallback, DEFAULTS.titleFallback));
  // The title as drawn; a screen reader hears the show's own title in the card's name.
  const title = textOr(titleTemplate, DEFAULTS.titleTemplate).split("{title}").join(showTitle);
  const time = showTime !== false
    ? timeAgo(live.startedAtMs, Date.now(), {
        justNowLabel: textOr(justNowLabel, DEFAULTS.justNowLabel),
        oneMinuteAgoLabel: textOr(oneMinuteAgoLabel, DEFAULTS.oneMinuteAgoLabel),
        minutesAgoLabel: textOr(minutesAgoLabel, DEFAULTS.minutesAgoLabel),
        oneHourAgoLabel: textOr(oneHourAgoLabel, DEFAULTS.oneHourAgoLabel),
        hoursAgoLabel: textOr(hoursAgoLabel, DEFAULTS.hoursAgoLabel),
        oneDayAgoLabel: textOr(oneDayAgoLabel, DEFAULTS.oneDayAgoLabel),
        daysAgoLabel: textOr(daysAgoLabel, DEFAULTS.daysAgoLabel),
      })
    : "";
  const viewers = showViewerCount !== false ? knownCount(viewerCount) : null;
  const productCount = Array.isArray(live.products) ? live.products.length : null;
  // "8 Products": the products pill's words, and the summary's first part.
  const productCountWords =
    productCount === null
      ? ""
      : productCount === 1
        ? textOr(oneProductLabel, DEFAULTS.oneProductLabel)
        : withCount(textOr(productsLabel, DEFAULTS.productsLabel), productCount);
  const productsWords = showProductCount !== false ? productCountWords : "";
  const isAuctionShow = live.isAuction === true;
  const auctionWords = showAuction !== false && isAuctionShow ? textOr(auctionLabel, DEFAULTS.auctionLabel) : "";
  const liveWords = (isAuctionShow && textOr(liveAuctionLabel, "")) || textOr(liveLabel, DEFAULTS.liveLabel);
  const pillFill = getThemeValue(pillColor, "rgba(17,17,17,0.45)");
  // Unset, empty or not a number: fully round, as the pills have always been.
  const pillCorners = pillRadius == null || String(pillRadius).trim() === "" ? ROUND : clamp(pillRadius, 0, 16, ROUND);

  // The summary's parts: how many products, where their prices start and the PM's nudge, each left out
  // when there is none.
  const lowest = showSummary === true ? lowestPrice(live.products, isAuctionShow) : null;
  const fromWords = isAuctionShow
    ? textOr(summaryBidsFromLabel, DEFAULTS.summaryBidsFromLabel)
    : textOr(summaryFromLabel, DEFAULTS.summaryFromLabel);
  const currency = typeof currencyCode === "string" && currencyCode ? currencyCode : "USD";
  const summaryParts =
    showSummary === true
      ? [
          productCountWords,
          lowest === null ? "" : `${fromWords} ${formatMoney({ amount: String(lowest), currencyCode: currency })}`,
          typeof summaryNudge === "string" ? summaryNudge.trim() : "",
        ].filter(Boolean)
      : [];
  const summary = summaryParts.join(textOr(summarySeparator, DEFAULTS.summarySeparator));

  const buttonWords = showButton === true ? textOr(buttonLabel, DEFAULTS.buttonLabel) : "";
  // The first products with a photo, and how many products are left for the "+N".
  const photographedProducts =
    showProductPhotos === true && Array.isArray(live.products)
      ? live.products
          .filter(
            (product): product is LiveStreamProduct & { thumbnailUrl: string } =>
              typeof product?.thumbnailUrl === "string" && product.thumbnailUrl !== "",
          )
          .slice(0, Math.round(clamp(maxProductPhotos, 1, 5, 3)))
      : [];
  const otherProducts = photographedProducts.length > 0 && productCount !== null ? productCount - photographedProducts.length : 0;
  const ringColor = getThemeValue(productPhotoRingColor, "colors.primary");
  const hasMoreAtTheFoot = summary !== "" || buttonWords !== "" || photographedProducts.length > 0;

  const cardName = textOr(cardAccessibilityLabel, DEFAULTS.cardAccessibilityLabel).split("{title}").join(showTitle);
  const cardCorners = clamp(cardRadius, 0, 24, 16);
  // The show's preview, over its poster: the first frame paints over it. A small, silent Bunny stream, never
  // the show's own room, so a shopper on this tab isn't billed as a viewer. Not touchable, or the native video
  // view keeps the tap meant for the card.
  const posterAndShow = (
    <>
      {typeof live.thumbnailUrl === "string" && live.thumbnailUrl ? (
        <Image source={{ uri: live.thumbnailUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} />
      ) : null}
      {videoActive === true && Platform.OS !== "web" ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <LivePreviewVideo show={live} active style={styles.video} />
        </View>
      ) : null}
    </>
  );

  if (layout === "banner") {
    // One tag: the auction words on an auction show, LIVE on any other.
    const tagWords = isAuctionShow ? textOr(liveAuctionLabel, "") || textOr(auctionLabel, DEFAULTS.auctionLabel) : textOr(liveLabel, DEFAULTS.liveLabel);
    const watchWords = textOr(watchLabel, "");
    const titleInk = getThemeValue(titleColor, "colors.onBackground");
    // The card's name: the title, then what else the banner says, each once.
    const bannerName = [cardName, isAuctionShow ? tagWords : "", time, ...summaryParts]
      .filter((part, place, parts) => part && parts.indexOf(part) === place)
      .join(", ");
    return (
      <View style={spacingStyle(spacing, SPACING)}>
        <Pressable accessibilityRole="button" accessibilityLabel={bannerName} onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
          {/* The words above the poster, on the page. */}
          <View style={styles.bannerWords}>
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={2}
              style={[{ color: titleInk }, text("heading", { size: 17, weight: "600", lineHeight: 22 }, titleTypography)]}
            >
              {title}
            </Text>
            {summary ? (
              <Text allowFontScaling={fontScaling} numberOfLines={2} style={[styles.summary, { color: titleInk }, text("body", { size: 13 })]}>
                {summary}
              </Text>
            ) : null}
            {time ? (
              <Text allowFontScaling={fontScaling} style={[styles.time, { color: titleInk }, text("caption", { size: 12 })]}>
                {time}
              </Text>
            ) : null}
          </View>
          <View
            style={[
              styles.poster,
              { height: clamp(posterHeight, 160, 320, POSTER_HEIGHT), borderRadius: cardCorners, backgroundColor: "#F1F1F1" },
            ]}
          >
            {posterAndShow}
            <View style={[styles.tag, { backgroundColor: getThemeValue(liveColor, "colors.onBackground"), borderRadius: pillCorners }]}>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: ink }, text("body", { size: 12, lineHeight: 18 })]}>
                {tagWords}
              </Text>
            </View>
            {watchWords ? (
              // Part of the banner's button, so a tap on it opens the show as the banner does.
              <View pointerEvents="none" style={styles.middle}>
                <View style={[styles.watchPill, { backgroundColor: getThemeValue(watchPillColor, "rgba(17,17,17,0.45)") }]}>
                  <Ionicons name={iconOr(watchIcon, DEFAULTS.watchIcon)} size={20} color={ink} />
                  <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: ink }, text("body", { size: 14, lineHeight: 21 })]}>
                    {watchWords}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        </Pressable>
      </View>
    );
  }

  // One name for the whole card, which is one button: its title, then what else it shows, each once
  // (the summary's product count is the products pill's words).
  const accessibilityLabel = [
    cardName,
    viewers === null ? "" : withCount(textOr(watchingLabel, DEFAULTS.watchingLabel), viewers),
    auctionWords,
    productsWords,
    time,
    ...summaryParts,
  ]
    .filter((part, place, parts) => part && parts.indexOf(part) === place)
    .join(", ");

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          {
            aspectRatio: shapeOf(cardAspectRatio, 0.6, 1.6, CARD_SHAPE),
            borderRadius: cardCorners,
            backgroundColor: "#F1F1F1",
          },
          pressed && styles.pressed,
        ]}
      >
        {posterAndShow}
        {/* Taller under a summary, a button or photos, so the title above them still reads. */}
        <LinearGradient colors={SCRIM} locations={SCRIM_STOPS} style={[styles.scrim, hasMoreAtTheFoot && styles.tallScrim]} />
        {/* The pills along the top and the words along the bottom: one layer over the whole poster. */}
        <View style={styles.overlay}>
          <View style={styles.pills}>
            <Pill
              icon={<Ionicons name="radio-outline" size={15} color={ink} />}
              label={liveWords}
              fill={getThemeValue(liveColor, "colors.onBackground")}
              ink={ink}
              corners={pillCorners}
            />
            {viewers !== null ? (
              <Pill
                icon={<Ionicons name="people-outline" size={14} color={ink} />}
                label={shortCount(viewers, {
                  thousandsSuffix: textOr(thousandsSuffix, DEFAULTS.thousandsSuffix),
                  millionsSuffix: textOr(millionsSuffix, DEFAULTS.millionsSuffix),
                })}
                fill={pillFill}
                ink={ink}
                corners={pillCorners}
              />
            ) : null}
            {auctionWords ? (
              <Pill icon={<MaterialCommunityIcons name="gavel" size={14} color={ink} />} label={auctionWords} fill={pillFill} ink={ink} corners={pillCorners} />
            ) : null}
          </View>
          {/* The words, then the button and the photos: one block along the bottom. */}
          <View>
            <View style={styles.footer}>
              <View style={styles.words}>
                <Text
                  allowFontScaling={fontScaling}
                  numberOfLines={2}
                  style={[{ color: ink }, text("heading", { size: 17, weight: "600", lineHeight: 22 }, titleTypography)]}
                >
                  {title}
                </Text>
                {summary ? (
                  <Text allowFontScaling={fontScaling} numberOfLines={2} style={[styles.summary, { color: ink }, text("body", { size: 13 })]}>
                    {summary}
                  </Text>
                ) : null}
                {time ? (
                  <Text allowFontScaling={fontScaling} style={[styles.time, { color: ink }, text("caption", { size: 12 })]}>
                    {time}
                  </Text>
                ) : null}
              </View>
              {productsWords ? (
                <Pill
                  icon={<MaterialCommunityIcons name="shopping-outline" size={15} color={ink} />}
                  label={productsWords}
                  fill={pillFill}
                  ink={ink}
                  corners={pillCorners}
                />
              ) : null}
            </View>
            {buttonWords || photographedProducts.length > 0 ? (
              <View style={styles.foot}>
                {/* Part of the card's button, so a tap on it opens the show as the card does. */}
                {buttonWords ? (
                  <View style={[styles.button, { backgroundColor: getThemeValue(buttonColor, "colors.background") }]}>
                    <Text
                      allowFontScaling={fontScaling}
                      numberOfLines={1}
                      style={[{ color: getThemeValue(buttonTextColor, "colors.primary") }, text("body", { size: 14, weight: "600" })]}
                    >
                      {buttonWords}
                    </Text>
                  </View>
                ) : null}
                {/* Pictures only: screen readers hear how many products from the card's name. */}
                {photographedProducts.length > 0 ? (
                  <View style={styles.photos} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    {photographedProducts.map((product, place) => (
                      <View
                        key={`${product.storeProductId}-${place}`}
                        style={[
                          styles.photo,
                          { borderColor: ringColor, backgroundColor: "#F1F1F1" },
                          place > 0 && styles.overlapping,
                        ]}
                      >
                        <Image source={{ uri: product.thumbnailUrl }} resizeMode="cover" style={styles.photoPicture} />
                      </View>
                    ))}
                    {/* A disc in the ring's colour, so it reads as one with the rings beside it. */}
                    {otherProducts > 0 ? (
                      <View style={[styles.photo, styles.overlapping, styles.centred, { borderColor: ringColor, backgroundColor: ringColor }]}>
                        <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 12, weight: "600" })]}>
                          {`+${otherProducts}`}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: "100%", overflow: "hidden" },
  video: { ...StyleSheet.absoluteFill },
  pressed: { opacity: 0.85 },
  scrim: { position: "absolute", left: 0, right: 0, bottom: 0, height: "45%" },
  tallScrim: { height: "70%" },
  // Fills the card, so the pills sit at the top and the words at the bottom.
  overlay: { ...StyleSheet.absoluteFill, padding: 12, justifyContent: "space-between" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  // Its corners are `pillRadius` (fully round by default).
  pill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5 },
  footer: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  // Takes the room left beside the products pill, so a long title wraps rather than pushing it off.
  words: { flex: 1 },
  summary: { marginTop: 4 },
  time: { marginTop: 2, opacity: 0.82 },
  // The button, then the photos, in a row under the words.
  foot: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 },
  button: { height: 36, paddingHorizontal: 18, borderRadius: 999, justifyContent: "center" },
  photos: { flexDirection: "row" },
  photo: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, overflow: "hidden" },
  photoPicture: { width: "100%", height: "100%" },
  // Each circle after the first overlaps the one before it.
  overlapping: { marginLeft: -10 },
  centred: { alignItems: "center", justifyContent: "center" },
  // The banner: its words, 8 above the poster; the poster, its tag 10 in from the top left, and the
  // watch pill in its middle.
  bannerWords: { marginBottom: 8 },
  poster: { width: "100%", overflow: "hidden" },
  tag: { position: "absolute", top: 10, left: 10, paddingHorizontal: 8, paddingVertical: 2 },
  middle: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  watchPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: ROUND },
});
