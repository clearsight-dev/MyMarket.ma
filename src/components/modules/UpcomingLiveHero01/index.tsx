import { Ionicons } from "@expo/vector-icons";
import type { LiveStream } from "@tiledev/sdk-apptile-live-selling";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { useTheme, withAlpha } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

/** The parts of the show the hero draws: sdk-apptile-live-selling's `LiveStream`, or any record with them. */
export type UpcomingLiveShow = Pick<LiveStream, "title" | "description" | "thumbnailUrl" | "scheduledAtMs" | "hostName" | "reminderCount">;

export interface UpcomingLiveHero01Props {
  llPath?: string;
  /**
   * The scheduled show (sdk-apptile-live-selling's `useUpcomingShow(id).show`). Null while it is read:
   * a placeholder of the hero's shape.
   */
  show?: UpcomingLiveShow | null;
  /** The store's name, after the host's: "with Jen · Your Store". None: the host alone. */
  storeName?: string | null;

  hide?: TBoolean;
  /** The "UPCOMING LIVE" chip on the cover. Default: on. */
  showChip?: TBoolean;
  /** "with {host} · {store}" over the title. Default: on. */
  showHostLine?: TBoolean;
  /** The date block and the countdown. Default: on. */
  showWhen?: TBoolean;
  /** The show's own description under the countdown. Default: on. */
  showDescription?: TBoolean;
  /** The chip's words. */
  chipLabel?: TText;
  /** An Ionicons name: the chip's icon. None, or one Ionicons doesn't have: `videocam`. */
  chipIcon?: TText;
  /** The host's part of the line over the title: `{host}` becomes the host's name. */
  hostLineTemplate?: TText;
  /** Under the countdown's cells. */
  daysLabel?: TText;
  hoursLabel?: TText;
  minutesLabel?: TText;
  secondsLabel?: TText;
  /** In place of the countdown once the show's time has passed and it isn't live yet. */
  startingAnyMinuteLabel?: TText;
  /** For screen readers: the placeholder while the show is read. */
  loadingLabel?: TText;
  /** For screen readers: the countdown's name; its value is the time left, said once a minute. */
  countdownAccessibilityLabel?: TText;
  /** For screen readers: the time left. `{days}`, `{hours}` and `{minutes}` become the numbers. */
  timeLeftAccessibilityText?: TText;
  /** For screen readers: the time left under a day. */
  timeLeftUnderADayAccessibilityText?: TText;
  /** For screen readers: the time left under a minute. */
  timeLeftUnderAMinuteAccessibilityText?: TText;

  /** The cover's height, 160–400 (default 250). */
  coverHeight?: TNumber;
  /** The most lines the title takes, 1–5 (default 3). */
  titleLines?: TNumber;
  /** Padding and margin of everything under the cover. Default: 16 at the sides and above, 8 below. */
  spacing?: TSpacing;
  /** The cover's colour when the show has no picture. Default: the theme's accent at 12%. */
  coverPlaceholderColor?: TColor;
  /** Default: white, #FFFFFF. */
  chipColor?: TColor;
  /** The chip's words and icon. Default: the theme's accent. */
  chipTextColor?: TColor;
  /** Default: grey, #707070. */
  hostLineColor?: TColor;
  hostLineTypography?: TTypography;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The date block's top, with the weekday. Default: the theme's accent. */
  dateHeaderColor?: TColor;
  /** The weekday's words. Default: the theme's onAccent. */
  dateHeaderTextColor?: TColor;
  /** The date block's body, with the time. Default: the theme's background. */
  dateColor?: TColor;
  /** The time's words. Default: the theme's onBackground. */
  dateTextColor?: TColor;
  /** The date block's outline. Default: grey, #E2E2E2. */
  dateBorderColor?: TColor;
  /** A countdown cell. Default: the theme's accent at 6%. */
  countdownCellColor?: TColor;
  /** The countdown's numbers. Default: the theme's accent. */
  countdownValueColor?: TColor;
  /** The words under them. Default: grey, #707070. */
  countdownLabelColor?: TColor;
  /** The numbers within 15 minutes of the show, and "Starting any minute". Default: live red, #E23B2B. */
  liveColor?: TColor;
  /** Default: the theme's onBackground. */
  descriptionColor?: TColor;
  descriptionTypography?: TTypography;

