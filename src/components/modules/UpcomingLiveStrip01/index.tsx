import { Ionicons } from "@expo/vector-icons";
import { timeLeftAsClock, timeLeftInWords, upcomingPhaseOf, type LiveStream, type UpcomingPhase } from "@tiledev/sdk-apptile-live-selling";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, FlatList, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTheme } from "@/core/providers";
import { NotifySheet, type NotifySheetKind, type ShowSummary } from "./NotifySheet";

type IconName = keyof typeof Ionicons.glyphMap;

/** The phone's answer about notifications: null where it isn't known or push isn't there (the web). */
export type PushPermission = "granted" | "undetermined" | "denied" | null;

export interface UpcomingLiveStrip01Props {
  llPath?: string;
  /** The shows the store has scheduled, the soonest first (sdk-apptile-live-selling's upcoming shows). */
  shows?: LiveStream[] | null;
  /** Notifications are on for this phone: Remind me opens "You're on the list" in place of the question. */
  notificationsOn?: boolean;
  pushPermission?: PushPermission;
  /**
   * Reads the phone's notifications afresh, on each tap of Remind me: the sheet follows its answer rather
   * than `notificationsOn`, which on iOS can lag behind until push has started. Without it, or when it
   * fails, `notificationsOn` decides.
   */
  checkNotificationsOn?: () => Promise<boolean>;
  /** Who goes live when a show names no host: the store. Then `hostFallback`. */
  storeName?: string | null;
  /** Bottom safe-area inset, under the sheet's last button. */
  bottomInset?: number;
  /** A strip was tapped: open the show's upcoming page. */
  onPressShow?: (show: LiveStream) => void;
  /** Ask the phone for notifications: `on` allowed, `denied` refused, `failed` it didn't take. */
  onTurnOnPush?: () => Promise<"on" | "denied" | "failed">;
  /** The phone has refused notifications for good: open this app's page in its Settings. */
  onOpenSettings?: () => void;
  /** Open a calendar entry for the show (a Google Calendar link). */
  onAddToCalendar?: (show: LiveStream) => void;
  /** A Remind me ended with notifications on (the sheet reached "You're on the list"): the screen counts it. */
  onReminded?: (show: LiveStream) => Promise<number | null> | void;
  /**
   * The shows this phone is subscribed to (its Remind me counted): their button fills, with a tick and
   * `remindedLabel`. A tap opens "You're on the list" with a small red Remove reminder under Done (`onUnremind`).
   */
  remindedIds?: string[] | null;
  /** Remove reminder tapped, in the sheet a set reminder opens: the screen takes the Remind me back (the count comes down). */
  onUnremind?: (show: LiveStream) => Promise<number | null> | void;
  /** The screen isn't on show (another tab or page is): the countdowns stop until it is. */
  paused?: boolean;

  hide?: TBoolean;
  /** The heading above the strips, the whole tile's title (as LiveSalesRail01's). Default: "Upcoming Live". */
  title?: TText;
  /** Whether the heading shows. Default: shown. */
  showTitle?: TBoolean;
  /** Above each show's title. Default: "UPCOMING LIVE". */
  label?: TText;
  /** Above a show's title once it is 15 minutes away or late, beside a pulsing dot. */
  startingSoonLabel?: TText;
  /** The line under the title once the show's time has passed and it hasn't gone live. */
  anyMinuteLabel?: TText;
  /** The line under the title with the date on the left: `{time}` becomes the time left ("16h 43m"). */
  timeLeftLabel?: TText;
  /** The title of a show that has none. */
  titleFallback?: TText;
  /** The button. It always opens the sheet: turn on notifications, or add the show to the calendar. */
  remindLabel?: TText;
  /** The button once this phone is subscribed to the show; a tap unsubscribes. */
  remindedLabel?: TText;
  /** The small red link in the sheet a set reminder opens, under Done: takes the reminder back. */
  removeReminderLabel?: TText;
  /** Remove reminder's words. Default: red, #D92D20. */
  removeColor?: TColor;
  /** The toast the screen shows once the shopper unsubscribes. Default "Reminder removed". */
  unsubscribedMessage?: TText;
  /** The date's header on the show's own day, in place of the day's name. */
  todayLabel?: TText;
  /** The date's header the day before the show. */
  tomorrowLabel?: TText;
  /** The date's header, or the countdown on the picture, once the show is 15 minutes away or late. */
  soonLabel?: TText;
  /** The seven days' short names, Sunday first, with spaces between. */
  dayNames?: TText;
  /** After a time before noon. */
  amLabel?: TText;
  /** After a time from noon. */
  pmLabel?: TText;
  /** For screen readers: the Remind me button. The show's title follows it. */
  remindAccessibilityLabel?: TText;
  /** For screen readers: the button once subscribed. The show's title follows it. */
  remindedAccessibilityLabel?: TText;
  /** For screen readers: how long until the show, read once a minute. `{time}` becomes the time left. */
  startsInAccessibilityLabel?: TText;
  /** An Ionicons name: the Remind me button's icon. Default `notifications-outline`. */
  remindIcon?: TText;
  /** An Ionicons name: the button's icon once subscribed. Default `checkmark-circle`. */
  remindedIcon?: TText;
  /** How many shows the row holds, 1–10 (default 5). */
  maxShows?: TNumber;

