import { Ionicons } from "@expo/vector-icons";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { LivePreviewVideo, type LiveStream, type Replay } from "@tiledev/sdk-apptile-live-selling";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useTheme, withAlpha } from "@/core/providers";

export interface LiveSalesRail01Props {
  llPath?: string;
  title?: TText;
  hide?: TBoolean;
  showTitle?: TBoolean;
  /** A line under the heading. Shown only with `showSubtitle`. */
  subtitle?: TText;
  /** Default: off. */
  showSubtitle?: TBoolean;
  /** The link beside the heading ("See all"). Shown only with `showAction` and `onPressAction`. */
  actionLabel?: TText;
  /** Default: off. */
  showAction?: TBoolean;
  /**
   * `horizontal` (the default): one row of cards that scrolls sideways. `grid`: two columns that
   * scroll down, for a page of shows (the Live tab); the tile is then the page's scroller, with pull
   * to refresh and the next page near the end, and shows every show it is given.
   */
  layout?: TEnum<"horizontal" | "grid">;
  /**
   * `overlay` (the default): the badge, title and time on the photo. `below`: a play button on the
   * photo and the title and time under it; only the live show keeps its badge, and no viewer count.
   */
  cardStyle?: TEnum<"overlay" | "below">;
  /**
   * A recorded show's picture: `recording` (the default), one from the recording (the SDK's
   * `thumbnailUrl`, the encoder's frame grab); or `cover`, the cover the host chose for the show
   * (`coverUrl`), the recording's picture when it has none. A frame grab can catch any moment, the back
   * of a head or a gesture mid-sentence; a store whose covers suit a card shows those, as K-Marie's
   * earlier app did (2026-10-23, Head of Engineering: "Rail + Live tab grid").
   */
  replayPicture?: TEnum<"recording" | "cover">;
  /** `relative` (the default): "5 minutes ago". `date`: "23 Sep 2026, 03:44 pm". */
  timeFormat?: TEnum<"relative" | "date">;
  /** The month words in a `date` time, January to December, separated by spaces. Fewer than 12: the default. */
  monthNames?: TText;
  /** After a `date` time before noon. */
  amLabel?: TText;
  /** After a `date` time from noon. */
  pmLabel?: TText;
  /**
   * The show on air right now, if any: sdk-apptile-live-selling's `LiveStream`
   * (`useOngoingLive().liveNow`). It leads the rail, drawn from its `title` (none: `liveTitleFallback`),
   * poster (`thumbnailUrl`) and when it started (`startedAtMs`).
   */
  live?: LiveStream | null;
  /**
   * How many are watching the live show: the app's live session's `viewerCount`, once its room has said
   * it. Shown on a live card with its words on the photo. Null while it isn't known: no count.
   */
  viewerCount?: number | null;
  /**
   * The live card plays the show, without sound, over its poster: the screen's live session is in this
   * show's room and playing, the screen is on show and the show isn't in the bubble. Off: the poster
   * alone. Never on the web, where there is no live video.
   */
  videoActive?: boolean;
  /**
   * sdk-apptile-live-selling's `Replay`s, newest first (`useReplays().replays`): each card draws its
   * `title`, poster (`thumbnailUrl`), `viewCount` and when it was `publishedAt`. One without an id is skipped.
   */
  replays?: TList<Replay>;
  /** How many recorded shows a horizontal rail shows, 3–20. A grid shows every show it is given. */
  maxReplays?: TNumber;
  showViewerCount?: TBoolean;
  showTime?: TBoolean;
  liveLabel?: TText;
  replayLabel?: TText;
  liveTitleFallback?: TText;
  /** The time under a card, for a show that started or was published under a minute ago. */
  justNowLabel?: TText;
  /** The time under a card, 1 minute ago. The hour and day words work the same way. */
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
  /**
   * For screen readers: a card. `{badge}` becomes its badge (Live or Replay), `{title}` the show. What
   * else the card shows, its time and viewer count, follows it.
   */
  cardAccessibilityLabel?: TText;
  /** For screen readers: the live show's viewer count. `{count}` becomes how many. */
  watchingNowLabel?: TText;
  /** For screen readers: a recorded show's view count when it was watched once. */
  oneViewLabel?: TText;
  /** For screen readers: a recorded show's view count. `{count}` becomes how many. */
  viewsLabel?: TText;
  /** For screen readers: the link beside the heading. `{action}` becomes its words, `{title}` the heading. */
  actionAccessibilityLabel?: TText;
  /** Card width as a share of the screen, 0.3–0.6. */
  cardWidthFraction?: TNumber;
  /** Card corner radius, 0–16. */
  cardRadius?: TNumber;
  /** Gap between the cards, 4–24 (default 12): along the row, and between a grid's columns and rows. */
  gap?: TNumber;
  /**
   * Padding and margin of the heading and the link beside it. The line under the heading keeps the
   * same left and right. Default: 10.5 above and below, 14 at the left and 16 at the right, so the link
   * lines up with the last card.
   */
  headingSpacing?: TSpacing;
  /**
   * One row only: padding and margin of the row of cards. The left and right padding are the space
   * before the first card and after the last, and scroll with the cards. Default: 16 at the left and right.
   */
  cardRowSpacing?: TSpacing;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Default: grey, #707070. */
  subtitleColor?: TColor;
  /** Default: the theme's onBackground. */
  actionColor?: TColor;
  cardTitleTypography?: TTypography;
  /** The date or time under a card (`cardStyle` "below"). Default: grey, #707070. */
  timeColor?: TColor;
  /** The play button on a card's photo (`cardStyle` "below"), 36–64. Default: 56. */
  playButtonSize?: TNumber;
  /** The Live badge. Default: red, #f0323c. */
  liveColor?: TColor;
  /** The Live badge's icon and words, on `liveColor`. Default: white, #FFFFFF. */
  liveTextColor?: TColor;
  /** The Replay pill. Default: white, #ffffff. */
  replayPillColor?: TColor;
  /** Default: black, #000000. */
  replayPillTextColor?: TColor;
  onPressLive?: () => void;
  /** A recorded show's card: that recording, the SDK's `Replay` as it was given. */
  onPressReplay?: (replay: Replay) => void;
  /** The link beside the heading. */
  onPressAction?: () => void;
  /** Grid only: the pull-to-refresh spinner, while a refresh runs. */
  refreshing?: boolean;
  /** Grid only: pull to refresh. */
  onRefresh?: () => void;
  /** Grid only: the next page, near the end. */
  onEndReached?: () => void;
}