  /** Under the description: how many asked to be reminded (the show's `reminderCount`). Default: shown. */
  showWaiting?: TBoolean;
  /** `{count}` becomes the number; words between `*` are bold. Default "*{count} people* getting notified". */
  waitingLabel?: TText;
  /** The same line when one person is waiting. Default "*1 person* getting notified"; when unset and the PM published `waitingLabel`, theirs. */
  waitingOneLabel?: TText;
  /** The fewest reminders that show the line, 1–100 (default 1). */
  waitingFrom?: TNumber;
  /** Default: the theme's onBackground. */
  waitingColor?: TColor;
}

/**
 * The overlapping circles before the count, as faces would be (none are shown: the count is anonymous): one
 * a person, three at most, so "1 people" never sits beside three faces.
 */
const WAITING_CIRCLES = ["#F2D7DE", "#D9E1F2", "#EADFCB"];

/**
 * The count's words: for one person the singular ("1 person"), the PM's own when published; a PM who wrote
 * only the plural line keeps it for one too, so the default's words never sit beside theirs.
 */
function waitingWordsFor(count: number, plural: TText | undefined, one: TText | undefined): string {
  if (count === 1) {
    const published = textOr(one, "");
    if (published) return published;
    if (!textOr(plural, "")) return DEFAULTS.waitingOneLabel;
  }
  return textOr(plural, DEFAULTS.waitingLabel);
}

/** The count's words in runs, bold between `*`: "*88 people* getting notified" → bold "88 people", then " getting notified". */
function waitingRuns(template: string, count: number): { words: string; bold: boolean }[] {
  return template
    .split("{count}")
    .join(String(count))
    .split("*")
    .map((words, index) => ({ words, bold: index % 2 === 1 }))
    .filter((run) => run.words !== "");
}

const DEFAULTS = {
  waitingLabel: "*{count} people* getting notified",
  waitingOneLabel: "*{count} person* getting notified",
  chipLabel: "UPCOMING LIVE",
  chipIcon: "videocam" as IconName,
  hostLineTemplate: "with {host}",
  daysLabel: "days",
  hoursLabel: "hrs",
  minutesLabel: "min",
  secondsLabel: "sec",
  startingAnyMinuteLabel: "Starting any minute",
  loadingLabel: "Loading the show",
  countdownAccessibilityLabel: "Starts in",
  timeLeftAccessibilityText: "{days} days {hours} hours {minutes} minutes",
  timeLeftUnderADayAccessibilityText: "{hours} hours {minutes} minutes",
  timeLeftUnderAMinuteAccessibilityText: "less than a minute",
};

/** Between the host's part and the store's name on the line over the title. */
const HOST_LINE_JOINER = " · ";
/**
 * From this long before its time, the show is starting soon and the countdown turns red: the same 15
 * minutes as sdk-apptile-live-selling's `STARTING_SOON_MS` (0.17.0), which its test stand-in doesn't carry.
 */
const STARTING_SOON_MS = 15 * 60 * 1000;
const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;

const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 };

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
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** The PM's words, or the default when they're empty or not words at all (a bad publish). */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** Words from the show's record, trimmed, or null for none. */
const wordsOf = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** An Ionicons name the app can draw (its own name, not one every object has, like "constructor"), else the default. */
const iconOr = (name: unknown, fallback: IconName): IconName =>
  typeof name === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, name) ? (name as IconName) : fallback;

/** A show time the hero can count down to, or null for one that isn't (none, 0, words, NaN). */
const showTimeOf = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

/** `{name}` in the words replaced by each value. */
function fillIn(words: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce((filled, [name, value]) => filled.split(`{${name}}`).join(String(value)), words);
}

/**
 * The time left cut into the countdown's cells, in whole seconds rounded up (as the auction rail's clock),
 * so it shows 00:00:01 until the very end, never 00:00:00 with time still to go. Zero once it has passed.
 */
