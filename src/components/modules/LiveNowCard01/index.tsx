import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LiveVideoTarget, type LiveStream } from "@tiledev/sdk-apptile-live-selling";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useReducer, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface LiveNowCard01Props {
  llPath?: string;
  /**
   * The show on air right now: sdk-apptile-live-selling's `LiveStream` (`useOngoingLive().liveNow`).
   * The card draws its `title`, poster (`thumbnailUrl`; none: the card's plain colour), how long ago it
   * started (`startedAtMs`; none: no time), the AUCTION pill (`isAuction`) and how many products the host
   * has lined up (`products.length`; not a list: no products pill). Nothing renders without one.
   */
  live?: LiveStream | null;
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

  /** The pill that says the show is on air. */
  liveLabel?: TText;
  /** The pill on an auction show. */
  auctionLabel?: TText;
  /** The title of a show that has none. */
  titleFallback?: TText;
  /** The products pill with one product. */
  oneProductLabel?: TText;
  /** The products pill. `{count}` becomes how many. */
  productsLabel?: TText;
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

  /** The LIVE pill. Default: Amore's ink ("colors.text"). */
  liveColor?: TColor;
  /** The other pills. Default: Amore's wash for controls over video ("colors.scrim"). */
  pillColor?: TColor;
  /** The words and icons on the poster. */
  posterTextColor?: TColor;
  titleTypography?: TTypography;
  /** Card corner radius, 0–24. */
  cardRadius?: TNumber;
  /** Padding and margin around the card. Default: 16 at the sides, 8 below. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  liveLabel: "LIVE",
  auctionLabel: "AUCTION",
  titleFallback: "Live now",
  oneProductLabel: "1 Product",
  productsLabel: "{count} Products",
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

/** Wider than tall: the host in their room, as old Amore's on-air card. */
const CARD_SHAPE = 1.28;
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

/** 1.2k, 1.5M: a viewer count short enough for a pill. */
function shortCount(count: number, suffixes: Pick<typeof DEFAULTS, "thousandsSuffix" | "millionsSuffix">): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}${suffixes.millionsSuffix}`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, "")}${suffixes.thousandsSuffix}`;
  return String(count);
}

/** A pill on the poster: an icon and a few words. */
function Pill({ icon, label, fill, ink }: { icon: ReactNode; label: string; fill: string; ink: string }) {
  const { text, fontScaling } = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: fill }]}>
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
 * `LiveVideoTarget`), over its poster; otherwise, and on the web, the poster (decided 2026-10-05, Head
 * of Engineering: "the Live tab's 'Live now' card plays the show muted"). The whole card is one button
 * that opens the show. Nothing renders when nothing is on air. It takes sdk-apptile-live-selling's
 * `LiveStream` as it is, with the session's viewer count beside it (2026-10-13, "Way 1").
 */
export default function LiveNowCard01({
  live = null,
  viewerCount = null,
  onPress,
  videoActive = false,
  liveLabel,
  auctionLabel,
  titleFallback,
  oneProductLabel,
  productsLabel,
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
  liveColor = "colors.text",
  pillColor = "colors.scrim",
  posterTextColor = "#FFFFFF",
  titleTypography,
  cardRadius = 16,
  spacing,
}: LiveNowCard01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();

  // "12 minutes ago" is worked out as the card draws, so while it shows one it draws again every
  // minute: a card left on screen never says the show started longer ago than it did.
  const showsATime = showTime !== false && typeof live?.startedAtMs === "number" && live.startedAtMs > 0;
  const [, drawAgain] = useReducer((minutesPassed: number) => minutesPassed + 1, 0);
  useEffect(() => {
    if (!showsATime) return;
    const everyMinute = setInterval(drawAgain, MINUTE_MS);
    return () => clearInterval(everyMinute);
  }, [showsATime]);

  // After every hook, so hiding never changes the hook order.
  if (!live || typeof live !== "object") return null;

  const ink = getThemeValue(posterTextColor);
  const title = textOr(live.title, textOr(titleFallback, DEFAULTS.titleFallback));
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
  const products = showProductCount !== false && Array.isArray(live.products) ? live.products.length : null;
  const productsWords =
    products === null
      ? ""
      : products === 1
        ? textOr(oneProductLabel, DEFAULTS.oneProductLabel)
        : withCount(textOr(productsLabel, DEFAULTS.productsLabel), products);
  const auctionWords = showAuction !== false && live.isAuction === true ? textOr(auctionLabel, DEFAULTS.auctionLabel) : "";
  const liveWords = textOr(liveLabel, DEFAULTS.liveLabel);
  const pillFill = getThemeValue(pillColor);

  // One name for the whole card, which is one button: its title, then what else it shows.
  const accessibilityLabel = [
    textOr(cardAccessibilityLabel, DEFAULTS.cardAccessibilityLabel).split("{title}").join(title),
    viewers === null ? "" : withCount(textOr(watchingLabel, DEFAULTS.watchingLabel), viewers),
    auctionWords,
    productsWords,
    time,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          { borderRadius: clamp(cardRadius, 0, 24, 16), backgroundColor: getThemeValue("colors.surface") },
          pressed && styles.pressed,
        ]}
      >
        {typeof live.thumbnailUrl === "string" && live.thumbnailUrl ? (
          <Image source={{ uri: live.thumbnailUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} />
        ) : null}
        {/* The show, over its poster: the first frame paints over it. Muted, as a card is a picture nobody
            asked to hear, without changing the shopper's own sound setting. Not touchable, or the native
            video view keeps the tap meant for the card. */}
        {videoActive === true && Platform.OS !== "web" ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <LiveVideoTarget active muted style={styles.video} />
          </View>
        ) : null}
        <LinearGradient colors={SCRIM} locations={SCRIM_STOPS} style={styles.scrim} />
        {/* The pills along the top and the words along the bottom: one layer over the whole poster. */}
        <View style={styles.overlay}>
          <View style={styles.pills}>
            <Pill
              icon={<Ionicons name="radio-outline" size={15} color={ink} />}
              label={liveWords}
              fill={getThemeValue(liveColor)}
              ink={ink}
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
              />
            ) : null}
            {auctionWords ? (
              <Pill icon={<MaterialCommunityIcons name="gavel" size={14} color={ink} />} label={auctionWords} fill={pillFill} ink={ink} />
            ) : null}
          </View>
          <View style={styles.footer}>
            <View style={styles.words}>
              <Text
                allowFontScaling={fontScaling}
                numberOfLines={2}
                style={[{ color: ink }, text("heading", { size: 17, weight: "600", lineHeight: 22 }, titleTypography)]}
              >
                {title}
              </Text>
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
              />
            ) : null}
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: "100%", aspectRatio: CARD_SHAPE, overflow: "hidden" },
  video: { ...StyleSheet.absoluteFillObject },
  pressed: { opacity: 0.85 },
  scrim: { position: "absolute", left: 0, right: 0, bottom: 0, height: "45%" },
  // Fills the card, so the pills sit at the top and the words at the bottom.
  overlay: { ...StyleSheet.absoluteFillObject, padding: 12, justifyContent: "space-between" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  footer: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  // Takes the room left beside the products pill, so a long title wraps rather than pushing it off.
  words: { flex: 1 },
  time: { marginTop: 2, opacity: 0.82 },
});
