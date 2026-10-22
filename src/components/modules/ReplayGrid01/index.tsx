import { Ionicons } from "@expo/vector-icons";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { Image } from "@tiledev/react-native-performant-image";
import type { Replay } from "@tiledev/sdk-apptile-live-selling";
import type { TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useCallback, useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useTheme, withAlpha } from "@/core/providers";

export interface ReplayGrid01Props {
  llPath?: string;
  /** The screen is showing its empty or error state instead. Nothing renders, children included. */
  hidden?: boolean;
  /**
   * sdk-apptile-live-selling's `Replay`s, newest first (`useReplays().replays`). Each card draws its
   * poster (`thumbnailUrl`; none: the card's plain colour), `title`, `viewCount` and when it was
   * `publishedAt`, as `timeFormat` says (none, or a date that can't be read: no time). One without an
   * id is skipped.
   */
  replays?: TList<Replay>;
  /** The first load: a spinner under the children until there are cards. */
  loading?: boolean;
  /** The next page is loading: a spinner under the last row. */
  loadingMore?: boolean;
  /** The pull-to-refresh spinner is showing. */
  refreshing?: boolean;
  /** Pull to refresh. Without it, the grid can't be pulled. */
  onRefresh?: () => void;
  /** The shopper scrolled to half a screen from the end: the screen loads the next page. */
  onEndReached?: () => void;
  /** A card was tapped: that recording, the SDK's `Replay` as it was given. */
  onPressReplay?: (replay: Replay) => void;
  /**
   * Tiles that scroll above the cards (the Live tab's headings and its live show). The grid is the
   * screen's scroller, so what scrolls with it has to be inside it: the documented exception to "no
   * tile inside a tile". JSX children, which the dashboard's Layers tree reads.
   */
  children?: ReactNode;

  /** Under a card, for a show published under a minute ago. The minute, hour and day words work the same way. */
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
  /** After a view count in thousands: 1.2k. */
  thousandsSuffix?: TText;
  /** After a view count in millions: 1.5M. */
  millionsSuffix?: TText;
  /** The month words in a `date` time, January to December, separated by spaces. Fewer than 12: the default. */
  monthNames?: TText;
  /** After a `date` time before noon. */
  amLabel?: TText;
  /** After a `date` time from noon. */
  pmLabel?: TText;
  /** For screen readers: a card. `{title}` becomes the show; its time and its views follow. */
  cardAccessibilityLabel?: TText;
  /** For screen readers: a show watched once. */
  oneViewLabel?: TText;
  /** For screen readers: a show's views. `{count}` becomes how many. */
  viewsLabel?: TText;
  /** For screen readers: the spinner while the first load runs. */
  loadingLabel?: TText;
  /** For screen readers: the spinner under the last row while the next page loads. */
  loadingMoreLabel?: TText;

  /** The views pill on each poster. */
  showViews?: TBoolean;
  /** When each show was published, under its title. */
  showTime?: TBoolean;
  /** `relative` (the default): "5 minutes ago". `date`: "23 Sep 2026, 03:44 pm". */
  timeFormat?: TEnum<"relative" | "date">;
  /**
   * A card's picture: `recording` (the default), one from the recording (the SDK's `thumbnailUrl`, the
   * encoder's frame grab); or `cover`, the cover the host chose for the show (`coverUrl`), the
   * recording's picture when it has none. LiveSalesRail01's `replayPicture`, the same choice
   * (2026-10-23, Head of Engineering: "Rail + Live tab grid").
   */
  replayPicture?: TEnum<"recording" | "cover">;

  /**
   * Padding and margin of the cards. Left and right are the grid's edges, top and bottom the space
   * above and below each row; margins go around all the cards, not the tiles in `children`.
   * Default: 16 at the edges and 12 under each row.
   */
  spacing?: TSpacing;
  /** Gap between the two cards in a row, 4–16. */
  gap?: TNumber;
  /** Poster corner radius, 0–16. */
  cardRadius?: TNumber;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The time under the title. Default: grey, #707070. */
  timeColor?: TColor;
  /** The views pill. Default: see-through dark, rgba(17,17,17,0.45), as controls over video. */
  viewsPillColor?: TColor;
  /** Default: white, #FFFFFF. */
  viewsTextColor?: TColor;
  /** The spinners. Default: the theme's primary. */
  accentColor?: TColor;
}