const DEFAULTS = {
  title: "Shop Live Sales",
  liveLabel: "Live",
  replayLabel: "Replay",
  liveTitleFallback: "Live now",
  justNowLabel: "just now",
  oneMinuteAgoLabel: "1 minute ago",
  minutesAgoLabel: "{count} minutes ago",
  oneHourAgoLabel: "1 hour ago",
  hoursAgoLabel: "{count} hours ago",
  oneDayAgoLabel: "1 day ago",
  daysAgoLabel: "{count} days ago",
  thousandsSuffix: "k",
  millionsSuffix: "M",
  cardAccessibilityLabel: "{badge}: {title}",
  watchingNowLabel: "{count} watching",
  oneViewLabel: "1 view",
  viewsLabel: "{count} views",
  subtitle: "",
  actionLabel: "See all",
  actionAccessibilityLabel: "{action}: {title}",
  monthNames: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec",
  amLabel: "am",
  pmLabel: "pm",
};

/** A `below` card's photo is this many times taller than it is wide. */
const POSTER_HEIGHT_RATIO = 1.43;
/** The grid: two columns, 16 from the screen's edges; the gap between the cards and the rows is `gap`. */
const GRID = { columns: 2, edge: 16 } as const;
/** Between two cards, unless the PM sets `gap`. */
const CARD_GAP = 12;
/** Between the heading and the link beside it. */
const HEADING_TO_LINK = 14;
/** Under the line under the heading. */
const UNDER_SUBTITLE = 12;

const HEADING_SPACING: TSpacing = { paddingTop: 10.5, paddingRight: 16, paddingBottom: 10.5, paddingLeft: 14 };
const CARD_ROW_SPACING: TSpacing = { paddingRight: 16, paddingLeft: 16 };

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

const MINUTE_MS = 60_000;
const SCRIM = ["transparent", "rgba(0,0,0,0.78)", "#000"] as const;
const SCRIM_STOPS = [0, 0.45, 1] as const;

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** A template with `{count}` filled in. */
const withCount = (template: string, count: number) => template.split("{count}").join(String(count));

/** The PM's words, or the default when they're empty or not words at all (a bad publish). */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

type TimeAgoLabels = Pick<
  typeof DEFAULTS,
  "justNowLabel" | "oneMinuteAgoLabel" | "minutesAgoLabel" | "oneHourAgoLabel" | "hoursAgoLabel" | "oneDayAgoLabel" | "daysAgoLabel"
>;