  /**
   * The design, picked from pictures (rule 16): the date block and the button together. Picking one writes
   * `dateStyle` and `buttonStyle`, which decide what is drawn.
   */
  layout?: TEnum<"calendarButton" | "calendarBell" | "pictureBell" | "pictureButton">;
  /** The left block: a tear-off calendar page with the day and time, or the show's picture with a countdown. */
  dateStyle?: TEnum<"tearoff" | "band">;
  /** The reminder: a pill with words, or a round bell. */
  buttonStyle?: TEnum<"button" | "bell">;
  /** Each strip's corners, 0–24 (default 14). */
  cornerRadius?: TNumber;
  /**
   * Padding and margin of the row of strips. The left and right padding are the space before the first
   * strip and after the last, and scroll with them. Default: 16 at the sides, as the live sales rail above.
   */
  rowSpacing?: TSpacing;
  /** Each strip's fill. Default: the theme's background. */
  stripColor?: TColor;
  /** The strip's outline and the tear-off page's. Default #E6E3DE. */
  borderColor?: TColor;
  /** The show's title and the tear-off page's time. Default: the theme's onBackground. */
  titleColor?: TColor;
  /** The line under the title and the tear-off page's AM or PM. Default #707070. */
  metaColor?: TColor;
  /**
   * The accent: the tear-off page's header, the button's ring, icon and words, and the sheet's
   * buttons. Default: the theme's primary.
   */
  accentColor?: TColor;
  /** The words on the accent: the tear-off page's header and the sheet's filled buttons. Default: the theme's onPrimary. */
  accentTextColor?: TColor;
  /** Starting soon: the dot, its words and the tear-off page's header. Default #E23B2B. */
  liveColor?: TColor;
  /** The words on the live colour: the tear-off page's header once the show is soon. Default #FFFFFF. */
  liveTextColor?: TColor;
  /** The countdown's bar over the show's picture. Default rgba(20,20,20,0.8). */
  bandColor?: TColor;
  /** The countdown's words. Default #FFFFFF. */
  bandTextColor?: TColor;
  /** The heading. Default: the theme's onBackground. */
  headingColor?: TColor;
  headingTypography?: TTypography;
  /** Padding and margin of the heading. Default: LiveSalesRail01's, so the two headings line up. */
  headingSpacing?: TSpacing;

  // The sheet Remind me opens: the same words and look as UpcomingLiveNotifyBar01's.
  /** Who goes live when the show names no host and the screen no store: fills `{host}`. */
  hostFallback?: TText;
  listedTitle?: TText;
  /** `{host}` is the host's name. Emptied, the sheet has no message. */
  listedBody?: TText;
  addToCalendarLabel?: TText;
  doneLabel?: TText;
  /** `{host}` is the host's name. */
  askTitle?: TText;
  /** `{host}` is the host's name. Emptied, the sheet has no message. */
  askBody?: TText;
  turnOnLabel?: TText;
  /** Turn on's words once the phone has refused notifications. */
  openSettingsLabel?: TText;
  /** What a screen reader says while the phone's question is open. */
  turningOnLabel?: TText;
  calendarInsteadLabel?: TText;
  notNowLabel?: TText;
  /** Default: the theme's background. */
  sheetBackgroundColor?: TColor;
  /** Titles and the show's name. Default: the theme's onBackground. */
  sheetTextColor?: TColor;
  /** Messages, the show's time and Not now. Default: grey, #707070. */
  sheetBodyColor?: TColor;
  /** The circle behind the sheet's check and bell. Default: soft grey, #F1F1F1. */
  tintColor?: TColor;
  /** The check and the bell on it. Default: the accent. */
  tintIconColor?: TColor;
  /** The wash behind the sheet. Default: black at 20%, rgba(0,0,0,0.2). */
  backdropColor?: TColor;
  /** Corner radius of the sheet's top, 0–32. Default 20. */
  sheetRadius?: TNumber;
}

