import type { TBoolean, TColor, TEnum, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useReducer, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface AnnouncementBar01Props {
  llPath?: string;
  message?: TText;
  hide?: TBoolean;
  backgroundColor?: TColor;
  textColor?: TColor;
  messageTypography?: TTypography;
  /** The PM's "Max Lines" list: "0" = no truncation; at most "3". */
  numberOfLines?: TEnum<"0" | "1" | "2" | "3">;
  textAlign?: TEnum<"left" | "center">;
  /** Padding and margin of the bar. Default: 10.5 above and below, 14 at the sides. */
  spacing?: TSpacing;
  onPress?: () => void;
  /**
   * A countdown after the message ("NEW AUCTION DROPS IN 01:02:03") to this time, epoch ms, which the
   * screen passes (the next auction's start). Unset, or not a time: no countdown, the bar as it always
   * was. Once the time has come the bar hides, and a time already past hides it too.
   */
  countdownTo?: number | null;
  /** The countdown's colour. Unset or cleared: the message's (`textColor`). */
  timerColor?: TColor;
  /** Between the countdown's hours, minutes and seconds: 01:02:03. */
  timerSeparator?: TText;
  /**
   * The countdown reached zero while the bar showed it (the bar hides): the screen can read the next
   * time. Once per time; never for a time already past when it came, nor while the bar is hidden.
   */
  onCountdownOver?: () => void;
}

const SPACING: TSpacing = { paddingTop: 10.5, paddingRight: 14, paddingBottom: 10.5, paddingLeft: 14 };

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

const SECOND_MS = 1000;
/** How far past the moment the shown second changes the clock wakes, so each second is shown once. */
const PAST_THE_SECOND_MS = 5;
const TIMER_SEPARATOR = ":";

/** A time the bar can count down to, or null for one that isn't (none, 0, words, NaN). */
const endTimeOf = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

/** "01:02:03": the time left, in whole seconds rounded up, as hours, minutes and seconds. */
function clockWords(msLeft: number, separator: string): string {
  const seconds = Math.ceil(msLeft / SECOND_MS);
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  return [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60].map(twoDigits).join(separator);
}

/**
 * The time left until `endsAt` (ms, 0 or more; 0 without a time). The bar draws again just after each
 * second it shows changes, and stops at zero. Its own clock rather than sdk-apptile-live-selling's
 * `useAuctionCountdown`, which works the same way: this bar is for any app, with or without live selling.
 */
function useTimeLeft(endsAt: number | null): number {
  const [, drawAgain] = useReducer((wakes: number) => wakes + 1, 0);
  useEffect(() => {
    if (endsAt === null) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waitForNextSecond = () => {
      const msLeft = endsAt - Date.now();
      if (msLeft <= 0) return;
      timer = setTimeout(() => {
        drawAgain();
        waitForNextSecond();
      }, (msLeft % SECOND_MS || SECOND_MS) + PAST_THE_SECOND_MS);
    };
    waitForNextSecond();
    return () => clearTimeout(timer);
  }, [endsAt]);
  return endsAt === null ? 0 : Math.max(0, endsAt - Date.now());
}

/**
 * Calls `onEnd` once when a countdown the bar showed running reaches zero; not for a time already past
 * when it came. `onEnd` is read as it is at that moment, so a new function on every draw never calls it twice.
 */
function useCountdownEnd(endsAt: number | null, counting: boolean, onEnd: () => void) {
  const latestOnEnd = useRef(onEnd);
  const sawCountingFor = useRef<number | null>(null);
  const endedFor = useRef<number | null>(null);
  useEffect(() => {
    latestOnEnd.current = onEnd;
  });
  useEffect(() => {
    if (endsAt === null) return;
    if (counting) {
      sawCountingFor.current = endsAt;
      return;
    }
    if (sawCountingFor.current === endsAt && endedFor.current !== endsAt) {
      endedFor.current = endsAt;
      latestOnEnd.current();
    }
  }, [endsAt, counting]);
}

/**
 * Its words until a store publishes its own (decided 2026-10-19, Head of Engineering: the announcement
 * shows by default, in neutral words). Words a PM empties hide the bar, as its Hide switch does.
 */
const DEFAULTS = { message: "Shop the latest arrivals" };

/**
 * A full-width strip of copy. Decorative unless `onPress` is given: then the whole strip is one
 * button. Without it the strip is a plain view, so screen readers read the message and never call
 * it a dimmed button.
 *
 * **A countdown** (off unless the screen passes `countdownTo`, added 2026-10-18): a ticking
 * hours:minutes:seconds after the message, in `timerColor`, until the time comes; then the bar hides
 * and `onCountdownOver` tells the screen.
 */
export default function AnnouncementBar01({
  message = DEFAULTS.message,
  hide = false,
  backgroundColor = "colors.primary",
  textColor = "colors.onPrimary",
  messageTypography,
  numberOfLines = "0",
  textAlign = "center",
  spacing,
  onPress,
  countdownTo,
  timerColor,
  timerSeparator,
  onCountdownOver,
}: AnnouncementBar01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // A hidden bar runs no clock, so it neither ticks nor tells the screen its time has come.
  const shown = !hide && typeof message === "string" && message.trim() !== "";
  const endsAt = shown ? endTimeOf(countdownTo) : null;
  const msLeft = useTimeLeft(endsAt);
  const counting = endsAt !== null && msLeft > 0;
  useCountdownEnd(endsAt, counting, () => onCountdownOver?.());
  // After every hook, so hiding never changes the hook order.
  if (hide || !message.trim()) return null;
  // The time it counted down to has come: what the bar announced is no longer ahead.
  if (endsAt !== null && !counting) return null;
  // The list sends words ("2"); a stale publish may still send a number. Either way, 0 to 3.
  const lines = Math.round(clamp(numberOfLines, 0, 3, 0));
  const barStyle = [spacingStyle(spacing, SPACING), { backgroundColor: getThemeValue(backgroundColor) }];
  const messageText = (
    <Text
      allowFontScaling={fontScaling}
      numberOfLines={lines || undefined}
      style={[
        { color: getThemeValue(textColor), textAlign: textAlign === "left" ? "left" : "center" },
        text("body", { size: 14, weight: "500", lineHeight: 21 }, messageTypography),
      ]}
    >
      {message}
      {counting ? (
        // Digits all the same width, so the message doesn't shift as the clock ticks.
        <Text allowFontScaling={fontScaling} style={{ color: getThemeValue(timerColor || textColor), fontVariant: ["tabular-nums"] }}>
          {` ${clockWords(msLeft, typeof timerSeparator === "string" && timerSeparator !== "" ? timerSeparator : TIMER_SEPARATOR)}`}
        </Text>
      ) : null}
    </Text>
  );

  if (!onPress) return <View style={barStyle}>{messageText}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={barStyle}>
      {messageText}
    </Pressable>
  );
}