const DEFAULTS = {
  justNowLabel: "just now",
  oneMinuteAgoLabel: "1 minute ago",
  minutesAgoLabel: "{count} minutes ago",
  oneHourAgoLabel: "1 hour ago",
  hoursAgoLabel: "{count} hours ago",
  oneDayAgoLabel: "1 day ago",
  daysAgoLabel: "{count} days ago",
  thousandsSuffix: "k",
  millionsSuffix: "M",
  monthNames: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec",
  amLabel: "am",
  pmLabel: "pm",
  cardAccessibilityLabel: "Replay: {title}",
  oneViewLabel: "1 view",
  viewsLabel: "{count} views",
  loadingLabel: "Loading shows",
  loadingMoreLabel: "Loading more shows",
};

/** Two cards a row: a page of shows. */
const COLUMNS = 2;
/** A poster is this many times taller than it is wide. */
const POSTER_HEIGHT_RATIO = 1.43;
const MINUTE_MS = 60_000;

const SPACING: TSpacing = { paddingRight: 16, paddingBottom: 12, paddingLeft: 16 };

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

type Words = typeof DEFAULTS;

/** "3 days ago": how long before `nowMs` a show was published. Empty without a usable date. */
function timeAgo(publishedAt: unknown, nowMs: number, words: Words): string {
  const fromMs = typeof publishedAt === "string" && publishedAt ? Date.parse(publishedAt) : Number.NaN;
  if (!Number.isFinite(fromMs)) return "";
  const minutes = Math.floor((nowMs - fromMs) / MINUTE_MS);
  if (minutes < 1) return words.justNowLabel;
  if (minutes < 60) return minutes === 1 ? words.oneMinuteAgoLabel : withCount(words.minutesAgoLabel, minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? words.oneHourAgoLabel : withCount(words.hoursAgoLabel, hours);
  const days = Math.floor(hours / 24);
  return days === 1 ? words.oneDayAgoLabel : withCount(words.daysAgoLabel, days);
}

/** "23 Sep 2026, 03:44 pm": the day a show was published, and the time. Empty without a usable date. */
function dateLabel(publishedAt: unknown, words: Words): string {
  const fromMs = typeof publishedAt === "string" && publishedAt ? Date.parse(publishedAt) : Number.NaN;
  if (!Number.isFinite(fromMs)) return "";
  const date = new Date(fromMs);
  const givenMonths = words.monthNames.trim().split(/\s+/);
  const months = givenMonths.length >= 12 ? givenMonths : DEFAULTS.monthNames.split(" ");
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  const hour = date.getHours();
  const meridiem = hour >= 12 ? words.pmLabel : words.amLabel;
  return `${twoDigits(date.getDate())} ${months[date.getMonth()]} ${date.getFullYear()}, ${twoDigits(hour % 12 || 12)}:${twoDigits(date.getMinutes())} ${meridiem}`;
}

/** 1.2k, 1.5M: a view count short enough for a pill. */
function shortCount(count: number, words: Words): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}${words.millionsSuffix}`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, "")}${words.thousandsSuffix}`;
  return String(count);
}

/** A recording's title, or nothing for one that isn't words. */
const titleOf = (replay: Replay) => (typeof replay.title === "string" ? replay.title : "");

/** Each recording that can be drawn: one that isn't a recording, or has no id to key its card, is skipped. */
function drawableReplays(replays: TList<Replay> | null | undefined): Replay[] {
  return (Array.isArray(replays) ? replays : []).filter(
    (replay): replay is Replay => !!replay && typeof replay === "object" && typeof replay.id === "string" && replay.id !== "",
  );
}

/**
 * Cell padding that gives both cards the same width: the edges' padding on the outer cells, the gap
 * across the seam, and the same total on every cell. Depends on the column only, so nothing is measured.
 */
