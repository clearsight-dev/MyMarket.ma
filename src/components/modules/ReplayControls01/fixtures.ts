import type { TSpacing } from "@tiledev/types";
import type { ReplayControls01Props } from "./index";

const MINUTE = 60_000;

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // 3:05 into a 45-minute show, playing.
  playing: { positionMs: 3 * MINUTE + 5_000, durationMs: 45 * MINUTE, playing: true },
  paused: { positionMs: 3 * MINUTE + 5_000, durationMs: 45 * MINUTE, playing: false },
  // An hour-long show, near its end.
  longShow: { positionMs: 72 * MINUTE + 23_000, durationMs: 75 * MINUTE, playing: true },
  // The video hasn't said how long it is yet: the bar can't be dragged.
  lengthUnknown: { positionMs: 0, durationMs: 0, playing: false },
  fadedOut: { visible: false, positionMs: 3 * MINUTE, durationMs: 45 * MINUTE, playing: true },
  extrasHidden: { positionMs: 3 * MINUTE, durationMs: 45 * MINUTE, showSkipButtons: false, showTimes: false },
  longerSkips: { positionMs: 3 * MINUTE, durationMs: 45 * MINUTE, skipSeconds: 30 },
  relabelled: {
    positionMs: 3 * MINUTE,
    durationMs: 45 * MINUTE,
    playing: true,
    playLabel: "Resume",
    pauseLabel: "Hold",
    skipBackLabel: "Rewind {seconds}s",
    skipForwardLabel: "Skip {seconds}s",
    seekBarLabel: "Show timeline",
    seekBarValueLabel: "{position} into {duration}",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    positionMs: 3 * MINUTE,
    durationMs: 45 * MINUTE,
    playing: true,
    playLabel: "",
    pauseLabel: "",
    skipBackLabel: "",
    skipForwardLabel: "",
    seekBarLabel: "",
    seekBarValueLabel: "",
  },
  restyled: {
    positionMs: 3 * MINUTE,
    durationMs: 45 * MINUTE,
    buttonColor: "colors.primary",
    iconColor: "#FFF8E1",
    trackColor: "colors.accent",
    trackBackgroundColor: "#FFFFFF55",
    timeColor: "#FFF8E1",
    spacing: { paddingLeft: 24, marginBottom: 6 } as TSpacing,
  },
  // What a bad publish could send: words where numbers go, numbers out of range, a broken spacing.
  badLiveLayerValues: {
    positionMs: 3 * MINUTE,
    durationMs: 45 * MINUTE,
    skipSeconds: "ten" as unknown as number,
    trackColor: 3 as unknown as string,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    positionMs: 3 * MINUTE,
    durationMs: 45 * MINUTE,
    buttonColor: "#12",
    iconColor: "white-ish",
    trackColor: "  ",
    trackBackgroundColor: 7 as unknown as string,
    timeColor: "colors.",
  },
  skipTooLong: { positionMs: 3 * MINUTE, durationMs: 45 * MINUTE, skipSeconds: 600 },
  // What a bad feed or player could send: a position past the end, a length that isn't one.
  badTimes: { positionMs: 99 * MINUTE, durationMs: Number.NaN },
} satisfies Record<string, ReplayControls01Props>;
