import { Ionicons } from "@expo/vector-icons";
import type { TColor, TNumber, TText } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { NotifySheet, type NotifySheetKind, type ShowSummary } from "./NotifySheet";

/** The phone's answer about notifications: null where it isn't known or push isn't there (the web). */
export type PushPermission = "granted" | "undetermined" | "denied" | null;

/** What the bar's sheet says about the show. */
export interface UpcomingLiveShowSummary {
  title?: string | null;
  /** When it starts; none for a show with no time yet. */
  scheduledAtMs?: number | null;
  hostName?: string | null;
  storeName?: string | null;
}

export interface UpcomingLiveNotifyBar01Props {
  llPath?: string;

  // What the screen gives.
  /** Notifications are on for this phone, so the go-live push will reach it: the button opens "You're on the list". */
  notificationsOn?: boolean;
  pushPermission?: PushPermission;
  /**
   * Reads the phone's notifications afresh, on each tap of Remind me: the sheet follows its answer rather
   * than `notificationsOn`, which on iOS can lag behind until push has started. Without it, or when it
   * fails, `notificationsOn` decides.
   */
  checkNotificationsOn?: () => Promise<boolean>;
  show?: UpcomingLiveShowSummary | null;
  /** The show isn't upcoming any more (live, over, gone): the bar and its sheets draw nothing. */
  hidden?: boolean;
  /**
   * Bottom safe-area inset (the home indicator, or Android's navigation bar), as ProductPageBottomBar01
   * takes it: the bar's room under its button goes on top of it, 12, at least 16 in all.
   */
  bottomInset?: number;
  /** Ask the phone for notifications: `on` allowed, `denied` refused, `failed` it didn't take. */
  onTurnOnPush?: () => Promise<"on" | "denied" | "failed">;
  /** The phone has refused notifications for good: open this app's page in its Settings. */
  onOpenSettings?: () => void;
  /** Open a calendar entry for the show (a Google Calendar link). */
  onAddToCalendar?: () => void;
  /**
   * A Remind me ended with notifications on (the sheet reached "You're on the list"): the screen counts it
   * (the page's UpcomingLiveHero01 shows the count).
   */
  onReminded?: () => Promise<number | null> | void;
  /**
   * This phone is subscribed to the show (its Remind me counted): the button turns outlined, with a tick
   * and `remindedLabel`. A tap opens "You're on the list" with a small red Remove reminder under Done (`onUnremind`).
   */
  reminded?: boolean;
  /** Remove reminder tapped, in the sheet the set reminder opens: the screen takes the Remind me back (the count comes down). */
  onUnremind?: () => Promise<number | null> | void;

  // The bar.
  buttonLabel?: TText;
  /** The button once this phone is subscribed to the show; a tap unsubscribes. */
  remindedLabel?: TText;
  /** The small red link in the sheet a set reminder opens, under Done: takes the reminder back. */
  removeReminderLabel?: TText;
  /** Remove reminder's words. Default: red, #D92D20. */
  removeColor?: TColor;
  /** The toast the screen shows once the shopper unsubscribes. Default "Reminder removed". */
  unsubscribedMessage?: TText;
  /** For screen readers: the button once subscribed. */
  remindedAccessibilityLabel?: TText;

  /** Who goes live when the show names no host and the screen no store: fills `{host}`. */
  hostFallback?: TText;
  /** The bar. Default: the theme's background. */
  backgroundColor?: TColor;
  /** The line along the bar's top. Default: light grey, #E2E2E2. */
  borderColor?: TColor;
  /** Remind me's fill, Done's and Turn on's, and the tear-off's header. Default: the theme's primary. */
  buttonColor?: TColor;
  /** The words and icons on that fill. Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /** The ring of the outlined buttons (You're on the list, Add to calendar). Default: the theme's primary. */
  outlineColor?: TColor;
  /** Their words and icons. Default: the theme's primary. */
  outlineTextColor?: TColor;
  /** Corner radius of every button, 0–25. Default 12. */
  buttonRadius?: TNumber;
  /** Height of every button, 44–64. Default 50. */
  buttonHeight?: TNumber;