function countdownParts(msLeft: number) {
  const secondsLeft = Math.ceil(Math.max(0, msLeft) / SECOND_MS);
  return {
    days: Math.floor(secondsLeft / 86400),
    hours: Math.floor((secondsLeft % 86400) / 3600),
    minutes: Math.floor((secondsLeft % 3600) / 60),
    seconds: secondsLeft % 60,
  };
}

/**
 * The theme's accent, see-through: the countdown's cells and the cover without a picture. An accent that
 * isn't written as a hex can't be made see-through, so those draw a light grey instead.
 */
function accentTint(accent: string | undefined, opacity: number): string {
  const tinted = withAlpha(accent, opacity);
  return typeof tinted === "string" && /^#[0-9a-f]{8}$/i.test(tinted) ? tinted : "#F1F1F1";
}

const twoDigits = (value: number) => String(value).padStart(2, "0");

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

/**
 * The date block's words for a show time, in the phone's own language and time zone: the weekday ("WED"),
 * the time ("10:00") and what goes under it ("AM PST", or just "GMT+1" where the clock has 24 hours).
 */
function dateBlockWords(showTime: number) {
  const date = new Date(showTime);
  try {
    const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date).replace(/\.$/, "").toUpperCase();
    const parts = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZoneName: "short" }).formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((each) => each.type === type)?.value ?? "";
    const time = `${part("hour")}:${part("minute")}`;
    const under = [part("dayPeriod").toUpperCase(), withZoneOffset(part("timeZoneName"), date)].filter(Boolean).join(" ");
    return { weekday, time, under };
  } catch {
    // A phone without Intl's time zones: the time as the clock reads, and nothing under it.
    return { weekday: "", time: `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`, under: "" };
  }
}

/** Whether the app is on screen: the hero's clock stops while it is in the background. */
function useAppInForeground() {
  const [inForeground, setInForeground] = useState(AppState.currentState !== "background");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setInForeground(state !== "background"));
    return () => subscription.remove();
  }, []);
  return inForeground;
}

/**
 * The time now, moved on once a second while `running` and the app is on screen. Back from the
 * background it reads the clock at once, so the countdown never shows the time it stopped at.
 */
function useSecondClock(running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  const inForeground = useAppInForeground();
  const ticking = running && inForeground;
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), SECOND_MS);
    return () => clearInterval(timer);
  }, [ticking]);
  return now;
}

/**
 * The top of a scheduled show's page: its cover with an "UPCOMING LIVE" chip, "with {host} · {store}",
 * the title, when it starts (a tear-off date block in the phone's time zone beside a countdown of days,
 * hours, minutes and seconds) and the show's own description. The countdown turns live red within 15
 * minutes of the show, drops its days cell under a day, and gives way to "Starting any minute" once the
 * time has passed, as hosts often go live late. A placeholder of the hero's shape while the show is read.
 *
 * Its clock ticks once a second and stops while the app is in the background. A screen reader hears the
 * time left once a minute, not every second. Nothing on it moves but the numbers, so reduce-motion has
 * nothing to stop.
 */