const DEFAULTS = {
  title: "Upcoming Live",
  label: "UPCOMING LIVE",
  startingSoonLabel: "STARTING SOON",
  anyMinuteLabel: "Starting any minute",
  timeLeftLabel: "in {time}",
  titleFallback: "Live show",
  remindLabel: "Remind me",
  remindedLabel: "Reminder set",
  removeReminderLabel: "Remove reminder",
  todayLabel: "TODAY",
  tomorrowLabel: "TMRW",
  soonLabel: "SOON",
  dayNames: "Sun Mon Tue Wed Thu Fri Sat",
  amLabel: "AM",
  pmLabel: "PM",
  remindAccessibilityLabel: "Remind me",
  remindedAccessibilityLabel: "Reminder set, tap for options",
  startsInAccessibilityLabel: "Starts in {time}",
  remindIcon: "notifications-outline" as IconName,
  remindedIcon: "checkmark-circle" as IconName,
  hostFallback: "the host",
  listedTitle: "You're on the list",
  listedBody: "We'll let you know the moment {host} goes live.",
  addToCalendarLabel: "Add to calendar",
  doneLabel: "Done",
  askTitle: "Want a ping when {host} goes live?",
  askBody: "Turn on notifications and we'll ping you when the show starts.",
  turnOnLabel: "Turn on notifications",
  openSettingsLabel: "Open settings",
  turningOnLabel: "Turning on notifications",
  calendarInsteadLabel: "Add to calendar instead",
  notNowLabel: "Not now",
};

/** Words a PM may empty on purpose (a message): unset is the default, blank is none. */
const optionalWords = (value: unknown, fallback: string) => (value === undefined || value === null ? fallback : typeof value === "string" ? value : fallback);

const fillHost = (words: string, host: string) => words.split("{host}").join(host);

/**
 * A time zone label with its offset where the phone gave a bare "GMT" or "UTC": iOS writes India's
 * zone as "GMT" (Android "GMT+5:30"), which reads as UTC and puts the show hours off (ENG-1121).
 */
function withZoneOffset(text: string, date: Date) {
  const offset = -date.getTimezoneOffset();
  if (offset === 0) return text;
  const hours = Math.floor(Math.abs(offset) / 60);
  const minutes = Math.abs(offset) % 60;
  const sign = offset < 0 ? "-" : "+";
  return text.replace(/(^|\s)(GMT|UTC)$/, (_, space: string, zone: string) => `${space}${zone}${sign}${hours}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}`);
}

/** The sheet's summary of a show: its title, and its time in the phone's own words and zone. */
function summaryOf(show: LiveStream | null, titleFallback: string): ShowSummary {
  const title = show && typeof show.title === "string" && show.title.trim() ? show.title.trim() : show ? titleFallback : "";
  const scheduledAt = scheduledTimeOf(show?.scheduledAtMs);
  if (scheduledAt === null) return { title, weekday: "", day: "", when: "" };
  const start = new Date(scheduledAt);
  try {
    return {
      title,
      weekday: start.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase(),
      day: String(start.getDate()),
      when: withZoneOffset(
        start.toLocaleString(undefined, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }),
        start,
      ),
    };
  } catch {
    return { title, weekday: "", day: String(start.getDate()), when: start.toString() };
  }
}

/** The most shows the row holds: few enough for a FlatList (§6.4's list rule). */
const MOST_SHOWS = 10;
const STRIP_HEIGHT = 88;
/**
 * A strip's width in a row of two or more (one show takes the whole width): the screen's, less the row's
 * start and `NEXT_STRIP_PEEK` of the next strip, so the row reads as one to scroll; never under 300 or over
 * 380. At 300 on a wide phone the Remind me button left the title a few letters.
 */
const SMALLEST_STRIP_IN_ROW = 300;
const WIDEST_STRIP_IN_ROW = 380;
const NEXT_STRIP_PEEK = 48;
const GAP_BETWEEN_STRIPS = 10;
const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const DAY_MS = 24 * 60 * MINUTE_MS;
/** As LiveSalesRail01's row, so the strips line up under its cards. */
const ROW_SPACING: TSpacing = { paddingRight: 16, paddingLeft: 16 };
/** LiveSalesRail01's heading spacing, so "Upcoming Live" lines up with "Past Streams" above it. */
const HEADING_SPACING: TSpacing = { paddingTop: 10.5, paddingRight: 16, paddingBottom: 10.5, paddingLeft: 14 };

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

/** The PM's words, or the default when they're empty or not words at all (a bad publish). */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** An Ionicons name the app can draw (its own name, not one every object has, like "constructor"), else the default. */
const iconOr = (name: unknown, fallback: IconName): IconName =>
  typeof name === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, name) ? (name as IconName) : fallback;

/** A time the strip can count down to, or null for one that isn't (none, 0, words, NaN). */
const scheduledTimeOf = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

/** Each show that can be drawn, once: one that isn't a show, or has no id to key it, is skipped. */
function drawableShows(shows: unknown): LiveStream[] {
  if (!Array.isArray(shows)) return [];
  const seen = new Set<string>();
  return shows.filter((show): show is LiveStream => {
    if (!show || typeof show !== "object" || typeof show.streamingId !== "string" || !show.streamingId || seen.has(show.streamingId)) return false;
    seen.add(show.streamingId);
    return true;
  });
}

/** The seven short day names the PM gave, Sunday first; the default's when there aren't seven. */
function dayNamesOf(words: unknown): string[] {
  const names = textOr(words, DEFAULTS.dayNames).trim().split(/\s+/);
  return names.length === 7 ? names : DEFAULTS.dayNames.split(" ");
}