/** "5 minutes ago": how long before `nowMs` a show started or was published. Empty without a time. */
function timeAgo(fromMs: unknown, nowMs: number, labels: TimeAgoLabels): string {
  if (typeof fromMs !== "number" || !fromMs || !Number.isFinite(fromMs)) return "";
  const minutes = Math.floor((nowMs - fromMs) / MINUTE_MS);
  if (minutes < 1) return labels.justNowLabel;
  if (minutes < 60) return minutes === 1 ? labels.oneMinuteAgoLabel : withCount(labels.minutesAgoLabel, minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? labels.oneHourAgoLabel : withCount(labels.hoursAgoLabel, hours);
  const days = Math.floor(hours / 24);
  return days === 1 ? labels.oneDayAgoLabel : withCount(labels.daysAgoLabel, days);
}

type DateLabels = Pick<typeof DEFAULTS, "monthNames" | "amLabel" | "pmLabel">;

/** "23 Sep 2026, 03:44 pm": the day a show started or was published, and the time. Empty without a time. */
function dateLabel(fromMs: unknown, labels: DateLabels): string {
  if (typeof fromMs !== "number" || !fromMs) return "";
  const date = new Date(fromMs);
  if (Number.isNaN(date.getTime())) return "";
  const givenMonths = String(labels.monthNames).trim().split(/\s+/);
  const months = givenMonths.length >= 12 ? givenMonths : DEFAULTS.monthNames.split(" ");
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  const hour = date.getHours();
  const meridiem = hour >= 12 ? labels.pmLabel : labels.amLabel;
  return `${twoDigits(date.getDate())} ${months[date.getMonth()]} ${date.getFullYear()}, ${twoDigits(hour % 12 || 12)}:${twoDigits(date.getMinutes())} ${meridiem}`;
}

/** A count that was sent, as a whole number of 0 or more; anything else isn't known. */
const knownCount = (count: unknown) =>
  typeof count === "number" && Number.isFinite(count) && count >= 0 ? Math.floor(count) : null;

/** Words the SDK sent, or nothing for a value that isn't words. */
const wordsOrNothing = (value: unknown) => (typeof value === "string" ? value : "");

/** A poster's address, or null for one that isn't words. */
const posterOf = (url: unknown) => (typeof url === "string" && url ? url : null);
/** A recorded show's picture, as `replayPicture` says: its cover, else the recording's. */
const replayPoster = (replay: Replay, picture: unknown) =>
  (picture === "cover" ? posterOf(replay.coverUrl) : null) ?? posterOf(replay.thumbnailUrl);

/** A card on the rail: the show on air, or a recorded show. */
type RailItem = { kind: "live" } | { kind: "replay"; replay: Replay };

/** Which show is on air, or null for none: its id, or "on air" for a show the feed sent without one. */
const liveShowIdOf = (onAir: LiveStream | null) =>
  onAir ? (typeof onAir.streamingId === "string" && onAir.streamingId) || "on air" : null;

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

/** Each recording that can be drawn: one that isn't a recording, or has no id to key its card, is skipped. */
function drawableReplays(replays: TList<Replay> | null | undefined): Replay[] {
  return (Array.isArray(replays) ? replays : []).filter(
    (replay): replay is Replay => !!replay && typeof replay === "object" && typeof replay.id === "string" && replay.id !== "",
  );
}

/**
 * Grid cell padding that gives every card the same width: the edges' padding on the outer cells and
 * the gap across each inner seam, the same total on every cell. Depends on the column and the gap
 * only, so nothing is measured.
 */
function gridCellPadding(column: number, gapBetweenCards: number) {
  const share = (GRID.edge * 2 + (GRID.columns - 1) * gapBetweenCards) / GRID.columns;
  const paddingLeft = GRID.edge - column * (share - gapBetweenCards);
  return { paddingLeft, paddingRight: share - paddingLeft, paddingBottom: gapBetweenCards };
}

/** 1.2k, 1.5M: a viewer count short enough for a badge. */
function shortCount(count: number, suffixes: Pick<typeof DEFAULTS, "thousandsSuffix" | "millionsSuffix">): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}${suffixes.millionsSuffix}`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, "")}${suffixes.thousandsSuffix}`;
  return String(count);
}

/**
 * The live show's preview, over the card's poster: the first frame paints over it. A small, silent Bunny
 * stream (the SDK's `LivePreviewVideo`), never the show's own room, so a shopper on this screen isn't billed
 * as a viewer. Not touchable, or the native video view keeps the tap meant for the card.
 */
function LiveShowVideo({ show }: { show: LiveStream | null }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LivePreviewVideo show={show} active style={styles.video} />
    </View>
  );
}