export default function UpcomingLiveHero01({
  show,
  storeName,
  hide = false,
  showChip = true,
  showHostLine = true,
  showWhen = true,
  showDescription = true,
  chipLabel,
  chipIcon,
  hostLineTemplate,
  daysLabel,
  hoursLabel,
  minutesLabel,
  secondsLabel,
  startingAnyMinuteLabel,
  loadingLabel,
  countdownAccessibilityLabel,
  timeLeftAccessibilityText,
  timeLeftUnderADayAccessibilityText,
  timeLeftUnderAMinuteAccessibilityText,
  coverHeight = 250,
  titleLines = 3,
  spacing,
  coverPlaceholderColor,
  chipColor,
  chipTextColor,
  hostLineColor,
  hostLineTypography,
  titleColor,
  titleTypography,
  dateHeaderColor,
  dateHeaderTextColor,
  dateColor,
  dateTextColor,
  dateBorderColor,
  countdownCellColor,
  countdownValueColor,
  countdownLabelColor,
  liveColor,
  descriptionColor,
  descriptionTypography,
  showWaiting = true,
  waitingLabel,
  waitingOneLabel,
  waitingFrom = 1,
  waitingColor,
}: UpcomingLiveHero01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const showTime = show && typeof show === "object" ? showTimeOf(show.scheduledAtMs) : null;
  const whenShown = showWhen !== false && showTime !== null;
  const now = useSecondClock(hide !== true && whenShown);

  // After every hook, so hiding never changes the hook order.
  if (hide === true) return null;

  const accent = getThemeValue("colors.accent");
  const coverStyle = { height: clamp(coverHeight, 160, 400, 250) };
  const contentSpacing = spacingStyle(spacing, SPACING);

  // The show is being read: grey blocks where the cover, the lines and the countdown will be. They stay
  // still: no shimmer, so there is no motion to reduce.
  if (!show || typeof show !== "object") {
    return (
      <View accessible accessibilityRole="progressbar" accessibilityLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)}>
        <View style={[styles.placeholderBlock, styles.placeholderCover, coverStyle]} />
        <View style={[styles.content, contentSpacing]}>
          <View style={[styles.placeholderBlock, styles.placeholderHostLine]} />
          <View style={[styles.placeholderBlock, styles.placeholderTitle]} />
          <View style={[styles.placeholderBlock, styles.placeholderWhen]} />
        </View>
      </View>
    );
  }

  const thumbnailUrl = wordsOf(show.thumbnailUrl);
  const title = wordsOf(show.title);
  const description = wordsOf(show.description);
  const waitingCount = typeof show.reminderCount === "number" && show.reminderCount > 0 ? Math.floor(show.reminderCount) : 0;
  const hostName = wordsOf(show.hostName);
  const store = wordsOf(storeName);
  // "with Jen · Your Store"; a host who is the store itself is named once.
  const hostPart = hostName && hostName !== store ? fillIn(textOr(hostLineTemplate, DEFAULTS.hostLineTemplate), { host: hostName }) : null;
  const hostLine = [hostPart, store].filter(Boolean).join(HOST_LINE_JOINER);
  const chipInk = getThemeValue(chipTextColor, "colors.accent");
  const secondaryInk = "#707070";

  return (
    <View>
      <View style={[styles.cover, coverStyle, { backgroundColor: getThemeValue(coverPlaceholderColor, accentTint(accent, 0.12)) }]}>
        {thumbnailUrl ? (
          <Image source={{ uri: thumbnailUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
        ) : null}
        {showChip !== false ? (
          <View style={[styles.chip, { backgroundColor: getThemeValue(chipColor, "#FFFFFF") }]}>
            <Ionicons name={iconOr(chipIcon, DEFAULTS.chipIcon)} size={14} color={chipInk} />
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: chipInk }, text("caption", { size: 12, weight: "700", lineHeight: 16 })]}>
              {textOr(chipLabel, DEFAULTS.chipLabel)}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={[styles.content, contentSpacing]}>
        {showHostLine !== false && hostLine ? (
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            style={[{ color: getThemeValue(hostLineColor, secondaryInk) }, text("body", { size: 13, lineHeight: 18 }, hostLineTypography)]}
          >
            {hostLine}
          </Text>
        ) : null}
        {title ? (
          <Text
            allowFontScaling={fontScaling}
            accessibilityRole="header"
            numberOfLines={Math.round(clamp(titleLines, 1, 5, 3))}
            style={[{ color: getThemeValue(titleColor, "colors.onBackground") }, text("heading", { size: 26, weight: "700", lineHeight: 32 }, titleTypography)]}
          >
            {title}
          </Text>
        ) : null}

        {whenShown && showTime !== null ? (
          <WhenRow
            showTime={showTime}
            now={now}
            look={{
              dateHeader: getThemeValue(dateHeaderColor, "colors.accent"),
              dateHeaderInk: getThemeValue(dateHeaderTextColor, "colors.onAccent"),
              date: getThemeValue(dateColor, "colors.background"),
              dateInk: getThemeValue(dateTextColor, "colors.onBackground"),
              dateBorder: getThemeValue(dateBorderColor, "#E2E2E2"),
              under: secondaryInk,
              cell: getThemeValue(countdownCellColor, accentTint(accent, 0.06)),
              value: getThemeValue(countdownValueColor, "colors.accent"),
              label: getThemeValue(countdownLabelColor, secondaryInk),
              live: getThemeValue(liveColor, "#E23B2B"),
            }}
            words={{
              days: textOr(daysLabel, DEFAULTS.daysLabel),
              hours: textOr(hoursLabel, DEFAULTS.hoursLabel),
              minutes: textOr(minutesLabel, DEFAULTS.minutesLabel),
              seconds: textOr(secondsLabel, DEFAULTS.secondsLabel),
              startingAnyMinute: textOr(startingAnyMinuteLabel, DEFAULTS.startingAnyMinuteLabel),
              countdownName: textOr(countdownAccessibilityLabel, DEFAULTS.countdownAccessibilityLabel),
              timeLeft: textOr(timeLeftAccessibilityText, DEFAULTS.timeLeftAccessibilityText),
              timeLeftUnderADay: textOr(timeLeftUnderADayAccessibilityText, DEFAULTS.timeLeftUnderADayAccessibilityText),
              timeLeftUnderAMinute: textOr(timeLeftUnderAMinuteAccessibilityText, DEFAULTS.timeLeftUnderAMinuteAccessibilityText),
            }}
          />
        ) : null}

        {showDescription !== false && description ? (
          <Text
            allowFontScaling={fontScaling}
            style={[{ color: getThemeValue(descriptionColor, "colors.onBackground") }, text("body", { size: 15, lineHeight: 23 }, descriptionTypography)]}
          >
            {description}
          </Text>
        ) : null}

        {waitingCount >= Math.round(clamp(waitingFrom, 1, 100, 1)) && showWaiting !== false ? (
          <View style={styles.waitingRow}>
            <View style={styles.waitingCircles} accessible={false} importantForAccessibility="no-hide-descendants">
              {WAITING_CIRCLES.slice(0, Math.min(waitingCount, WAITING_CIRCLES.length)).map((color, index) => (
                <View key={color} testID="waiting-circle" style={[styles.waitingCircle, { backgroundColor: color, borderColor: getThemeValue(undefined, "colors.background"), marginLeft: index === 0 ? 0 : -7 }]} />
              ))}
            </View>
            <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(waitingColor, "colors.onBackground") }, text("body", { size: 13 })]}>
              {waitingRuns(waitingWordsFor(waitingCount, waitingLabel, waitingOneLabel), waitingCount).map((run, index) =>
                run.bold ? (
                  <Text key={index} allowFontScaling={fontScaling} style={text("body", { size: 13, weight: "700" })}>
                    {run.words}
                  </Text>
                ) : (
                  run.words
                ),
              )}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

interface WhenRowProps {
  showTime: number;
  now: number;
  look: {
    dateHeader: string;
    dateHeaderInk: string;
    date: string;
    dateInk: string;
    dateBorder: string;
    under: string;
    cell: string;
    value: string;
    label: string;
    live: string;
  };
  words: {
    days: string;
    hours: string;
    minutes: string;
    seconds: string;
    startingAnyMinute: string;
    countdownName: string;
    timeLeft: string;
    timeLeftUnderADay: string;
    timeLeftUnderAMinute: string;
  };
}

/**
 * When the show starts: a tear-off date block (the weekday on the header, the time, then AM/PM and the
 * phone's time zone) beside the countdown, or beside "Starting any minute" once its time has passed.
 */
function WhenRow({ showTime, now, look, words }: WhenRowProps) {
  const { text, fontScaling } = useTheme();
  const { weekday, time, under } = dateBlockWords(showTime);
  const msLeft = showTime - now;
  const passed = msLeft <= 0;
  const startingSoon = !passed && msLeft <= STARTING_SOON_MS;
  const parts = countdownParts(msLeft);
  const valueInk = startingSoon ? look.live : look.value;
  const cells = [
    ...(parts.days > 0 ? [{ key: "days", value: String(parts.days), label: words.days }] : []),
    { key: "hours", value: twoDigits(parts.hours), label: words.hours },
    { key: "minutes", value: twoDigits(parts.minutes), label: words.minutes },
    { key: "seconds", value: twoDigits(parts.seconds), label: words.seconds },
  ];
  // Said once a minute: the seconds are left out, so the words change only when the minutes do.
  const timeLeftWords =
    msLeft < MINUTE_MS
      ? words.timeLeftUnderAMinute
      : fillIn(parts.days > 0 ? words.timeLeft : words.timeLeftUnderADay, { days: parts.days, hours: parts.hours, minutes: parts.minutes });

  return (
    <View style={styles.whenRow}>
      <View style={[styles.dateBlock, { borderColor: look.dateBorder, backgroundColor: look.date }]}>
        <View style={[styles.dateHeader, { backgroundColor: look.dateHeader }]}>
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.dateHeaderInk }, text("caption", { size: 11, weight: "700", lineHeight: 14 })]}>
            {weekday}
          </Text>
        </View>
        <View style={styles.dateBody}>
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.tabular, { color: look.dateInk }, text("heading", { size: 18, weight: "700", lineHeight: 22 })]}>
            {time}
          </Text>
          {under ? (
            <Text allowFontScaling={fontScaling} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[{ color: look.under }, text("caption", { size: 10, lineHeight: 13 })]}>
              {under}
            </Text>
          ) : null}
        </View>
      </View>

      {passed ? (
        <View style={styles.anyMinute}>
          <Text allowFontScaling={fontScaling} style={[{ color: look.live }, text("heading", { size: 18, weight: "700", lineHeight: 24 })]}>
            {words.startingAnyMinute}
          </Text>
        </View>
      ) : (
        <View
          accessible
          accessibilityRole="timer"
          accessibilityLabel={words.countdownName}
          accessibilityValue={{ text: timeLeftWords }}
          style={styles.countdown}
        >
          {cells.map((cell) => (
            <View key={cell.key} style={[styles.cell, { backgroundColor: look.cell }]}>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.tabular, { color: valueInk }, text("heading", { size: 20, weight: "700", lineHeight: 26 })]}>
                {cell.value}
              </Text>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.label }, text("caption", { size: 11, lineHeight: 14 })]}>
                {cell.label}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  waitingRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  waitingCircles: { flexDirection: "row" },
  waitingCircle: { width: 22, height: 22, borderRadius: 11, borderWidth: 2 },
  cover: { width: "100%", overflow: "hidden" },
  // On the cover's top left.
  chip: {
    position: "absolute",
    top: 12,
    left: 12,
    height: 28,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  content: { gap: 10 },
  whenRow: { flexDirection: "row", alignItems: "stretch", gap: 12, marginTop: 6, marginBottom: 6 },
  // The tear-off calendar page: a coloured top with the weekday over the time.
  dateBlock: { width: 64, borderWidth: 1, borderRadius: 10, overflow: "hidden" },
  dateHeader: { alignItems: "center", paddingVertical: 3 },
  dateBody: { alignItems: "center", justifyContent: "center", paddingVertical: 4, paddingHorizontal: 2, flexGrow: 1 },
  countdown: { flex: 1, flexDirection: "row", gap: 8 },
  cell: { flex: 1, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingVertical: 8 },
  // Digits all the same width, so the numbers don't shift as they tick.
  tabular: { fontVariant: ["tabular-nums"] },
  anyMinute: { flex: 1, justifyContent: "center" },
  placeholderBlock: { backgroundColor: "#F1F1F1", borderRadius: 6 },
  placeholderCover: { borderRadius: 0 },
  placeholderHostLine: { width: "40%", height: 14 },
  placeholderTitle: { width: "80%", height: 28 },
  placeholderWhen: { width: "100%", height: 64, borderRadius: 10 },
});