/** Midnight at the start of the phone's own day that `ms` falls in. */
function startOfDay(ms: number): number {
  const date = new Date(ms);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** The phone's clock, moved on every second while the strips are drawn and the app is open, else still. */
function useSecondsClock(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  const [appActive, setAppActive] = useState(AppState.currentState !== "background");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setAppActive(state !== "background"));
    return () => subscription.remove();
  }, []);
  const ticking = running && appActive;
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), SECOND_MS);
    return () => clearInterval(timer);
  }, [ticking]);
  return now;
}

/**
 * Whether the phone asks for less motion (iOS Reduce Motion, Android's Remove animations); null until the
 * phone has said, so nothing moves before it has.
 */
function useReduceMotion(): boolean | null {
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(!!enabled);
      })
      .catch(() => {
        if (mounted) setReduceMotion(false);
      });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => setReduceMotion(!!enabled));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduceMotion;
}

/** The 7pt dot beside "STARTING SOON": it fades in and out, and stays still when the phone asks for less motion. */
function PulsingDot({ color, reduceMotion }: { color: string; reduceMotion: boolean | null }) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion !== false) {
      opacity.setValue(1);
      return;
    }
    const useNativeDriver = Platform.OS !== "web";
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.25, duration: 600, useNativeDriver }),
        Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [reduceMotion, opacity]);
  return <Animated.View testID="starting-soon-dot" style={[styles.dot, { backgroundColor: color, opacity }]} />;
}

/** What every strip shares: its colours, words and styles, worked out once by the tile. */
interface StripLook {
  dateStyle: "tearoff" | "band";
  buttonStyle: "button" | "bell";
  radius: number;
  strip: string;
  border: string;
  title: string;
  meta: string;
  accent: string;
  accentText: string;
  live: string;
  liveText: string;
  band: string;
  bandText: string;
  remindIcon: IconName;
  remindedIcon: IconName;
  dayNames: string[];
  words: {
    label: string;
    startingSoonLabel: string;
    anyMinuteLabel: string;
    timeLeftLabel: string;
    titleFallback: string;
    remindLabel: string;
    remindedLabel: string;
    todayLabel: string;
    tomorrowLabel: string;
    soonLabel: string;
    amLabel: string;
    pmLabel: string;
    remindAccessibilityLabel: string;
    remindedAccessibilityLabel: string;
    startsInAccessibilityLabel: string;
  };
}

interface ShowStripProps {
  show: LiveStream;
  look: StripLook;
  now: number;
  /** One show: the strip takes the row's whole width. Several: each is `widthInRow` wide. */
  fullWidth: boolean;
  widthInRow: number;
  reduceMotion: boolean | null;
  onPress?: (show: LiveStream) => void;
  onRemindMe: (show: LiveStream) => void;
  /** This phone is subscribed to the show: the button fills, with a tick, and a tap opens the sheet to remove it. */
  reminded: boolean;
  onPressReminded: (show: LiveStream) => void;
}

/**
 * One show: on the left its date (a tear-off page) or its picture with a countdown; then its title and
 * when ("STARTING SOON" above them once it's near); then Remind me, which opens the sheet. The strip opens the show; the button sits
 * beside it, never inside it.
 */