function cellPadding(column: number, left: number, right: number, gapBetweenCards: number, top: number, bottom: number) {
  const share = (left + right + (COLUMNS - 1) * gapBetweenCards) / COLUMNS;
  const paddingLeft = left - column * (share - gapBetweenCards);
  return { paddingLeft, paddingRight: share - paddingLeft, paddingTop: top, paddingBottom: bottom };
}

/** What every card looks like, worked out once for the grid: cards draw again only when it changes. */
/** A poster's address, or null for one that isn't words. */
const posterOf = (url: unknown) => (typeof url === "string" && url ? url : null);
/** A recorded show's picture, as `replayPicture` says: its cover, else the recording's. */
const replayPoster = (replay: Replay, picture: unknown) =>
  (picture === "cover" ? posterOf(replay.coverUrl) : null) ?? posterOf(replay.thumbnailUrl);

interface CardLook {
  radius: number;
  titleTypography?: TTypography;
  colors: {
    placeholder: string;
    title: string;
    time: string;
    pill: string;
    pillText: string;
    /** `withAlpha` passes a colour it can't read through as it is, or none. */
    playFill: string | undefined;
    playRing: string | undefined;
    play: string;
  };
}

interface CardProps {
  replay: Replay;
  /** The card's picture (`replayPicture`'s), or null for the plain colour. */
  poster: string | null;
  /** Already worded: "3 days ago" or the date, or empty. */
  time: string;
  /** Already shortened: "1.2k", or empty for no pill. */
  views: string;
  accessibilityLabel: string;
  look: CardLook;
  onPress: (replay: Replay) => void;
}

/** A recording: its poster with a play button and its views, then its title and its time. */
const Card = memo(function Card({ replay, poster, time, views, accessibilityLabel, look, onPress }: CardProps) {
  const { text, fontScaling } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => onPress(replay)}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <View style={[styles.poster, { borderRadius: look.radius, backgroundColor: look.colors.placeholder }]}>
        {poster ? <Image source={{ uri: poster }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
        {/* Ink washed over the photo and ringed in the page colour, so it reads on light and dark frames. */}
        <View style={[styles.playDisc, { backgroundColor: look.colors.playFill, borderColor: look.colors.playRing }]}>
          <Ionicons name="play" size={26} color={look.colors.play} style={styles.playGlyph} />
        </View>
        {views ? (
          <View style={[styles.viewsPill, { backgroundColor: look.colors.pill }]}>
            <Ionicons name="eye-outline" size={13} color={look.colors.pillText} />
            <Text allowFontScaling={fontScaling} style={[{ color: look.colors.pillText }, text("body", { size: 12, weight: "600" })]}>
              {views}
            </Text>
          </View>
        ) : null}
      </View>
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={2}
        style={[styles.title, { color: look.colors.title }, text("body", { size: 14, lineHeight: 18 }, look.titleTypography)]}
      >
        {titleOf(replay)}
      </Text>
      {time ? (
        <Text allowFontScaling={fontScaling} style={[styles.time, { color: look.colors.time }, text("caption", { size: 12 })]}>
          {time}
        </Text>
      ) : null}
    </Pressable>
  );
});

/**
 * The store's recorded shows, two to a row, newest first: a FlashList, the screen's scroller, with its
 * first-load spinner, pull-to-refresh, and the next page as the shopper nears the end. Each card is a
 * poster with its views, the title and how long ago (or the date); a tap opens that recording. Tiles that scroll above
 * the cards are its `children`. When there is nothing to list, the screen hides it (`hidden`) and shows
 * its own empty or error state instead. It takes sdk-apptile-live-selling's `Replay`s as they are and
 * words them itself (2026-10-13, "Way 1").
 */