  // "You're on the list".
  listedTitle?: TText;
  /** `{host}` is the host's name. Emptied, the sheet has no message. */
  listedBody?: TText;
  addToCalendarLabel?: TText;
  doneLabel?: TText;

  // The question before the phone's own.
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

  // The sheets.
  /** Default: the theme's background. */
  sheetBackgroundColor?: TColor;
  /** Titles and the show's name. Default: the theme's onBackground. */
  sheetTextColor?: TColor;
  /** Messages, the show's time and Not now. Default: grey, #707070. */
  sheetBodyColor?: TColor;
  /** The circle behind the sheets' check and bell. Default: soft grey, #F1F1F1. */
  tintColor?: TColor;
  /** The check and the bell on it. Default: the theme's primary. */
  tintIconColor?: TColor;
  /** The wash behind the sheets. Default: black at 20%, rgba(0,0,0,0.2). */
  backdropColor?: TColor;
  /** Corner radius of the sheets' top, 0–32. Default 20. */
  sheetRadius?: TNumber;
}

const DEFAULTS = {
  buttonLabel: "Remind me",
  remindedLabel: "Reminder set",
  removeReminderLabel: "Remove reminder",
  remindedAccessibilityLabel: "Reminder set, tap for options",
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

/** The room under the button on top of the safe area, and the least room in all (ProductPageBottomBar01's, ENG-572). */
const ROOM_ABOVE_SAFE_AREA = 12;
const LEAST_ROOM_UNDER_BUTTON = 16;

/** The PM's words, or the default when they are unset, blank or not words: a button always has a name. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

/** Words a PM may empty on purpose (a message): unset is the default, blank is none. */
const optionalWords = (value: unknown, fallback: string) => (value === undefined || value === null ? fallback : typeof value === "string" ? value : fallback);

const fillHost = (words: string, host: string) => words.split("{host}").join(host);

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = typeof value === "string" && value.trim() === "" ? NaN : Number(value);
  return value !== null && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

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

/** The show's time in the phone's own words and zone; nothing for a show with no time. */
function summaryOf(show: UpcomingLiveShowSummary | null | undefined): ShowSummary {
  const title = typeof show?.title === "string" ? show.title.trim() : "";
  const startMs = show?.scheduledAtMs;
  const start = typeof startMs === "number" && Number.isFinite(startMs) ? new Date(startMs) : null;
  if (!start || Number.isNaN(start.getTime())) return { title, weekday: "", day: "", when: "" };
  try {
    return {
      title,
      weekday: start.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase(),
      day: String(start.getDate()),
      when: withZoneOffset(
        start.toLocaleString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
        }),
        start,
      ),
    };
  } catch {
    return { title, weekday: "", day: String(start.getDate()), when: start.toString() };
  }
}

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

const LABEL_SHRINKS_TO_FIT = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 } as const;

/**
 * The upcoming show's sticky bottom bar, one button that always reads the same: a bell, "Remind me". It
 * opens a sheet. With notifications off, the question before the phone's own: Turn on notifications (or
 * Open settings, once the phone refused), Add to calendar instead and Not now; a Turn on the phone allows
 * ends on "You're on the list". With them on (the store's go-live push will reach this phone), "You're on
 * the list" with Add to calendar. The screen asks the phone; the tile only draws and reports.
 */