function ShowStrip({ show, look, now, fullWidth, widthInRow, reduceMotion, onPress, onRemindMe, reminded, onPressReminded }: ShowStripProps) {
  const { text, fontScaling } = useTheme();
  const { words } = look;
  const scheduledAt = scheduledTimeOf(show.scheduledAtMs);
  const phase: UpcomingPhase | null = scheduledAt === null ? null : upcomingPhaseOf(scheduledAt, now);
  const soon = phase === "startingSoon" || phase === "late";
  const msLeft = scheduledAt === null ? 0 : scheduledAt - now;
  const title = typeof show.title === "string" && show.title.trim() ? show.title : words.titleFallback;

  // When, in the phone's own time zone: "Tue", "7:00", "PM"; "TODAY" or "TMRW" on the header when it is.
  const when = scheduledAt === null ? null : new Date(scheduledAt);
  const dayName = when ? look.dayNames[when.getDay()] : "";
  const clockTime = when ? `${when.getHours() % 12 || 12}:${String(when.getMinutes()).padStart(2, "0")}` : "";
  const amPm = when ? (when.getHours() < 12 ? words.amLabel : words.pmLabel) : "";
  const daysAway = scheduledAt === null ? null : Math.round((startOfDay(scheduledAt) - startOfDay(now)) / DAY_MS);
  const headerWords = soon ? words.soonLabel : daysAway === 0 ? words.todayLabel : daysAway === 1 ? words.tomorrowLabel : dayName;

  // The time left in words ("16h 43m"): null once it has passed. It changes once a minute, so the screen
  // reader's value does too, never every second.
  const timeLeft = scheduledAt === null ? null : timeLeftInWords(msLeft);
  const timeWords =
    phase === "late" || (scheduledAt !== null && timeLeft === null)
      ? words.anyMinuteLabel
      : look.dateStyle === "band"
        ? [dayName, clockTime, amPm].filter(Boolean).join(" ")
        : timeLeft
          ? words.timeLeftLabel.split("{time}").join(timeLeft)
          : "";
  const spokenTimeLeft = timeLeft ? words.startsInAccessibilityLabel.split("{time}").join(timeLeft) : soon ? words.anyMinuteLabel : "";
  const bandWords = phase === "late" ? words.soonLabel : timeLeftAsClock(Math.max(0, msLeft));

  const photoUrl = typeof show.thumbnailUrl === "string" && show.thumbnailUrl ? show.thumbnailUrl : null;
  const bell = look.buttonStyle === "bell";

  return (
    <View
      style={[
        styles.strip,
        fullWidth ? styles.fullWidth : { width: widthInRow },
        { borderRadius: look.radius, backgroundColor: look.strip, borderColor: look.border },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[soon ? words.startingSoonLabel : "", title, [dayName, clockTime, amPm].filter(Boolean).join(" ")].filter(Boolean).join(", ")}
        accessibilityValue={spokenTimeLeft ? { text: spokenTimeLeft } : undefined}
        onPress={() => onPress?.(show)}
        style={({ pressed }) => [styles.showButton, pressed && styles.pressed]}
      >
        {look.dateStyle === "band" ? (
          <View testID="show-picture" style={[styles.picture, { borderRadius: 10 }]}>
            {photoUrl ? <Image testID="show-photo" source={{ uri: photoUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
            {scheduledAt !== null ? (
              <View style={[styles.band, { backgroundColor: look.band }]}>
                <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.tabular, { color: look.bandText }, text("caption", { size: 11, weight: "700", lineHeight: 16 })]}>
                  {bandWords}
                </Text>
              </View>
            ) : null}
          </View>
        ) : (
          <View testID="tear-off-date" style={[styles.tearOff, { borderColor: look.border }]}>
            <View style={[styles.tearOffHeader, { backgroundColor: soon ? look.live : look.accent }]}>
              <Text
                allowFontScaling={fontScaling}
                numberOfLines={1}
                style={[styles.tearOffHeaderWords, { color: soon ? look.liveText : look.accentText }, text("caption", { size: 11, weight: "700", lineHeight: 14 })]}
              >
                {headerWords}
              </Text>
            </View>
            <View style={styles.tearOffBody}>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.title }, text("heading", { size: 19, weight: "700", lineHeight: 19 })]}>
                {clockTime}
              </Text>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.meta }, text("caption", { size: 11, weight: "600", lineHeight: 14 })]}>
                {amPm}
              </Text>
            </View>
          </View>
        )}
        <View style={styles.middle}>
          <View style={styles.labelRow}>
            {soon ? <PulsingDot color={look.live} reduceMotion={reduceMotion} /> : null}
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={1}
              style={[styles.label, { color: soon ? look.live : look.accent }, text("caption", { size: 11, weight: "700", lineHeight: 15 })]}
            >
              {soon ? words.startingSoonLabel : words.label}
            </Text>
          </View>
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.title }, text("body", { size: 14, weight: "700", lineHeight: 19 })]}>
            {title}
          </Text>
          {timeWords ? (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.tabular, { color: look.meta }, text("body", { size: 12, lineHeight: 17 })]}>
              {timeWords}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {/* Reminder set: filled with the accent, a tick and words that say so; a tap opens the sheet. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${reminded ? words.remindedAccessibilityLabel : words.remindAccessibilityLabel}: ${title}`}
        accessibilityState={{ selected: reminded }}
        onPress={() => (reminded ? onPressReminded(show) : onRemindMe(show))}
        style={({ pressed }) => [
          bell ? styles.bell : styles.pill,
          { borderColor: look.accent, backgroundColor: reminded ? look.accent : look.strip },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name={reminded ? look.remindedIcon : look.remindIcon} size={bell ? 20 : 15} color={reminded ? look.accentText : look.accent} />
        {bell ? null : (
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            style={[{ color: reminded ? look.accentText : look.accent }, text("subheading", { size: 13, weight: "700", lineHeight: 17 })]}
          >
            {reminded ? words.remindedLabel : words.remindLabel}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

/**
 * The store's next live shows, under the live and recorded shows on Home: a heading ("Upcoming Live", as
 * LiveSalesRail01's), then one strip a show, the whole width for one, a row that scrolls sideways for more.
 * Each strip shows when (a tear-off calendar page, or the show's picture with a countdown), the title and
 * how long until it starts, and a Remind me button. Remind me always opens a sheet: with notifications off,
 * the question before the phone's own (Turn on notifications, Add to calendar instead, Not now), ending on
 * "You're on the list" once the phone allows; with them on, "You're on the list" with Add to calendar. 15
 * minutes before, and while the host is late, a strip says "STARTING SOON" beside a pulsing red dot. Nothing at all when no show is coming, so a store without one shows no empty space.
 *
 * The countdowns move once a second while the tile has shows, the app is open and the screen isn't
 * `paused`. A screen reader hears how long is left once a minute, not every second.
 */
export default function UpcomingLiveStrip01({
  shows,
  notificationsOn = false,
  pushPermission = null,
  checkNotificationsOn,
  storeName,
  bottomInset = 0,
  onPressShow,
  onTurnOnPush,
  onOpenSettings,
  onAddToCalendar,
  paused = false,
  hide = false,
  title,
  showTitle = true,
  label,
  startingSoonLabel,
  anyMinuteLabel,
  timeLeftLabel,
  titleFallback,
  remindLabel,
  todayLabel,
  tomorrowLabel,
  soonLabel,
  dayNames,
  amLabel,
  pmLabel,
  remindAccessibilityLabel,
  startsInAccessibilityLabel,
  remindIcon,
  remindedLabel,
  remindedAccessibilityLabel,
  remindedIcon,
  onReminded,
  remindedIds,
  onUnremind,
  removeReminderLabel,
  removeColor,
  maxShows = 5,
  // The Layout (rule 16) is the picker's: it writes `dateStyle` and `buttonStyle`, which decide what is drawn.
  layout: _layout = "calendarButton",
  dateStyle = "tearoff",
  buttonStyle = "button",
  cornerRadius = 14,
  rowSpacing,
  stripColor,
  borderColor,
  titleColor,
  metaColor,
  accentColor,
  accentTextColor,
  liveColor,
  liveTextColor,
  bandColor,
  bandTextColor,
  headingColor,
  headingTypography,
  headingSpacing,
  hostFallback,
  listedTitle,
  listedBody,
  addToCalendarLabel,
  doneLabel,
  askTitle,
  askBody,
  turnOnLabel,
  openSettingsLabel,
  turningOnLabel,
  calendarInsteadLabel,
  notNowLabel,
  sheetBackgroundColor,
  sheetTextColor,
  sheetBodyColor,
  tintColor,
  tintIconColor,
  backdropColor,
  sheetRadius,
}: UpcomingLiveStrip01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const shown = hide === true ? [] : drawableShows(shows).slice(0, Math.round(clamp(maxShows, 1, MOST_SHOWS, 5)));
  const now = useSecondsClock(shown.length > 0 && paused !== true);
  const reduceMotion = useReduceMotion();
  const { width: screenWidth } = useWindowDimensions();
  // The show whose Remind me opened the sheet; kept while the sheet slides away, so it doesn't change under the shopper's eyes.
  const [sheetShow, setSheetShow] = useState<LiveStream | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetKind, setSheetKind] = useState<NotifySheetKind>("ask");
  // The sheet was opened from a set reminder: it offers Remove reminder.
  const [sheetFromReminded, setSheetFromReminded] = useState(false);
  const [turningOn, setTurningOn] = useState(false);
  // The phone answered "denied" just now (on Android the permission can still read "not decided").
  const [refusedNow, setRefusedNow] = useState(false);
  // The counts the screen answered with since the shows were read, by show: shown in place of the read one.
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const nothingShown = shown.length === 0;
  // The strip went away (hidden, or no show left): the sheet goes with it, and doesn't come back open.
  useEffect(() => {
    if (nothingShown) setSheetOpen(false);
  }, [nothingShown]);

  // After every hook, so hiding never changes the hook order.
  if (nothingShown) return null;

  const look: StripLook = {
    dateStyle: dateStyle === "band" ? "band" : "tearoff",
    buttonStyle: buttonStyle === "bell" ? "bell" : "button",
    radius: clamp(cornerRadius, 0, 24, 14),
    strip: getThemeValue(stripColor, "colors.background"),
    border: getThemeValue(borderColor, "#E6E3DE"),
    title: getThemeValue(titleColor, "colors.onBackground"),
    meta: getThemeValue(metaColor, "#707070"),
    accent: getThemeValue(accentColor, "colors.primary"),
    accentText: getThemeValue(accentTextColor, "colors.onPrimary"),
    live: getThemeValue(liveColor, "#E23B2B"),
    liveText: getThemeValue(liveTextColor, "#FFFFFF"),
    band: getThemeValue(bandColor, "rgba(20,20,20,0.8)"),
    bandText: getThemeValue(bandTextColor, "#FFFFFF"),
    remindIcon: iconOr(remindIcon, DEFAULTS.remindIcon),
    remindedIcon: iconOr(remindedIcon, DEFAULTS.remindedIcon),
    dayNames: dayNamesOf(dayNames),
    words: {
      label: textOr(label, DEFAULTS.label),
      startingSoonLabel: textOr(startingSoonLabel, DEFAULTS.startingSoonLabel),
      anyMinuteLabel: textOr(anyMinuteLabel, DEFAULTS.anyMinuteLabel),
      timeLeftLabel: textOr(timeLeftLabel, DEFAULTS.timeLeftLabel),
      titleFallback: textOr(titleFallback, DEFAULTS.titleFallback),
      remindLabel: textOr(remindLabel, DEFAULTS.remindLabel),
      remindedLabel: textOr(remindedLabel, DEFAULTS.remindedLabel),
      todayLabel: textOr(todayLabel, DEFAULTS.todayLabel),
      tomorrowLabel: textOr(tomorrowLabel, DEFAULTS.tomorrowLabel),
      soonLabel: textOr(soonLabel, DEFAULTS.soonLabel),
      amLabel: textOr(amLabel, DEFAULTS.amLabel),
      pmLabel: textOr(pmLabel, DEFAULTS.pmLabel),
      remindAccessibilityLabel: textOr(remindAccessibilityLabel, DEFAULTS.remindAccessibilityLabel),
      remindedAccessibilityLabel: textOr(remindedAccessibilityLabel, DEFAULTS.remindedAccessibilityLabel),
      startsInAccessibilityLabel: textOr(startsInAccessibilityLabel, DEFAULTS.startsInAccessibilityLabel),
    },
  };
  const phoneRefused = pushPermission === "denied" || refusedNow;
  const subscribedTo = new Set(Array.isArray(remindedIds) ? remindedIds : []);
  // A set reminder's button: "You're on the list" again, with a small red Remove reminder under Done.
  const openReminded = (show: LiveStream) => {
    setSheetShow(show);
    setSheetKind("listed");
    setSheetFromReminded(true);
    setSheetOpen(true);
  };
  // Remove reminder: the count comes down. The go-live push is unchanged; only the count moves.
  const removeReminder = () => {
    setSheetOpen(false);
    if (sheetShow) Promise.resolve(onUnremind?.(sheetShow)).catch(() => undefined);
  };

  const closeSheet = () => setSheetOpen(false);
  // Remind me: "You're on the list" while notifications are on, else the question before the phone's own.
  const remindMe = async (show: LiveStream) => {
    let on = notificationsOn === true;
    try {
      if (checkNotificationsOn) on = (await checkNotificationsOn()) === true;
    } catch {
      // The last answer the screen gave stands.
    }
    if (!mounted.current) return;
    setSheetShow(show);
    setSheetKind(on ? "listed" : "ask");
    setSheetFromReminded(false);
    setSheetOpen(true);
    if (on) reminded(show);
  };
  // Every Remind me that ends with notifications on counts (ENG-1065).
  const reminded = (show: LiveStream) => {
    Promise.resolve(onReminded?.(show)).catch(() => undefined);
  };
  const turnOn = async () => {
    if (phoneRefused) {
      closeSheet();
      onOpenSettings?.();
      return;
    }
    setTurningOn(true);
    let answer: "on" | "denied" | "failed" = "failed";
    try {
      answer = onTurnOnPush ? await onTurnOnPush() : "failed";
    } catch {
      answer = "failed";
    }
    if (!mounted.current) return;
    setTurningOn(false);
    if (answer === "on") {
      setSheetKind("listed");
      if (sheetShow) reminded(sheetShow);
    }
    // Refused: the question stays, its button now Open settings.
    else if (answer === "denied") setRefusedNow(true);
    else closeSheet();
  };
  const addToCalendar = () => {
    if (sheetShow) onAddToCalendar?.(sheetShow);
  };
  const calendarInstead = () => {
    closeSheet();
    addToCalendar();
  };
  const host =
    [sheetShow?.hostName, storeName].find((name): name is string => typeof name === "string" && name.trim() !== "")?.trim() ??
    textOr(hostFallback, DEFAULTS.hostFallback);

  // The row's left and right padding scroll with the strips; the rest of its spacing goes around the row.
  const { paddingLeft: rowStart, paddingRight: rowEnd, ...aroundRow } = spacingStyle(rowSpacing, ROW_SPACING);
  const widthInRow = Math.round(
    Math.min(WIDEST_STRIP_IN_ROW, Math.max(SMALLEST_STRIP_IN_ROW, screenWidth - Number(rowStart ?? 0) - NEXT_STRIP_PEEK)),
  );

  const stripFor = (show: LiveStream, fullWidth: boolean) => (
    <ShowStrip
      show={show}
      look={look}
      now={now}
      fullWidth={fullWidth}
      widthInRow={widthInRow}
      reduceMotion={reduceMotion}
      onPress={onPressShow}
      onRemindMe={(show) => void remindMe(show)}
      reminded={subscribedTo.has(show.streamingId)}
      onPressReminded={openReminded}
    />
  );

  const accent = look.accent;
  const sheet = (
    <NotifySheet
      visible={sheetOpen}
      kind={sheetKind}
      turningOn={turningOn}
      summary={summaryOf(sheetShow, look.words.titleFallback)}
      words={{
        listedTitle: textOr(listedTitle, DEFAULTS.listedTitle),
        listedBody: fillHost(optionalWords(listedBody, DEFAULTS.listedBody), host),
        addToCalendar: textOr(addToCalendarLabel, DEFAULTS.addToCalendarLabel),
        done: textOr(doneLabel, DEFAULTS.doneLabel),
        askTitle: fillHost(textOr(askTitle, DEFAULTS.askTitle), host),
        askBody: fillHost(optionalWords(askBody, DEFAULTS.askBody), host),
        turnOn: phoneRefused ? textOr(openSettingsLabel, DEFAULTS.openSettingsLabel) : textOr(turnOnLabel, DEFAULTS.turnOnLabel),
        turningOn: textOr(turningOnLabel, DEFAULTS.turningOnLabel),
        calendarInstead: textOr(calendarInsteadLabel, DEFAULTS.calendarInsteadLabel),
        notNow: textOr(notNowLabel, DEFAULTS.notNowLabel),
        remove: textOr(removeReminderLabel, DEFAULTS.removeReminderLabel),
      }}
      colors={{
        sheet: getThemeValue(sheetBackgroundColor, "colors.background"),
        title: getThemeValue(sheetTextColor, "colors.onBackground"),
        body: getThemeValue(sheetBodyColor, "#707070"),
        backdrop: getThemeValue(backdropColor, "rgba(0,0,0,0.2)"),
        tint: getThemeValue(tintColor, "#F1F1F1"),
        tintIcon: getThemeValue(tintIconColor, accent),
        buttonFill: accent,
        buttonWords: look.accentText,
        outline: accent,
        outlineWords: accent,
        remove: getThemeValue(removeColor, "#D92D20"),
      }}
      bottomInset={Math.max(0, Number(bottomInset) || 0)}
      buttonHeight={50}
      buttonRadius={12}
      sheetRadius={clamp(sheetRadius, 0, 32, 20)}
      reduceMotion={reduceMotion === true}
      onClose={closeSheet}
      onAddToCalendar={addToCalendar}
      onDone={closeSheet}
      onTurnOn={() => void turnOn()}
      onCalendarInstead={calendarInstead}
      onNotNow={closeSheet}
      onRemove={sheetFromReminded && sheetKind === "listed" ? removeReminder : undefined}
    />
  );

  // The tile's title, once above every strip, as LiveSalesRail01's heading.
  const headingWords = textOr(title, DEFAULTS.title);
  const heading =
    showTitle === false ? null : (
      <View style={spacingStyle(headingSpacing, HEADING_SPACING)}>
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[{ color: getThemeValue(headingColor, "colors.onBackground") }, text("heading", { size: 17.5, weight: "600" }, headingTypography)]}
        >
          {headingWords}
        </Text>
      </View>
    );

  if (shown.length === 1) {
    return (
      <>
        <View style={aroundRow}>
          {heading}
          <View style={{ paddingLeft: rowStart, paddingRight: rowEnd }}>{stripFor(shown[0], true)}</View>
        </View>
        {sheet}
      </>
    );
  }
  return (
    <>
      <View style={aroundRow}>
        {heading}
        <FlatList
          horizontal
          data={shown}
          keyExtractor={(show) => show.streamingId}
          // Drawn again whenever the tile is: the clock, words and colours aren't in `data`.
          extraData={{ look, now, reduceMotion, remindedIds }}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingLeft: rowStart, paddingRight: rowEnd, gap: GAP_BETWEEN_STRIPS }}
          renderItem={({ item }) => stripFor(item, false)}
        />
      </View>
      {sheet}
    </>
  );
}

const styles = StyleSheet.create({
  strip: { height: STRIP_HEIGHT, flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderWidth: 1, overflow: "hidden" },
  fullWidth: { alignSelf: "stretch" },
  pressed: { opacity: 0.85 },
  // The date and the words: the part of the strip that opens the show.
  showButton: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "stretch" },
  tearOff: { width: 62, height: 66, borderRadius: 10, borderWidth: 1, overflow: "hidden" },
  tearOffHeader: { paddingVertical: 3, alignItems: "center" },
  tearOffHeaderWords: { letterSpacing: 1.1, textTransform: "uppercase" },
  tearOffBody: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  picture: { width: 66, height: 66, overflow: "hidden", backgroundColor: "#F1F1F1", justifyContent: "flex-end" },
  band: { paddingVertical: 2, alignItems: "center" },
  middle: { flex: 1, gap: 2 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  label: { letterSpacing: 0.9, flexShrink: 1 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  // Digits all the same width, so the countdown doesn't shift as it ticks.
  tabular: { fontVariant: ["tabular-nums"] },
  pill: { height: 44, borderRadius: 22, paddingHorizontal: 14, borderWidth: 1.5, flexDirection: "row", alignItems: "center", gap: 6 },
  bell: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
});
