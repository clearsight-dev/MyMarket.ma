import { Ionicons } from "@expo/vector-icons";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { Image } from "@tiledev/react-native-performant-image";
import type { SentNotification } from "@tiledev/sdk-tile-notification";
import type { TBoolean, TColor, TImage, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  I18nManager,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import { useTheme } from "@/core/providers";

export interface NotificationList01Props {
  llPath?: string;
  /** The screen is showing its empty state instead. Nothing renders. */
  hidden?: boolean;
  /**
   * sdk-tile-notification's `SentNotification`s, newest first (`useNotificationHistory().notifications`).
   * Each row draws its `imageUrl`, `title`, `body` and how long ago it was sent (`sentAt`; a date that
   * can't be read: no time). One with neither a title nor a body, or without an id, isn't drawn.
   */
  notifications?: TList<SentNotification>;
  /** The first load: a spinner in the middle until there are rows. */
  loading?: boolean;
  /** Loading failed: with no rows to show, says so and offers Retry. */
  error?: boolean;
  /** The pull-to-refresh spinner is showing. */
  refreshing?: boolean;
  /** Pull to refresh. Without it, the list can't be pulled. */
  onRefresh?: () => void;
  onRetry?: () => void;
  /**
   * Whether a notification opens somewhere in the app (the screen reads its `link`). Only then is its
   * row a button. Without it, no row opens.
   */
  canOpen?: (notification: SentNotification) => boolean;
  /** A row that can open was tapped: that notification, as it was given. */
  onOpen?: (notification: SentNotification) => void;
  /** The screen's bottom safe-area inset. The list leaves it, and 16 more, under the last row. */
  bottomInset?: number;
  /**
   * The app's own icon, which the screen passes from the app contract (`APP_INFO.icon`, app.json's
   * `expo.icon`): the picture in a notification's place when it has none and the PM gave no
   * `placeholderImage`.
   */
  appIcon?: ImageSourcePropType | null;

  errorLabel?: TText;
  retryLabel?: TText;
  /** For screen readers: the spinner while the first load runs. */
  loadingLabel?: TText;
  /** The time under a notification sent under a minute ago. */
  justNowLabel?: TText;
  /** The time under a notification sent 1 minute ago. The hour and day words work the same way. */
  oneMinuteAgoLabel?: TText;
  /** `{count}` becomes how many minutes. */
  minutesAgoLabel?: TText;
  oneHourAgoLabel?: TText;
  /** `{count}` becomes how many hours. */
  hoursAgoLabel?: TText;
  oneDayAgoLabel?: TText;
  /** `{count}` becomes how many days. */
  daysAgoLabel?: TText;
  /** How long ago each was sent, under its text ("18 hours ago"). Default: on. */
  showTime?: TBoolean;
  /** The day headings (with `groupByDay`). */
  todayLabel?: TText;
  yesterdayLabel?: TText;
  /** Over everything sent before yesterday, and anything whose date can't be read. */
  pastLabel?: TText;

  showImages?: TBoolean;
  /**
   * The rows under day headings: Today, Yesterday and Past, by the day each was sent on the phone's
   * calendar. Default: off, one list.
   */
  groupByDay?: TBoolean;
  /**
   * A notification without an image shows a picture in the image's place, so every title starts on the
   * same line: `placeholderImage`, else the app's own icon (`appIcon`). Default: on (2026-10-22, ENG-949).
   */
  showImagePlaceholder?: TBoolean;
  /**
   * The picture in place of a missing image: an https:// address, or a picture inside the app's code (a
   * `data:image/…` address). Empty (the default), or any other address: the app's own icon.
   */
  placeholderImage?: TImage;
  /** An arrow at the end of a notification that opens somewhere (`canOpen`). Default: on. */
  showOpenArrow?: TBoolean;
  /** Default: grey, #707070. */
  openArrowColor?: TColor;
  /** The thin line between rows. */
  showSeparators?: TBoolean;
  /** Lines of a notification's text before it's cut short, 1–6. */
  bodyLines?: TNumber;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Default: grey, #707070. */
  bodyColor?: TColor;
  bodyTypography?: TTypography;
  /** Default: grey, #707070. */
  timeColor?: TColor;
  /** The image's width and height, 40–96. */
  imageSize?: TNumber;
  /** The image's corner radius, 0–48. */
  imageRadius?: TNumber;
  /** Default: a lighter grey, #ECECEC. */
  separatorColor?: TColor;
  /** The loading and pull-to-refresh spinners, and the Retry button. Default: the theme's primary. */
  accentColor?: TColor;
  /** The Retry button's words, on its fill. Default: the theme's onPrimary. */
  retryTextColor?: TColor;
  /** Padding and margin of each row. Default: 12 above and below, 16 at the sides; the separator runs between the side paddings. */
  spacing?: TSpacing;
  /** Default: the theme's onBackground. */
  dayHeadingColor?: TColor;
  /** Over the default: heading, size 15, bold. */
  dayHeadingTypography?: TTypography;
  /** Padding and margin of each day heading. Default: 18 above, 4 below, 16 at the sides. */
  dayHeadingSpacing?: TSpacing;
}

const DEFAULTS = {
  errorLabel: "Couldn't load your notifications",
  retryLabel: "Retry",
  loadingLabel: "Loading notifications",
  justNowLabel: "just now",
  oneMinuteAgoLabel: "1 minute ago",
  minutesAgoLabel: "{count} minutes ago",
  oneHourAgoLabel: "1 hour ago",
  hoursAgoLabel: "{count} hours ago",
  oneDayAgoLabel: "1 day ago",
  daysAgoLabel: "{count} days ago",
  todayLabel: "Today",
  yesterdayLabel: "Yesterday",
  pastLabel: "Past",
};

const MINUTE_MS = 60_000;
/** Space under the last row, above the screen's bottom inset (production's). */
const SPACE_UNDER_LIST = 16;
/** No phone's safe area is taller: a bigger inset is a mistake, and leaves this much. */
const MAX_BOTTOM_INSET = 200;
const SPACING: TSpacing = { paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 16 };
const DAY_HEADING_SPACING: TSpacing = { paddingTop: 18, paddingRight: 16, paddingBottom: 4, paddingLeft: 16 };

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
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

/** A template with `{count}` filled in. */
const withCount = (template: string, count: number) => template.split("{count}").join(String(count));

type TimeAgoLabels = Pick<
  typeof DEFAULTS,
  "justNowLabel" | "oneMinuteAgoLabel" | "minutesAgoLabel" | "oneHourAgoLabel" | "hoursAgoLabel" | "oneDayAgoLabel" | "daysAgoLabel"
>;

/** "18 hours ago": how long before `nowMs` a notification was sent. Empty for a date that can't be read. */
function timeAgo(sentAt: unknown, nowMs: number, labels: TimeAgoLabels): string {
  const sentMs = typeof sentAt === "string" ? Date.parse(sentAt) : Number.NaN;
  if (!Number.isFinite(sentMs)) return "";
  const minutes = Math.floor((nowMs - sentMs) / MINUTE_MS);
  if (minutes < 1) return labels.justNowLabel;
  if (minutes < 60) return minutes === 1 ? labels.oneMinuteAgoLabel : withCount(labels.minutesAgoLabel, minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? labels.oneHourAgoLabel : withCount(labels.hoursAgoLabel, hours);
  const days = Math.floor(hours / 24);
  return days === 1 ? labels.oneDayAgoLabel : withCount(labels.daysAgoLabel, days);
}

type Day = "today" | "yesterday" | "past";
/** The day headings, in the order they're drawn. */
const DAYS: Day[] = ["today", "yesterday", "past"];

/**
 * The day heading a notification goes under, by the phone's calendar rather than 24-hour windows: at
 * 00:30, one sent at 23:00 is Yesterday's. A date that can't be read goes under Past; one ahead of now
 * (the phone's clock behind the store's) under Today.
 */
function dayOf(sentAt: unknown, now: Date): Day {
  const sentMs = typeof sentAt === "string" ? Date.parse(sentAt) : Number.NaN;
  if (!Number.isFinite(sentMs)) return "past";
  // Counted in calendar days, not 24 hours back: a day is 23 or 25 hours when the clocks change.
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
  if (sentMs >= startOfToday) return "today";
  return sentMs >= startOfYesterday ? "yesterday" : "past";
}

/** What the list draws: a day heading, or a notification's row. */
type ListItem = { kind: "day"; day: Day } | { kind: "row"; notification: SentNotification };

/** The rows in the order given, or each under its day's heading; a day with nothing sent has no heading. */
function listItems(rows: SentNotification[], groupByDay: boolean, now: Date): ListItem[] {
  if (!groupByDay) return rows.map((notification) => ({ kind: "row", notification }));
  return DAYS.flatMap((day): ListItem[] => {
    const sentThatDay = rows.filter((notification) => dayOf(notification.sentAt, now) === day);
    if (sentThatDay.length === 0) return [];
    return [{ kind: "day", day }, ...sentThatDay.map((notification): ListItem => ({ kind: "row", notification }))];
  });
}

/** Only an https:// address or a picture in the code can be drawn; anything else is no picture. */
function drawableAddress(image: unknown): string | null {
  if (typeof image !== "string") return null;
  const address = image.trim();
  return /^https:\/\//i.test(address) || /^data:image\//i.test(address) ? address : null;
}

/** Words the SDK sent, or nothing for a value that isn't words. */
const wordsOrNothing = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * Each notification that can be drawn: one that isn't a notification, has no id to key its row, or has
 * neither a title nor a body to read, isn't drawn.
 */
function drawableNotifications(notifications: TList<SentNotification> | null | undefined): SentNotification[] {
  return (Array.isArray(notifications) ? notifications : []).filter(
    (notification): notification is SentNotification =>
      !!notification &&
      typeof notification === "object" &&
      typeof notification.id === "string" &&
      notification.id !== "" &&
      (!!wordsOrNothing(notification.title) || !!wordsOrNothing(notification.body)),
  );
}

interface RowLook {
  showImages: boolean;
  /** The picture drawn in place of a missing image; null: none. */
  placeholder: ImageSourcePropType | null;
  showArrow: boolean;
  bodyLines: number;
  imageSize: number;
  imageRadius: number;
  /** The row's side padding and its margins: on the row itself, so a tap reaches its edges. */
  outerSpacing: TSpacing;
  /** The row's top and bottom padding: inside the separator. */
  innerSpacing: TSpacing;
  titleTypography?: TTypography;
  bodyTypography?: TTypography;
  colors: Record<"title" | "body" | "time" | "arrow" | "separator" | "imageBackground", string>;
}

interface RowProps {
  item: SentNotification;
  /** Already worked out: "18 hours ago". */
  time: string;
  /** The notification opens somewhere (`canOpen` said so): the row is a button. */
  opens: boolean;
  showSeparator: boolean;
  look: RowLook;
  onPress: (notification: SentNotification) => void;
}

/**
 * Production's notification row: the image, then the title, the text and how long ago. A screen
 * reader reads the row as one element. Only a notification that can open is a button.
 */
const Row = memo(function Row({ item, time, opens, showSeparator, look, onPress }: RowProps) {
  const { text, fontScaling } = useTheme();
  const title = wordsOrNothing(item.title);
  const body = wordsOrNothing(item.body);
  const imageUrl = wordsOrNothing(item.imageUrl);
  const spoken = [title, body, time].filter(Boolean).join(", ");
  const content = (
    <View
      style={[
        styles.row,
        look.innerSpacing,
        { borderBottomWidth: showSeparator ? StyleSheet.hairlineWidth : 0, borderBottomColor: look.colors.separator },
      ]}
    >
      {look.showImages && imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={{ width: look.imageSize, height: look.imageSize, borderRadius: look.imageRadius, backgroundColor: look.colors.imageBackground }}
          resizeMode="cover"
          transition={0}
        />
      ) : look.showImages && look.placeholder ? (
        // The placeholder fills the image's box, with its corners, as an image does.
        <Image
          testID="notification-placeholder"
          source={look.placeholder}
          style={{ width: look.imageSize, height: look.imageSize, borderRadius: look.imageRadius, backgroundColor: look.colors.imageBackground }}
          resizeMode="cover"
          transition={0}
        />
      ) : null}
      <View style={styles.words}>
        {title ? (
          <Text allowFontScaling={fontScaling} style={[{ color: look.colors.title }, text("body", { size: 14, weight: "600" }, look.titleTypography)]}>{title}</Text>
        ) : null}
        {body ? (
          <Text allowFontScaling={fontScaling} numberOfLines={look.bodyLines} style={[{ color: look.colors.body }, text("body", { size: 12.25 }, look.bodyTypography)]}>
            {body}
          </Text>
        ) : null}
        {time ? <Text allowFontScaling={fontScaling} style={[{ color: look.colors.time }, text("body", { size: 10.5 })]}>{time}</Text> : null}
      </View>
      {opens && look.showArrow ? (
        <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={18} color={look.colors.arrow} style={styles.arrow} />
      ) : null}
    </View>
  );

  if (!opens) {
    return (
      <View accessible accessibilityLabel={spoken} style={look.outerSpacing}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={() => onPress(item)}
      style={({ pressed }) => [look.outerSpacing, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
});

/**
 * The notifications the store has sent, newest first as the screen passes them, in one list or under
 * day headings (Today, Yesterday, Past): a FlashList, the screen's scroller, with its first-load
 * spinner, its error with Retry, and pull-to-refresh. When
 * there's nothing to show, the screen hides it (`hidden`) and shows its empty state instead. It takes
 * sdk-tile-notification's `SentNotification`s as they are; the screen says which ones open (`canOpen`)
 * and opens them (2026-10-13, "Way 1").
 */
export default function NotificationList01({
  hidden = false,
  notifications,
  loading = false,
  error = false,
  refreshing = false,
  onRefresh,
  onRetry,
  canOpen,
  onOpen,
  bottomInset = 0,
  appIcon,
  errorLabel,
  retryLabel,
  loadingLabel,
  justNowLabel,
  oneMinuteAgoLabel,
  minutesAgoLabel,
  oneHourAgoLabel,
  hoursAgoLabel,
  oneDayAgoLabel,
  daysAgoLabel,
  showTime = true,
  todayLabel,
  yesterdayLabel,
  pastLabel,
  showImages = true,
  groupByDay = false,
  showImagePlaceholder = true,
  placeholderImage,
  showOpenArrow = true,
  openArrowColor,
  showSeparators = true,
  bodyLines = 3,
  titleColor,
  titleTypography,
  bodyColor,
  bodyTypography,
  timeColor,
  imageSize = 56,
  imageRadius = 8,
  separatorColor,
  accentColor,
  retryTextColor,
  spacing,
  dayHeadingColor,
  dayHeadingTypography,
  dayHeadingSpacing,
}: NotificationList01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // A notification with neither a title nor a text has nothing to read, so it isn't drawn.
  const shownItems = useMemo(() => drawableNotifications(notifications), [notifications]);
  const errorWords = textOr(errorLabel, DEFAULTS.errorLabel);
  const errorShown = !hidden && error && !loading && shownItems.length === 0;

  // "5 minutes ago" is worked out as the list draws, so while it shows rows it draws again every
  // minute: a list left on screen never says a notification came sooner than it did.
  const showsRows = !hidden && shownItems.length > 0;
  const [, drawAgain] = useReducer((minutesPassed: number) => minutesPassed + 1, 0);
  useEffect(() => {
    if (!showsRows) return;
    const everyMinute = setInterval(drawAgain, MINUTE_MS);
    return () => clearInterval(everyMinute);
  }, [showsRows]);

  // Android reads the error out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (errorShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorWords);
  }, [errorShown, errorWords]);

  // What every row looks like, worked out once: rows draw again only when it changes.
  const look = useMemo<RowLook>(() => {
    const { paddingTop, paddingBottom, ...outerSpacing } = spacingStyle(spacing, SPACING);
    // The PM's picture, else the app's icon. Only an explicit off hides it: it's on by default.
    const pmPicture = drawableAddress(placeholderImage);
    const placeholderPicture = pmPicture ? { uri: pmPicture } : appIcon ?? null;
    return {
      showImages,
      placeholder: showImagePlaceholder === false ? null : placeholderPicture,
      // Only an explicit off hides it: it's on by default.
      showArrow: showOpenArrow !== false,
      bodyLines: Math.round(clamp(bodyLines, 1, 6, 3)),
      imageSize: Math.round(clamp(imageSize, 40, 96, 56)),
      imageRadius: clamp(imageRadius, 0, 48, 8),
      outerSpacing,
      innerSpacing: { paddingTop, paddingBottom },
      titleTypography,
      bodyTypography,
      colors: {
        title: getThemeValue(titleColor, "colors.onBackground"),
        body: getThemeValue(bodyColor, "#707070"),
        time: getThemeValue(timeColor, "#707070"),
        arrow: getThemeValue(openArrowColor, "#707070"),
        separator: getThemeValue(separatorColor, "#ECECEC"),
        imageBackground: "#F1F1F1",
      },
    };
  }, [showImages, showImagePlaceholder, placeholderImage, appIcon, bodyLines, imageSize, imageRadius, spacing, titleTypography,
    bodyTypography, getThemeValue, titleColor, bodyColor, timeColor, separatorColor, showOpenArrow, openArrowColor]);

  // Rows get a tap callback with one identity for the list's life, reading the screen's latest one.
  const latestOnOpen = useRef(onOpen);
  latestOnOpen.current = onOpen;
  const open = useCallback((notification: SentNotification) => latestOnOpen.current?.(notification), []);

  // After every hook, so hiding never changes the hook order.
  if (hidden) return null;

  const accent = getThemeValue(accentColor, "colors.primary");
  if (loading && shownItems.length === 0) {
    return (
      <View style={styles.centred}>
        <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)} color={accent} />
      </View>
    );
  }

  const nowMs = Date.now();
  const timeLabels: TimeAgoLabels = {
    justNowLabel: textOr(justNowLabel, DEFAULTS.justNowLabel),
    oneMinuteAgoLabel: textOr(oneMinuteAgoLabel, DEFAULTS.oneMinuteAgoLabel),
    minutesAgoLabel: textOr(minutesAgoLabel, DEFAULTS.minutesAgoLabel),
    oneHourAgoLabel: textOr(oneHourAgoLabel, DEFAULTS.oneHourAgoLabel),
    hoursAgoLabel: textOr(hoursAgoLabel, DEFAULTS.hoursAgoLabel),
    oneDayAgoLabel: textOr(oneDayAgoLabel, DEFAULTS.oneDayAgoLabel),
    daysAgoLabel: textOr(daysAgoLabel, DEFAULTS.daysAgoLabel),
  };
  const items = listItems(shownItems, groupByDay === true, new Date(nowMs));
  const dayWords: Record<Day, string> = {
    today: textOr(todayLabel, DEFAULTS.todayLabel),
    yesterday: textOr(yesterdayLabel, DEFAULTS.yesterdayLabel),
    past: textOr(pastLabel, DEFAULTS.pastLabel),
  };
  const dayHeadingStyle = [
    spacingStyle(dayHeadingSpacing, DAY_HEADING_SPACING),
    { color: getThemeValue(dayHeadingColor, "colors.onBackground") },
    text("heading", { size: 15, weight: "700" }, dayHeadingTypography),
  ];
  const renderItem: ListRenderItem<ListItem> = ({ item, index }) => {
    if (item.kind === "day") {
      return (
        <Text allowFontScaling={fontScaling} accessibilityRole="header" style={dayHeadingStyle}>
          {dayWords[item.day]}
        </Text>
      );
    }
    const { notification } = item;
    return (
      <Row
        item={notification}
        // Only an explicit off hides the time: it's on by default.
        time={showTime === false ? "" : timeAgo(notification.sentAt, nowMs, timeLabels)}
        // Only a notification the screen says opens is a button; without `canOpen`, none is.
        opens={typeof canOpen === "function" && canOpen(notification) === true}
        // Separators go between rows: none under the last row, or above a day's heading.
        showSeparator={showSeparators && items[index + 1]?.kind === "row"}
        look={look}
        onPress={open}
      />
    );
  };
  const retryWords = textOr(retryLabel, DEFAULTS.retryLabel);

  return (
    <FlashList
      data={items}
      keyExtractor={(item) => (item.kind === "day" ? `day-heading-${item.day}` : item.notification.id)}
      getItemType={(item) => item.kind}
      renderItem={renderItem}
      // A new minute (or new words) draws the rows again.
      extraData={nowMs}
      contentContainerStyle={{ paddingBottom: clamp(bottomInset, 0, MAX_BOTTOM_INSET, 0) + SPACE_UNDER_LIST }}
      ListEmptyComponent={
        errorShown ? (
          <View style={styles.state}>
            {/* An alert to screen readers; Android also announces it as it appears (the live region). */}
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[styles.centreText, { color: "#707070" }, text("body", { size: 14 })]}
            >
              {errorWords}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={retryWords}
              onPress={onRetry}
              style={({ pressed }) => [styles.retry, { backgroundColor: accent }, pressed && styles.pressed]}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(retryTextColor, "colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>{retryWords}</Text>
            </Pressable>
          </View>
        ) : null
      }
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing === true} onRefresh={onRefresh} tintColor={accent} colors={[accent]} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12 },
  words: { flex: 1, gap: 2 },
  arrow: { alignSelf: "center" },
  pressed: { opacity: 0.6 },
  centred: { flex: 1, alignItems: "center", justifyContent: "center" },
  state: { padding: 32, alignItems: "center" },
  centreText: { textAlign: "center" },
  retry: { marginTop: 12, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
});