export default function UpcomingLiveNotifyBar01({
  notificationsOn = false,
  pushPermission = null,
  checkNotificationsOn,
  show,
  hidden = false,
  bottomInset = 0,
  onTurnOnPush,
  onOpenSettings,
  onAddToCalendar,
  onReminded,
  reminded: subscribed = false,
  onUnremind,
  buttonLabel,
  remindedLabel,
  remindedAccessibilityLabel,
  removeReminderLabel,
  removeColor,

  hostFallback,
  backgroundColor,
  borderColor,
  buttonColor,
  buttonTextColor,
  outlineColor,
  outlineTextColor,
  buttonRadius,
  buttonHeight,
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
}: UpcomingLiveNotifyBar01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const reduceMotion = useReduceMotion();
  const [sheetOpen, setSheetOpen] = useState(false);
  // Kept while the sheet slides away, so it doesn't change under the shopper's eyes.
  const [sheetKind, setSheetKind] = useState<NotifySheetKind>("ask");
  // The sheet was opened from the set reminder: it offers Remove reminder.
  const [sheetFromReminded, setSheetFromReminded] = useState(false);
  const [turningOn, setTurningOn] = useState(false);
  // The phone answered "denied" just now (on Android the permission can still read "not decided").
  const [refusedNow, setRefusedNow] = useState(false);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  // The show went live or away: the sheet goes with the bar, and doesn't come back open.
  useEffect(() => {
    if (hidden) setSheetOpen(false);
  }, [hidden]);

  if (hidden) return null;

  const host = [show?.hostName, show?.storeName].find((name): name is string => typeof name === "string" && name.trim() !== "")?.trim() ?? wordsOr(hostFallback, DEFAULTS.hostFallback);
  const phoneRefused = pushPermission === "denied" || refusedNow;

  const colors = {
    bar: getThemeValue(backgroundColor, "colors.background"),
    barLine: getThemeValue(borderColor, "#E2E2E2"),
    buttonFill: getThemeValue(buttonColor, "colors.primary"),
    buttonWords: getThemeValue(buttonTextColor, "colors.onPrimary"),
    outline: getThemeValue(outlineColor, "colors.primary"),
    outlineWords: getThemeValue(outlineTextColor, "colors.primary"),
    sheet: getThemeValue(sheetBackgroundColor, "colors.background"),
    title: getThemeValue(sheetTextColor, "colors.onBackground"),
    body: getThemeValue(sheetBodyColor, "#707070"),
    tint: getThemeValue(tintColor, "#F1F1F1"),
    tintIcon: getThemeValue(tintIconColor, "colors.primary"),
    backdrop: getThemeValue(backdropColor, "rgba(0,0,0,0.2)"),
  };
  const height = clamp(buttonHeight, 44, 64, 50);
  const corner = clamp(buttonRadius, 0, 25, 12);
  const sheetCorner = clamp(sheetRadius, 0, 32, 20);
  const safeAreaBelow = Math.max(0, Number(bottomInset) || 0);

  const closeSheet = () => setSheetOpen(false);
  const openSheet = (kind: NotifySheetKind, fromReminded = false) => {
    setSheetKind(kind);
    setSheetFromReminded(fromReminded);
    setSheetOpen(true);
  };

  const remindMe = async () => {
    let on = notificationsOn;
    try {
      if (checkNotificationsOn) on = (await checkNotificationsOn()) === true;
    } catch {
      // The last answer the screen gave stands.
    }
    if (!mounted.current) return;
    openSheet(on ? "listed" : "ask");
    if (on) reminded();
  };
  // Every Remind me that ends with notifications on counts (ENG-1065).
  const reminded = () => {
    Promise.resolve(onReminded?.()).catch(() => undefined);
  };

  // The question's buttons.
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
      reminded();
    }
    // Refused: the question stays, its button now Open settings.
    else if (answer === "denied") setRefusedNow(true);
    else closeSheet();
  };
  const calendarInstead = () => {
    closeSheet();
    onAddToCalendar?.();
  };
  const notNow = closeSheet;

  const barWords = text("body", { size: 15, weight: "600" });

  const remindWords = wordsOr(buttonLabel, DEFAULTS.buttonLabel);
  const remindedWords = wordsOr(remindedLabel, DEFAULTS.remindedLabel);
  // Reminder set: the same button outlined, with a tick, so it reads as done. A tap opens "You're on the list"
  // again, with a small red Remove reminder under Done. The go-live push is unchanged; only the count moves.
  const removeReminder = () => {
    closeSheet();
    Promise.resolve(onUnremind?.()).catch(() => undefined);
  };
  const wordsColor = subscribed ? colors.outlineWords : colors.buttonWords;
  const barButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subscribed ? wordsOr(remindedAccessibilityLabel, DEFAULTS.remindedAccessibilityLabel) : remindWords}
      accessibilityState={{ selected: subscribed }}
      onPress={() => (subscribed ? openSheet("listed", true) : void remindMe())}
      style={({ pressed }) => [
        styles.button,
        subscribed
          ? { height, borderRadius: corner, backgroundColor: colors.bar, borderColor: colors.outline, borderWidth: 1.5 }
          : { height, borderRadius: corner, backgroundColor: colors.buttonFill, borderColor: colors.buttonFill },
        pressed && styles.pressedStrong,
      ]}
    >
      <Ionicons name={subscribed ? "checkmark-circle" : "notifications-outline"} size={20} color={wordsColor} />
      <Text allowFontScaling={fontScaling} style={[styles.buttonLabel, { color: wordsColor }, barWords]} {...LABEL_SHRINKS_TO_FIT}>
        {subscribed ? remindedWords : remindWords}
      </Text>
    </Pressable>
  );

  return (
    <>
      <View
        style={[
        styles.bar,
        {
          backgroundColor: colors.bar,
          borderTopColor: colors.barLine,
          paddingBottom: Math.max(safeAreaBelow + ROOM_ABOVE_SAFE_AREA, LEAST_ROOM_UNDER_BUTTON),
        },
        ]}
      >
        {barButton}
      </View>
      <NotifySheet
        visible={sheetOpen}
        kind={sheetKind}
        turningOn={turningOn}
        summary={summaryOf(show)}
        words={{
          listedTitle: wordsOr(listedTitle, DEFAULTS.listedTitle),
          listedBody: fillHost(optionalWords(listedBody, DEFAULTS.listedBody), host),
          addToCalendar: wordsOr(addToCalendarLabel, DEFAULTS.addToCalendarLabel),
          done: wordsOr(doneLabel, DEFAULTS.doneLabel),
          askTitle: fillHost(wordsOr(askTitle, DEFAULTS.askTitle), host),
          askBody: fillHost(optionalWords(askBody, DEFAULTS.askBody), host),
          turnOn: phoneRefused ? wordsOr(openSettingsLabel, DEFAULTS.openSettingsLabel) : wordsOr(turnOnLabel, DEFAULTS.turnOnLabel),
          turningOn: wordsOr(turningOnLabel, DEFAULTS.turningOnLabel),
          calendarInstead: wordsOr(calendarInsteadLabel, DEFAULTS.calendarInsteadLabel),
          notNow: wordsOr(notNowLabel, DEFAULTS.notNowLabel),
          remove: wordsOr(removeReminderLabel, DEFAULTS.removeReminderLabel),
        }}
        colors={{
          sheet: colors.sheet,
          title: colors.title,
          body: colors.body,
          backdrop: colors.backdrop,
          tint: colors.tint,
          tintIcon: colors.tintIcon,
          buttonFill: colors.buttonFill,
          buttonWords: colors.buttonWords,
          outline: colors.outline,
          outlineWords: colors.outlineWords,
          remove: getThemeValue(removeColor, "#D92D20"),
        }}
        bottomInset={safeAreaBelow}
        buttonHeight={height}
        buttonRadius={corner}
        sheetRadius={sheetCorner}
        reduceMotion={reduceMotion}
        onClose={sheetKind === "listed" ? closeSheet : notNow}
        onAddToCalendar={() => onAddToCalendar?.()}
        onDone={closeSheet}
        onTurnOn={() => void turnOn()}
        onCalendarInstead={calendarInstead}
        onNotNow={notNow}
        onRemove={sheetFromReminded && sheetKind === "listed" ? removeReminder : undefined}
      />
    </>
  );
}

const styles = StyleSheet.create({
  bar: { paddingTop: 12, paddingHorizontal: 16, borderTopWidth: 1 },
  button: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, paddingHorizontal: 16 },
  // The words take the room the icon leaves, so they shrink to fit rather than run past the edge.
  buttonLabel: { flexShrink: 1, textAlign: "center" },
  pressed: { opacity: 0.7 },
  pressedStrong: { opacity: 0.8 },
});