interface CardProps {
  width: number;
  radius: number;
  title: string;
  subtitle: string;
  thumbnailUrl: string | null;
  /** The live card, while the screen says the show plays on it. */
  playsLiveShow?: LiveStream | null;
  /** Already shortened: "1.2k". */
  count?: string;
  pill: { label: string; icon: keyof typeof Ionicons.glyphMap; fill: string; ink: string };
  placeholder: string;
  titleTypography?: TTypography;
  accessibilityLabel: string;
  onPress?: () => void;
}

function Card({ width, radius, title, subtitle, thumbnailUrl, playsLiveShow = null, count, pill, placeholder, titleTypography, accessibilityLabel, onPress }: CardProps) {
  const { text, fontScaling } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { width, borderRadius: radius, backgroundColor: placeholder },
        pressed && styles.pressed,
      ]}
    >
      {thumbnailUrl ? <Image source={{ uri: thumbnailUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
      {playsLiveShow ? <LiveShowVideo show={playsLiveShow} /> : null}
      <LinearGradient colors={SCRIM} locations={SCRIM_STOPS} style={styles.scrim} />
      <View style={styles.pills}>
        <View style={[styles.pill, { backgroundColor: pill.fill }]}>
          <Ionicons name={pill.icon} size={15} color={pill.ink} />
          <Text allowFontScaling={fontScaling} style={[{ color: pill.ink }, text("body", { size: 12.25 })]}>{pill.label}</Text>
        </View>
        {count !== undefined ? (
          <View style={styles.viewers}>
            <Ionicons name="people" size={14} color="#fff" />
            <Text allowFontScaling={fontScaling} style={[styles.onVideo, text("body", { size: 12.25 })]}>{count}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.caption}>
        <Text allowFontScaling={fontScaling} numberOfLines={2} style={[styles.onVideo, text("heading", { size: 17, weight: "700", lineHeight: 22 }, titleTypography)]}>
          {title}
        </Text>
        {subtitle ? (
          <Text allowFontScaling={fontScaling} style={[styles.onVideo, styles.subtitle, text("body", { size: 12.25 })]}>{subtitle}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

interface BelowCardProps {
  width: number;
  radius: number;
  title: string;
  time: string;
  thumbnailUrl: string | null;
  /** The live card, while the screen says the show plays on it: the picture in place of the play button. */
  playsLiveShow?: LiveStream | null;
  /** The live show's badge on the photo; recorded shows have none. */
  pill?: { label: string; icon: keyof typeof Ionicons.glyphMap; fill: string; ink: string };
  placeholder: string;
  titleTypography?: TTypography;
  timeColor: string;
  playButtonSize: number;
  accessibilityLabel: string;
  onPress?: () => void;
}

/** A card with its words under the photo: a play button on the photo, then the title and the time. */
function BelowCard({
  width,
  radius,
  title,
  time,
  thumbnailUrl,
  playsLiveShow = null,
  pill,
  placeholder,
  titleTypography,
  timeColor,
  playButtonSize,
  accessibilityLabel,
  onPress,
}: BelowCardProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const ink = getThemeValue("colors.onBackground");
  const page = getThemeValue("colors.background");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [{ width }, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.poster,
          { height: Math.round(width * POSTER_HEIGHT_RATIO), borderRadius: radius, backgroundColor: placeholder },
        ]}
      >
        {thumbnailUrl ? <Image source={{ uri: thumbnailUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
        {playsLiveShow ? <LiveShowVideo show={playsLiveShow} /> : null}
        {pill ? (
          <View style={styles.pills}>
            <View style={[styles.pill, { backgroundColor: pill.fill }]}>
              <Ionicons name={pill.icon} size={15} color={pill.ink} />
              <Text allowFontScaling={fontScaling} style={[{ color: pill.ink }, text("body", { size: 12.25 })]}>{pill.label}</Text>
            </View>
          </View>
        ) : null}
        {/* Ink washed over the photo and ringed in the page colour, so it reads on light and dark frames.
            Not over the live show playing: a play button on a moving picture would say it is paused. */}
        {playsLiveShow ? null : (
          <View
            style={[
              styles.playDisc,
              { width: playButtonSize, height: playButtonSize, borderRadius: playButtonSize / 2 },
              { backgroundColor: withAlpha(ink, 0.35), borderColor: withAlpha(page, 0.9) },
            ]}
          >
            <Ionicons name="play" size={Math.round((playButtonSize * 26) / 56)} color={page} style={styles.playGlyph} />
          </View>
        )}
      </View>
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={2}
        style={[styles.belowTitle, { color: ink }, text("body", { size: 14, lineHeight: 18 }, titleTypography)]}
      >
        {title}
      </Text>
      {time ? (
        <Text allowFontScaling={fontScaling} style={[styles.belowTime, { color: timeColor }, text("caption", { size: 12 })]}>
          {time}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * "Shop Live Sales": the live show (if any) followed by recorded shows. The live card plays the show,
 * muted, over its poster when the screen says so (`videoActive`, through the SDK's `LivePreviewVideo`),
 * as the Live tab's `LiveNowCard01` does; otherwise, and on the web, the poster (decided 2026-10-05,
 * Head of Engineering: posters are often the wide, transparent Apptile logo, which reads as a
 * broken image). A word the PM cleared, or one that isn't words, falls back to its default. It takes
 * sdk-apptile-live-selling's `LiveStream` and `Replay`s as they are, with the session's viewer count
 * beside the show (2026-10-13, "Way 1").
 */
export default function LiveSalesRail01({
  title = DEFAULTS.title,
  hide = false,
  showTitle = true,
  subtitle = DEFAULTS.subtitle,
  showSubtitle = false,
  actionLabel = DEFAULTS.actionLabel,
  showAction = false,
  layout = "horizontal",
  cardStyle = "overlay",
  replayPicture = "recording",
  timeFormat = "relative",
  monthNames = DEFAULTS.monthNames,
  amLabel = DEFAULTS.amLabel,
  pmLabel = DEFAULTS.pmLabel,
  live = null,
  viewerCount = null,
  videoActive = false,
  replays: givenReplays,
  maxReplays = 20,
  showViewerCount = true,
  showTime = true,
  liveLabel = DEFAULTS.liveLabel,
  replayLabel = DEFAULTS.replayLabel,
  liveTitleFallback = DEFAULTS.liveTitleFallback,
  justNowLabel = DEFAULTS.justNowLabel,
  oneMinuteAgoLabel = DEFAULTS.oneMinuteAgoLabel,
  minutesAgoLabel = DEFAULTS.minutesAgoLabel,
  oneHourAgoLabel = DEFAULTS.oneHourAgoLabel,
  hoursAgoLabel = DEFAULTS.hoursAgoLabel,
  oneDayAgoLabel = DEFAULTS.oneDayAgoLabel,
  daysAgoLabel = DEFAULTS.daysAgoLabel,
  thousandsSuffix = DEFAULTS.thousandsSuffix,
  millionsSuffix = DEFAULTS.millionsSuffix,
  cardAccessibilityLabel = DEFAULTS.cardAccessibilityLabel,
  watchingNowLabel = DEFAULTS.watchingNowLabel,
  oneViewLabel = DEFAULTS.oneViewLabel,
  viewsLabel = DEFAULTS.viewsLabel,
  actionAccessibilityLabel = DEFAULTS.actionAccessibilityLabel,
  cardWidthFraction = 0.42,
  cardRadius = 8,
  gap = CARD_GAP,
  headingSpacing,
  cardRowSpacing,
  titleColor,
  titleTypography,
  subtitleColor,
  actionColor,
  cardTitleTypography,
  timeColor,
  playButtonSize = 56,
  liveColor,
  liveTextColor,
  replayPillColor,
  replayPillTextColor,
  onPressLive,
  onPressReplay,
  onPressAction,
  refreshing = false,
  onRefresh,
  onEndReached,
}: LiveSalesRail01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const isGrid = layout === "grid";
  const cardsBelow = cardStyle === "below";
  const replays = useMemo(() => drawableReplays(givenReplays), [givenReplays]);
  // The show on air, or none for a value that isn't a show.
  const onAir = live && typeof live === "object" ? live : null;
  const visibleReplays = isGrid ? replays : replays.slice(0, Math.round(clamp(maxReplays, 3, 20, 20)));

  // "5 minutes ago" is worked out as the rail draws, so while it shows one it draws again every
  // minute: a rail left on screen never says a show started longer ago than it did. A date never moves.
  const showsATime =
    !hide &&
    showTime &&
    timeFormat !== "date" &&
    ((typeof onAir?.startedAtMs === "number" && !!onAir.startedAtMs) ||
      visibleReplays.some((replay) => typeof replay.publishedAt === "string" && !!replay.publishedAt));
  const [, drawAgain] = useReducer((minutesPassed: number) => minutesPassed + 1, 0);
  useEffect(() => {
    if (!showsATime) return;
    const everyMinute = setInterval(drawAgain, MINUTE_MS);
    return () => clearInterval(everyMinute);
  }, [showsATime]);

  // A show that goes live takes the rail's first place, so the rail goes back to its start to show it: a
  // shopper who had scrolled along would miss it. Never under their finger (then as they let go), and only
  // for a new show on air: a refresh with the same show leaves the rail where the shopper put it. One row
  // only; the grid (a page of shows) stays where it is.
  const railList = useRef<FlashListRef<RailItem>>(null);
  const reduceMotion = useReduceMotion();
  const liveShowId = liveShowIdOf(onAir);
  const previousLiveShowId = useRef(liveShowId);
  const fingerOnRail = useRef(false);
  const backToStartOnLetGo = useRef(false);
  useEffect(() => {
    const newShowOnAir = liveShowId !== null && liveShowId !== previousLiveShowId.current;
    previousLiveShowId.current = liveShowId;
    if (!newShowOnAir) return;
    if (fingerOnRail.current) backToStartOnLetGo.current = true;
    else railList.current?.scrollToOffset({ offset: 0, animated: !reduceMotion });
  }, [liveShowId, reduceMotion]);

  // After every hook, so hiding never changes the hook order.
  if (hide || (!onAir && visibleReplays.length === 0)) return null;

  const gapBetweenCards = clamp(gap, 4, 24, CARD_GAP);
  const width = isGrid
    ? Math.floor((screenWidth - GRID.edge * 2 - gapBetweenCards * (GRID.columns - 1)) / GRID.columns)
    : Math.round(screenWidth * clamp(cardWidthFraction, 0.3, 0.6, 0.42));
  const radius = clamp(cardRadius, 0, 16, 8);
  const placeholder = "#F1F1F1";
  const nowMs = Date.now();
  // The live card plays the show only when the screen says so, and never on the web (no live video there).
  const liveShowPlays = videoActive === true && Platform.OS !== "web" ? live : null;
  // Every word the PM can set, with a cleared or bad one back at its default.
  const words = {
    title: textOr(title, DEFAULTS.title),
    liveLabel: textOr(liveLabel, DEFAULTS.liveLabel),
    replayLabel: textOr(replayLabel, DEFAULTS.replayLabel),
    liveTitleFallback: textOr(liveTitleFallback, DEFAULTS.liveTitleFallback),
    cardAccessibilityLabel: textOr(cardAccessibilityLabel, DEFAULTS.cardAccessibilityLabel),
    watchingNowLabel: textOr(watchingNowLabel, DEFAULTS.watchingNowLabel),
    oneViewLabel: textOr(oneViewLabel, DEFAULTS.oneViewLabel),
    viewsLabel: textOr(viewsLabel, DEFAULTS.viewsLabel),
    actionAccessibilityLabel: textOr(actionAccessibilityLabel, DEFAULTS.actionAccessibilityLabel),
  };
  const timeAgoLabels = {
    justNowLabel: textOr(justNowLabel, DEFAULTS.justNowLabel),
    oneMinuteAgoLabel: textOr(oneMinuteAgoLabel, DEFAULTS.oneMinuteAgoLabel),
    minutesAgoLabel: textOr(minutesAgoLabel, DEFAULTS.minutesAgoLabel),
    oneHourAgoLabel: textOr(oneHourAgoLabel, DEFAULTS.oneHourAgoLabel),
    hoursAgoLabel: textOr(hoursAgoLabel, DEFAULTS.hoursAgoLabel),
    oneDayAgoLabel: textOr(oneDayAgoLabel, DEFAULTS.oneDayAgoLabel),
    daysAgoLabel: textOr(daysAgoLabel, DEFAULTS.daysAgoLabel),
  };
  const dateLabels = { monthNames, amLabel: textOr(amLabel, DEFAULTS.amLabel), pmLabel: textOr(pmLabel, DEFAULTS.pmLabel) };
  /** A show's time, written the way the PM chose: "5 minutes ago" or the date. */
  const timeLabel = (fromMs: unknown) =>
    !showTime ? "" : timeFormat === "date" ? dateLabel(fromMs, dateLabels) : timeAgo(fromMs, nowMs, timeAgoLabels);
  const countSuffixes = {
    thousandsSuffix: textOr(thousandsSuffix, DEFAULTS.thousandsSuffix),
    millionsSuffix: textOr(millionsSuffix, DEFAULTS.millionsSuffix),
  };
  /** What a screen reader says for a card: its badge and title, then the time and count it shows. */
  const cardLabel = (badge: string, cardTitle: string, time: string, spokenCount: string) =>
    [words.cardAccessibilityLabel.split("{badge}").join(badge).split("{title}").join(cardTitle), time, spokenCount].filter(Boolean).join(", ");
  const items: RailItem[] = [
    ...(onAir ? [{ kind: "live" } as const] : []),
    ...visibleReplays.map((replay) => ({ kind: "replay", replay }) as const),
  ];
  const livePill = { label: words.liveLabel, icon: "radio-outline" as const, fill: getThemeValue(liveColor, "#f0323c"), ink: getThemeValue(liveTextColor, "#FFFFFF") };
  // The words-under cards' time colour and play button.
  const belowCardLook = { timeColor: getThemeValue(timeColor, "#707070"), playButtonSize: Math.round(clamp(playButtonSize, 36, 64, 56)) };

  const renderCard = (item: RailItem): ReactNode => {
    if (item.kind === "live" && onAir) {
      const liveTitle = wordsOrNothing(onAir.title) || words.liveTitleFallback;
      const time = timeLabel(onAir.startedAtMs);
      if (cardsBelow) {
        return (
          <BelowCard
            width={width}
            radius={radius}
            title={liveTitle}
            time={time}
            thumbnailUrl={posterOf(onAir.thumbnailUrl)}
            playsLiveShow={liveShowPlays}
            pill={livePill}
            placeholder={placeholder}
            titleTypography={cardTitleTypography}
            {...belowCardLook}
            accessibilityLabel={cardLabel(words.liveLabel, liveTitle, time, "")}
            onPress={onPressLive}
          />
        );
      }
      const viewers = showViewerCount ? knownCount(viewerCount) : null;
      const spokenViewers = viewers === null ? "" : withCount(words.watchingNowLabel, viewers);
      return (
        <Card
          width={width}
          radius={radius}
          title={liveTitle}
          subtitle={time}
          thumbnailUrl={posterOf(onAir.thumbnailUrl)}
          playsLiveShow={liveShowPlays}
          count={viewers === null ? undefined : shortCount(viewers, countSuffixes)}
          pill={livePill}
          placeholder={placeholder}
          titleTypography={cardTitleTypography}
          accessibilityLabel={cardLabel(words.liveLabel, liveTitle, time, spokenViewers)}
          onPress={onPressLive}
        />
      );
    }
    if (item.kind === "replay") {
      const { replay } = item;
      const replayTitle = wordsOrNothing(replay.title);
      const time = timeLabel(typeof replay.publishedAt === "string" && replay.publishedAt ? Date.parse(replay.publishedAt) : null);
      if (cardsBelow) {
        return (
          <BelowCard
            width={width}
            radius={radius}
            title={replayTitle}
            time={time}
            thumbnailUrl={replayPoster(replay, replayPicture)}
            placeholder={placeholder}
            titleTypography={cardTitleTypography}
            {...belowCardLook}
            accessibilityLabel={cardLabel(words.replayLabel, replayTitle, time, "")}
            onPress={() => onPressReplay?.(replay)}
          />
        );
      }
      const views = showViewerCount ? knownCount(replay.viewCount) : null;
      const spokenViews = views === null ? "" : views === 1 ? words.oneViewLabel : withCount(words.viewsLabel, views);
      return (
        <Card
          width={width}
          radius={radius}
          title={replayTitle}
          subtitle={time}
          thumbnailUrl={replayPoster(replay, replayPicture)}
          count={views === null ? undefined : shortCount(views, countSuffixes)}
          pill={{
            label: words.replayLabel,
            icon: "play-outline",
            fill: getThemeValue(replayPillColor, "#ffffff"),
            ink: getThemeValue(replayPillTextColor, "#000000"),
          }}
          placeholder={placeholder}
          titleTypography={cardTitleTypography}
          accessibilityLabel={cardLabel(words.replayLabel, replayTitle, time, spokenViews)}
          onPress={() => onPressReplay?.(replay)}
        />
      );
    }
    return null;
  };

  const actionShown = showAction && !!onPressAction && typeof actionLabel === "string" && !!actionLabel.trim();
  const subtitleShown = showSubtitle && typeof subtitle === "string" && !!subtitle.trim();
  const headingBox = spacingStyle(headingSpacing, HEADING_SPACING);
  const headingText = showTitle ? (
    <Text
      allowFontScaling={fontScaling}
      accessibilityRole="header"
      style={[
        actionShown && styles.headingBesideAction,
        { color: getThemeValue(titleColor, "colors.onBackground") },
        text("heading", { size: 17.5, weight: "600" }, titleTypography),
      ]}
    >
      {words.title}
    </Text>
  ) : null;
  const heading = (
    <>
      {actionShown ? (
        <View style={[styles.headingRow, headingBox]}>
          {headingText}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={words.actionAccessibilityLabel
              .split("{action}")
              .join(actionLabel)
              .split("{title}")
              .join(words.title)}
            hitSlop={8}
            onPress={onPressAction}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(actionColor, "colors.onBackground") }, text("body", { size: 16, weight: "600" })]}>
              {actionLabel}
            </Text>
          </Pressable>
        </View>
      ) : headingText ? (
        <View style={headingBox}>{headingText}</View>
      ) : null}
      {subtitleShown ? (
        <Text
          allowFontScaling={fontScaling}
          style={[
            // In line with the heading: its left and right, and its own space under it.
            {
              paddingLeft: headingBox.paddingLeft,
              paddingRight: headingBox.paddingRight,
              marginLeft: headingBox.marginLeft,
              marginRight: headingBox.marginRight,
              paddingBottom: UNDER_SUBTITLE,
            },
            { color: getThemeValue(subtitleColor, "#707070") },
            text("body", { size: 13 }),
          ]}
        >
          {subtitle}
        </Text>
      ) : null}
    </>
  );

  // The grid scrolls the page: the heading rides at its top, and it refreshes and pages like a product grid.
  if (isGrid) {
    return (
      <FlashList
        key="grid"
        data={items}
        numColumns={GRID.columns}
        keyExtractor={(item) => (item.kind === "live" ? "live" : item.replay.id)}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={heading}
        renderItem={({ item, index }) => <View style={gridCellPadding(index % GRID.columns, gapBetweenCards)}>{renderCard(item)}</View>}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={getThemeValue("colors.primary")} /> : undefined
        }
      />
    );
  }

  // The row's left and right padding scroll with the cards; the rest of its spacing goes around the row.
  const { paddingLeft: rowStart, paddingRight: rowEnd, ...aroundRow } = spacingStyle(cardRowSpacing, CARD_ROW_SPACING);
  const rail = (
    <FlashList
      ref={railList}
      horizontal
      data={items}
      keyExtractor={(item) => (item.kind === "live" ? "live" : item.replay.id)}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingLeft: rowStart, paddingRight: rowEnd }}
      // FlashList 2 keeps the first card on screen where it was when the list changes. A show going live
      // comes in front of it, so the live card was kept just off the left edge, out of sight, even with the
      // rail at its start (2026-12-21). Newest first, the rail has nothing to hold in place.
      maintainVisibleContentPosition={{ disabled: true }}
      onScrollBeginDrag={() => {
        fingerOnRail.current = true;
      }}
      onScrollEndDrag={() => {
        fingerOnRail.current = false;
        if (!backToStartOnLetGo.current) return;
        backToStartOnLetGo.current = false;
        railList.current?.scrollToOffset({ offset: 0, animated: !reduceMotion });
      }}
      // Each card carries the gap after it (FlashList positions items itself, so no `gap`).
      renderItem={({ item, index }) => (
        <View style={index < items.length - 1 && { paddingRight: gapBetweenCards }}>{renderCard(item)}</View>
      )}
    />
  );

  return (
    <View>
      {heading}
      <View style={aroundRow}>
        {cardsBelow ? (
          // Words under the photo vary in height; a horizontal FlashList sizes itself to its tallest card.
          rail
        ) : (
          // Cards are 2:3, so the rail's height is known up front.
          <View style={{ height: Math.round(width * 1.5) }}>{rail}</View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headingRow: { flexDirection: "row", alignItems: "center", gap: HEADING_TO_LINK },
  headingBesideAction: { flexShrink: 1 },
  // At the heading's right edge: in line with the last card by default.
  action: { marginLeft: "auto" },
  card: { aspectRatio: 2 / 3, overflow: "hidden" },
  video: { ...StyleSheet.absoluteFill },
  pressed: { opacity: 0.85 },
  scrim: { position: "absolute", left: 0, right: 0, bottom: 0, height: "34%" },
  pills: { position: "absolute", top: 8, left: 8, right: 8, flexDirection: "row", alignItems: "center", gap: 8 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  viewers: { flexDirection: "row", alignItems: "center", gap: 4 },
  onVideo: { color: "#fff" },
  caption: { position: "absolute", left: 8, right: 8, bottom: 8 },
  subtitle: { marginTop: 2 },
  poster: { overflow: "hidden", justifyContent: "center", alignItems: "center" },
  // Its size is the tile's `playButtonSize`.
  playDisc: { borderWidth: 1.5, justifyContent: "center", alignItems: "center" },
  // The triangle's glyph box leans left; nudged so it reads centred.
  playGlyph: { marginLeft: 3 },
  belowTitle: { marginTop: 8 },
  belowTime: { marginTop: 4 },
});