export default function ReplayGrid01({
  hidden = false,
  replays: givenReplays,
  loading = false,
  loadingMore = false,
  refreshing = false,
  onRefresh,
  onEndReached,
  onPressReplay,
  children,
  justNowLabel,
  oneMinuteAgoLabel,
  minutesAgoLabel,
  oneHourAgoLabel,
  hoursAgoLabel,
  oneDayAgoLabel,
  daysAgoLabel,
  thousandsSuffix,
  millionsSuffix,
  monthNames,
  amLabel,
  pmLabel,
  cardAccessibilityLabel,
  oneViewLabel,
  viewsLabel,
  loadingLabel,
  loadingMoreLabel,
  showViews = true,
  showTime = true,
  timeFormat = "relative",
  replayPicture = "recording",
  spacing,
  gap = 12,
  cardRadius = 10,
  titleColor,
  titleTypography,
  timeColor,
  viewsPillColor,
  viewsTextColor,
  accentColor,
}: ReplayGrid01Props) {
  const { getThemeValue } = useTheme();
  const replays = useMemo(() => drawableReplays(givenReplays), [givenReplays]);

  // "3 minutes ago" is worked out as the cards draw, so while the grid shows times it draws its cards
  // again every minute: a grid left on screen never says a show is older or newer than it is. A date
  // never moves.
  const datesShown = timeFormat === "date";
  const showsTimes = !hidden && showTime !== false && !datesShown && replays.length > 0;
  const [minutesPassed, drawAgain] = useReducer((passed: number) => passed + 1, 0);
  useEffect(() => {
    if (!showsTimes) return;
    const everyMinute = setInterval(drawAgain, MINUTE_MS);
    return () => clearInterval(everyMinute);
  }, [showsTimes]);

  const words = useMemo<Words>(
    () => ({
      justNowLabel: textOr(justNowLabel, DEFAULTS.justNowLabel),
      oneMinuteAgoLabel: textOr(oneMinuteAgoLabel, DEFAULTS.oneMinuteAgoLabel),
      minutesAgoLabel: textOr(minutesAgoLabel, DEFAULTS.minutesAgoLabel),
      oneHourAgoLabel: textOr(oneHourAgoLabel, DEFAULTS.oneHourAgoLabel),
      hoursAgoLabel: textOr(hoursAgoLabel, DEFAULTS.hoursAgoLabel),
      oneDayAgoLabel: textOr(oneDayAgoLabel, DEFAULTS.oneDayAgoLabel),
      daysAgoLabel: textOr(daysAgoLabel, DEFAULTS.daysAgoLabel),
      thousandsSuffix: textOr(thousandsSuffix, DEFAULTS.thousandsSuffix),
      millionsSuffix: textOr(millionsSuffix, DEFAULTS.millionsSuffix),
      monthNames: textOr(monthNames, DEFAULTS.monthNames),
      amLabel: textOr(amLabel, DEFAULTS.amLabel),
      pmLabel: textOr(pmLabel, DEFAULTS.pmLabel),
      cardAccessibilityLabel: textOr(cardAccessibilityLabel, DEFAULTS.cardAccessibilityLabel),
      oneViewLabel: textOr(oneViewLabel, DEFAULTS.oneViewLabel),
      viewsLabel: textOr(viewsLabel, DEFAULTS.viewsLabel),
      loadingLabel: textOr(loadingLabel, DEFAULTS.loadingLabel),
      loadingMoreLabel: textOr(loadingMoreLabel, DEFAULTS.loadingMoreLabel),
    }),
    [justNowLabel, oneMinuteAgoLabel, minutesAgoLabel, oneHourAgoLabel, hoursAgoLabel, oneDayAgoLabel, daysAgoLabel,
      thousandsSuffix, millionsSuffix, monthNames, amLabel, pmLabel, cardAccessibilityLabel, oneViewLabel, viewsLabel,
      loadingLabel, loadingMoreLabel],
  );

  const look = useMemo<CardLook>(() => {
    const page = getThemeValue("colors.background");
    return {
      radius: clamp(cardRadius, 0, 16, 10),
      titleTypography,
      colors: {
        placeholder: "#F1F1F1",
        title: getThemeValue(titleColor, "colors.onBackground"),
        time: getThemeValue(timeColor, "#707070"),
        pill: getThemeValue(viewsPillColor, "rgba(17,17,17,0.45)"),
        pillText: getThemeValue(viewsTextColor, "#FFFFFF"),
        playFill: withAlpha(getThemeValue("colors.onBackground"), 0.35),
        playRing: withAlpha(page, 0.9),
        play: page,
      },
    };
  }, [getThemeValue, cardRadius, titleTypography, titleColor, timeColor, viewsPillColor, viewsTextColor]);

  const gridSpacing = spacingStyle(spacing, SPACING);
  const left = (gridSpacing.paddingLeft ?? 0) + (gridSpacing.marginLeft ?? 0);
  const right = (gridSpacing.paddingRight ?? 0) + (gridSpacing.marginRight ?? 0);
  const top = gridSpacing.paddingTop ?? 0;
  const bottom = gridSpacing.paddingBottom ?? 0;
  // The tiles in `children` scroll in the same list and have their own spacing, so the grid's margins
  // go on the cards: the edges' on every cell, the top's on the first row, the bottom's on the last.
  const marginTop = gridSpacing.marginTop ?? 0;
  const marginBottom = gridSpacing.marginBottom ?? 0;
  const lastRow = Math.floor(Math.max(replays.length - 1, 0) / COLUMNS) * COLUMNS;
  const gapBetweenCards = clamp(gap, 4, 16, 12);

  // Cards get a tap callback with one identity for the grid's life, reading the screen's latest one.
  const latestOnPressReplay = useRef(onPressReplay);
  latestOnPressReplay.current = onPressReplay;
  const pressReplay = useCallback((replay: Replay) => latestOnPressReplay.current?.(replay), []);

  const renderItem = useCallback<ListRenderItem<Replay>>(
    ({ item, index }) => {
      const time = showTime === false ? "" : datesShown ? dateLabel(item.publishedAt, words) : timeAgo(item.publishedAt, Date.now(), words);
      const viewCount = typeof item.viewCount === "number" && Number.isFinite(item.viewCount) && item.viewCount >= 0 ? Math.floor(item.viewCount) : null;
      const shownViews = showViews !== false && viewCount !== null;
      const spokenViews = !shownViews ? "" : viewCount === 1 ? words.oneViewLabel : withCount(words.viewsLabel, viewCount);
      const accessibilityLabel = [words.cardAccessibilityLabel.split("{title}").join(titleOf(item)), time, spokenViews]
        .filter(Boolean)
        .join(", ");
      return (
        <View
          style={cellPadding(
            index % COLUMNS,
            left,
            right,
            gapBetweenCards,
            top + (index < COLUMNS ? marginTop : 0),
            bottom + (index >= lastRow ? marginBottom : 0),
          )}
        >
          <Card
            replay={item}
            poster={replayPoster(item, replayPicture)}
            time={time}
            views={shownViews ? shortCount(viewCount, words) : ""}
            accessibilityLabel={accessibilityLabel}
            look={look}
            onPress={pressReplay}
          />
        </View>
      );
    },
    // `minutesPassed` isn't read inside: it is here so a new minute makes a new `renderItem`, which
    // draws the cards again with their times moved on.
    [showTime, datesShown, showViews, words, look, pressReplay, left, right, gapBetweenCards, top, bottom, marginTop, marginBottom, lastRow, minutesPassed],
  );

  // After every hook, so hiding never changes the hook order.
  if (hidden) return null;

  const accent = getThemeValue(accentColor, "colors.primary");
  return (
    <FlashList
      data={replays}
      numColumns={COLUMNS}
      keyExtractor={(replay) => replay.id}
      renderItem={renderItem}
      // The cards draw again whenever what they are drawn from changes: the look, the words, the minute.
      extraData={renderItem}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={children ? <>{children}</> : null}
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={words.loadingLabel} color={accent} style={styles.firstLoad} />
        ) : null
      }
      ListFooterComponent={
        loadingMore ? (
          <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={words.loadingMoreLabel} color={accent} style={styles.footer} />
        ) : null
      }
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing === true} onRefresh={onRefresh} tintColor={accent} colors={[accent]} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  poster: { width: "100%", aspectRatio: 1 / POSTER_HEIGHT_RATIO, overflow: "hidden", justifyContent: "center", alignItems: "center" },
  playDisc: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, justifyContent: "center", alignItems: "center" },
  // The triangle's glyph box leans left; nudged so it reads centred.
  playGlyph: { marginLeft: 3 },
  viewsPill: {
    position: "absolute",
    left: 8,
    bottom: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  title: { marginTop: 8 },
  time: { marginTop: 4 },
  firstLoad: { paddingVertical: 48 },
  footer: { paddingVertical: 16 },
});
