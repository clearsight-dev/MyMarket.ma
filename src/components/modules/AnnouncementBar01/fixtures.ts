import type { TSpacing } from "@tiledev/types";
import type { AnnouncementBar01Props } from "./index";

const message = "Get exclusive deals — sign up for emails today!";

/**
 * When these fixtures were made. Countdowns are counted from it, and the countdown tests set the clock
 * to it, so "01:02:03" reads the same however long the tests take.
 */
export const FIXTURES_MADE_AT = Date.now();
const SECOND = 1000;
const HOUR = 3600 * SECOND;
const dropMessage = "NEW AUCTION DROPS IN";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  announcement: { message },
  hidden: { message, hide: true },
  noMessage: { message: "" },
  blankMessage: { message: "   " },
  // The PM's "Max Lines" field is a list whose values are words: "2" is what a publish sends.
  twoLines: { message: "Free gift wrapping on every order over $50 — this week only, while the ribbon lasts!", numberOfLines: "2" },
  oneLine: { message, numberOfLines: "1" },
  leftAligned: { message, textAlign: "left" },

  // What a bad publish could send: words and out-of-range numbers in the list fields.
  badLiveLayerValues: {
    message,
    numberOfLines: 9 as unknown as AnnouncementBar01Props["numberOfLines"],
    textAlign: "justify" as "left",
    spacing: { paddingTop: "tall", paddingLeft: -14, marginBottom: "3" } as unknown as TSpacing,
  },
  badLineCountInWords: { message, numberOfLines: "two" as unknown as AnnouncementBar01Props["numberOfLines"] },
  // A stale publish from before the field was a list: a number, in range.
  lineCountAsNumber: { message, numberOfLines: 2 as unknown as AnnouncementBar01Props["numberOfLines"] },

  // A countdown after the words, to a time the screen passes: 1 h 2 min 3 s away.
  countdown: { message: dropMessage, countdownTo: FIXTURES_MADE_AT + HOUR + 2 * 60 * SECOND + 3 * SECOND },
  // Three days away: the hours keep counting past a day.
  countdownDaysAway: { message: dropMessage, countdownTo: FIXTURES_MADE_AT + 72 * HOUR },
  // Two seconds away: the bar hides at zero.
  countdownEnding: { message: dropMessage, countdownTo: FIXTURES_MADE_AT + 2 * SECOND },
  // The time has already come: the bar is hidden.
  countdownOver: { message: dropMessage, countdownTo: FIXTURES_MADE_AT - SECOND },
  // No time from the screen: the bar as it always was.
  countdownNone: { message, countdownTo: null },
  countdownRestyled: {
    message: dropMessage,
    countdownTo: FIXTURES_MADE_AT + HOUR + 2 * 60 * SECOND + 3 * SECOND,
    backgroundColor: "#000000",
    textColor: "#FFFFFF",
    timerColor: "#FFD700",
    timerSeparator: " : ",
  },
  countdownSeparatorCleared: { message: dropMessage, countdownTo: FIXTURES_MADE_AT + HOUR + 2 * 60 * SECOND + 3 * SECOND, timerSeparator: "" },
  // What a bad screen or publish could send: a time that isn't a time, a separator that isn't words.
  countdownBadTime: { message, countdownTo: "tomorrow" as unknown as number },
  countdownNotANumber: { message, countdownTo: Number.NaN },
  countdownBadSeparator: { message: dropMessage, countdownTo: FIXTURES_MADE_AT + HOUR + 2 * 60 * SECOND + 3 * SECOND, timerSeparator: 5 as unknown as string },
  countdownHidden: { message: dropMessage, countdownTo: FIXTURES_MADE_AT + 2 * SECOND, hide: true },
} satisfies Record<string, AnnouncementBar01Props>;
