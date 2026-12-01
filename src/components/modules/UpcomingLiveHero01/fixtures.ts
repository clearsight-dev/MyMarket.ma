import type { TSpacing } from "@tiledev/types";
import type { UpcomingLiveHero01Props, UpcomingLiveShow } from "./index";

/**
 * When these fixtures were made. Show times are counted from it, and the tests set the clock to it, so
 * the countdown reads the same however long the tests take.
 */
export const FIXTURES_MADE_AT = Date.now();

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** A show time `ms` after the fixtures were made. */
const startsIn = (ms: number) => FIXTURES_MADE_AT + ms;

/** A scheduled show, as sdk-apptile-live-selling's `useUpcomingShow(id).show` gives it. */
const show = (spec: Partial<UpcomingLiveShow> = {}): UpcomingLiveShow => ({
  title: "Fall Jewelry Drop: New Stacks and Charms",
  description: "Join us live for first looks at the fall collection, styling tips and a few surprises along the way.",
  thumbnailUrl: "https://cdn.example.com/shows/fall-drop.jpg",
  scheduledAtMs: startsIn(2 * DAY + 3 * HOUR + 4 * MINUTE + 5 * SECOND),
  hostName: "Jen",
  ...spec,
});

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // The show is being read.
  loading: { show: null, storeName: "Your Store" },
  // Two days away: four cells.
  daysAway: { show: show(), storeName: "Your Store" },
  // Under a day: no days cell.
  underADay: { show: show({ scheduledAtMs: startsIn(16 * HOUR + 43 * MINUTE + 20 * SECOND) }), storeName: "Your Store" },
  // Within 15 minutes: the numbers turn live red.
  startingSoon: { show: show({ scheduledAtMs: startsIn(14 * MINUTE + 59 * SECOND) }), storeName: "Your Store" },
  // Two seconds to go, to see the time pass on screen.
  aboutToStart: { show: show({ scheduledAtMs: startsIn(2 * SECOND) }), storeName: "Your Store" },
  // The time has passed and the host isn't live yet.
  late: { show: show({ scheduledAtMs: startsIn(-5 * MINUTE) }), storeName: "Your Store" },
  // The show has no picture: a tinted cover.
  noPicture: { show: show({ thumbnailUrl: null }), storeName: "Your Store" },
  // No host on the record: the store's name alone.
  noHost: { show: show({ hostName: null }), storeName: "Your Store" },
  // The host is the store itself: named once.
  hostIsStore: { show: show({ hostName: "Your Store" }), storeName: "Your Store" },
  // Neither: no line at all.
  noHostNoStore: { show: show({ hostName: "  " }) },
  // No description and no time: neither row.
  bare: { show: show({ description: "", scheduledAtMs: null }), storeName: "Your Store" },
  hidden: { show: show(), hide: true },

  // Everything the PM can turn off.
  partsHidden: { show: show(), storeName: "Your Store", showChip: false, showHostLine: false, showWhen: false, showDescription: false },
  // The PM's words.
  relabelled: {
    show: show(),
    storeName: "Your Store",
    chipLabel: "COMING UP",
    chipIcon: "radio-outline",
    hostLineTemplate: "hosted by {host}",
    daysLabel: "d",
    hoursLabel: "h",
    minutesLabel: "m",
    secondsLabel: "s",
    countdownAccessibilityLabel: "Goes live in",
    timeLeftAccessibilityText: "{days}d {hours}h {minutes}m",
  },
  relabelledLate: { show: show({ scheduledAtMs: startsIn(-MINUTE) }), startingAnyMinuteLabel: "Any second now" },
  relabelledLoading: { show: null, loadingLabel: "Getting the show" },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    show: show(),
    storeName: "Your Store",
    chipLabel: "",
    chipIcon: "",
    hostLineTemplate: " ",
    daysLabel: "",
    hoursLabel: "",
    minutesLabel: "",
    secondsLabel: "",
    countdownAccessibilityLabel: "",
    timeLeftAccessibilityText: "",
  },
  restyled: {
    show: show({ scheduledAtMs: startsIn(14 * MINUTE) }),
    storeName: "Your Store",
    coverHeight: 300,
    titleLines: 2,
    spacing: { paddingTop: 24, paddingLeft: 20 },
    chipColor: "#111111",
    chipTextColor: "#FFFFFF",
    hostLineColor: "#555555",
    titleColor: "#222222",
    dateHeaderColor: "#A17266",
    dateHeaderTextColor: "#FFF8E1",
    dateColor: "#FAFAFA",
    dateTextColor: "#333333",
    dateBorderColor: "#D6D4D4",
    countdownCellColor: "#F5EEEC",
    countdownValueColor: "#A17266",
    countdownLabelColor: "#444444",
    liveColor: "#C2185B",
    descriptionColor: "#666666",
  },
  restyledNoPicture: { show: show({ thumbnailUrl: null }), coverPlaceholderColor: "#EDE7F6" },

  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    show: show({ thumbnailUrl: null }),
    storeName: "Your Store",
    coverPlaceholderColor: "#12",
    chipColor: "grey-ish",
    chipTextColor: "",
    hostLineColor: "  ",
    titleColor: 7 as unknown as string,
    dateHeaderColor: "colors.",
    dateHeaderTextColor: "#12",
    countdownCellColor: "muted",
    countdownValueColor: "gold-ish",
    liveColor: "",
    descriptionColor: "  ",
  },
  // What a bad publish could send: words where numbers and switches go, out-of-range numbers, broken spacing.
  badLiveLayerValues: {
    show: show(),
    storeName: "Your Store",
    coverHeight: "tall" as unknown as number,
    titleLines: 99,
    hide: "yes" as unknown as boolean,
    chipIcon: "constructor",
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  outOfRange: { show: show(), coverHeight: 20, titleLines: 0 },
  // What a bad screen value could send: a record with words and numbers in the wrong places.
  badShow: {
    show: { title: 42, description: {}, thumbnailUrl: 7, scheduledAtMs: "noon", hostName: [] } as unknown as UpcomingLiveShow,
    storeName: 5 as unknown as string,
  },
} satisfies Record<string, UpcomingLiveHero01Props>;
