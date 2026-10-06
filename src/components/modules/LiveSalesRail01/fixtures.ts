import type { LiveSalesLive, LiveSalesRail01Props, LiveSalesReplay } from "./index";

const MINUTE = 60_000;
/** Times are counted back from when the tests run, so "12 minutes ago" stays 12 minutes ago. */
const minutesAgo = (minutes: number) => Date.now() - minutes * MINUTE;
const publishedMinutesAgo = (minutes: number) => new Date(minutesAgo(minutes)).toISOString();

const liveShow: LiveSalesLive = {
  title: "Fall Boutique Haul",
  thumbnailUrl: "https://cdn.amber.example/live/fall-haul.jpg",
  startedAtMs: minutesAgo(12),
  viewerCount: 48,
};

export const replays = {
  sweaters: {
    id: "replay-101",
    title: "Cozy Sweater Try-On",
    thumbnailUrl: "https://cdn.amber.example/replays/sweaters.jpg",
    viewCount: 1200,
    publishedAt: publishedMinutesAgo(60),
  },
  holiday: {
    id: "replay-102",
    title: "Holiday Dresses Preview",
    thumbnailUrl: "https://cdn.amber.example/replays/holiday.jpg",
    viewCount: 2000,
    publishedAt: publishedMinutesAgo(3 * 24 * 60),
  },
  jewelry: {
    id: "replay-103",
    title: "Gold Jewelry Restock",
    thumbnailUrl: null,
    viewCount: 1_500_000,
    publishedAt: publishedMinutesAgo(0),
  },
  boots: {
    id: "replay-104",
    title: "Boots and Booties",
    thumbnailUrl: "https://cdn.amber.example/replays/boots.jpg",
    viewCount: 87,
    // A replay the server sent without a date.
    publishedAt: null,
  },
  denim: {
    id: "replay-105",
    title: "Denim Fit Guide",
    thumbnailUrl: "https://cdn.amber.example/replays/denim.jpg",
    viewCount: 320,
    publishedAt: publishedMinutesAgo(5),
  },
  // Shows that take the one-item words: 1 minute ago with 1 view, and 1 day ago; and 2 hours ago,
  // just past them.
  firstLook: {
    id: "replay-106",
    title: "First Look: Winter Coats",
    thumbnailUrl: "https://cdn.amber.example/replays/coats.jpg",
    viewCount: 1,
    publishedAt: publishedMinutesAgo(1),
  },
  scarves: {
    id: "replay-107",
    title: "Scarves Five Ways",
    thumbnailUrl: "https://cdn.amber.example/replays/scarves.jpg",
    viewCount: 64,
    publishedAt: publishedMinutesAgo(2 * 60),
  },
  rainBoots: {
    id: "replay-108",
    title: "Rain Boots Restock",
    thumbnailUrl: "https://cdn.amber.example/replays/rain-boots.jpg",
    viewCount: 15,
    publishedAt: publishedMinutesAgo(24 * 60),
  },
} satisfies Record<string, LiveSalesReplay>;

/** Shows published at set local times, for the date format: an afternoon, a morning, just past midnight. */
export const datedReplays = {
  afternoon: {
    id: "replay-201",
    title: "Wednesday Live Show",
    thumbnailUrl: "https://cdn.amber.example/replays/wednesday.jpg",
    viewCount: 40,
    publishedAt: new Date(2026, 8, 23, 15, 44).toISOString(),
  },
  morning: {
    id: "replay-202",
    title: "New Year Restock",
    thumbnailUrl: "https://cdn.amber.example/replays/new-year.jpg",
    viewCount: 12,
    publishedAt: new Date(2026, 0, 5, 9, 7).toISOString(),
  },
  pastMidnight: {
    id: "replay-203",
    title: "Late Night Drop",
    thumbnailUrl: null,
    viewCount: 3,
    publishedAt: new Date(2026, 11, 31, 0, 30).toISOString(),
  },
} satisfies Record<string, LiveSalesReplay>;

const someReplays = [replays.sweaters, replays.holiday, replays.jewelry];
const fiveReplays = [replays.sweaters, replays.holiday, replays.jewelry, replays.boots, replays.denim];
const singularAndPluralReplays = [replays.firstLook, replays.scarves, replays.rainBoots];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  liveAndReplays: { live: liveShow, replays: someReplays },
  liveOnly: { live: liveShow },
  replaysOnly: { live: null, replays: someReplays },
  liveWithoutTitle: { live: { ...liveShow, title: "" } },
  liveWithoutViewerCountOrStart: { live: { title: "Live Q&A", thumbnailUrl: null, startedAtMs: null } },
  replayWithoutDate: { replays: [replays.boots] },
  fewerReplays: { replays: fiveReplays, maxReplays: 3 },
  extrasHidden: { live: liveShow, replays: someReplays, showTitle: false, showViewerCount: false, showTime: false },
  relabelled: {
    live: liveShow,
    replays: [replays.sweaters],
    title: "Shop With Amber",
    liveLabel: "On Air",
    replayLabel: "Watch Again",
  },
  singularAndPlural: { replays: singularAndPluralReplays },
  timesAndCountsRelabelled: {
    live: liveShow,
    replays: [...someReplays, ...singularAndPluralReplays],
    justNowLabel: "moments ago",
    oneMinuteAgoLabel: "a minute ago",
    minutesAgoLabel: "{count} min ago",
    oneHourAgoLabel: "an hour ago",
    hoursAgoLabel: "{count} hr ago",
    oneDayAgoLabel: "yesterday",
    daysAgoLabel: "{count}d ago",
    thousandsSuffix: "K",
    millionsSuffix: "m",
  },
  screenReaderRelabelled: {
    live: liveShow,
    replays: [replays.sweaters, replays.firstLook],
    cardAccessibilityLabel: "{title} ({badge})",
    watchingNowLabel: "{count} people watching",
    oneViewLabel: "watched once",
    viewsLabel: "watched {count} times",
  },
  nothingToShow: { live: null, replays: [] },
  hidden: { hide: true, live: liveShow, replays: someReplays },
  // What a bad publish could send: words and out-of-range numbers in the numeric fields.
  badLiveLayerValues: {
    live: liveShow,
    replays: fiveReplays,
    maxReplays: "all" as unknown as number,
    cardWidthFraction: 5,
    cardRadius: "round" as unknown as number,
  },
  replayCountBelowRange: { replays: fiveReplays, maxReplays: -2 },

  // Words under the photo: a play button on each photo, the title and time below; the live show keeps its badge.
  cardsBelow: { replays: someReplays, cardStyle: "below" },
  cardsBelowWithLive: { live: liveShow, replays: [replays.sweaters], cardStyle: "below" },

  // The date instead of how long ago, with the default words and with the PM's.
  dates: { replays: [datedReplays.afternoon, datedReplays.morning, datedReplays.pastMidnight], timeFormat: "date" },
  datesRelabelled: {
    replays: [datedReplays.afternoon, datedReplays.morning],
    timeFormat: "date",
    monthNames: "janv févr mars avr mai juin juil août sept oct nov déc",
    amLabel: "AM",
    pmLabel: "PM",
  },
  // Too few month words: the default months.
  datesTooFewMonths: { replays: [datedReplays.afternoon], timeFormat: "date", monthNames: "Jan Feb" },

  // The heading's line under it and its link.
  subtitleAndAction: {
    replays: someReplays,
    title: "Past Streams",
    subtitle: "Watch a sale back and shop everything the host held up.",
    showSubtitle: true,
    showAction: true,
  },
  subtitleAndActionRelabelled: {
    replays: someReplays,
    title: "Past Streams",
    subtitle: "Every show, saved.",
    showSubtitle: true,
    showAction: true,
    actionLabel: "View every show",
    actionAccessibilityLabel: "{title}, {action}",
    subtitleColor: "#5D4037",
    actionColor: "#A94D62",
  },
  // A subtitle and link with their switches off, and blank words with them on.
  subtitleAndActionOff: { replays: someReplays, subtitle: "Every show, saved." },
  subtitleAndActionBlank: { replays: someReplays, subtitle: "   ", showSubtitle: true, actionLabel: " ", showAction: true },

  // The grid: two columns that scroll the page, every show it is given (no row limit).
  grid: { replays: fiveReplays, layout: "grid", cardStyle: "below", maxReplays: 3 },
  gridOverlayCards: { live: liveShow, replays: someReplays, layout: "grid" },

  // The live card playing the show (the screen says so), with the words on the photo and under it.
  livePlaying: { live: liveShow, replays: [replays.sweaters], videoActive: true },
  livePlayingBelow: { live: liveShow, replays: [replays.sweaters], cardStyle: "below", videoActive: true },
  // The screen says so, but nothing is on air: no card to play on.
  replaysOnlyPlaying: { replays: someReplays, videoActive: true },
  // A bad screen value: anything but true keeps the poster.
  badVideoActive: { live: liveShow, replays: [replays.sweaters], videoActive: "yes" as unknown as boolean },

  // Every word field cleared: each falls back to its default (a live show with no title takes the fallback's).
  wordsCleared: {
    live: { ...liveShow, title: "" },
    replays: [replays.sweaters, replays.firstLook, replays.jewelry],
    title: "",
    liveLabel: "",
    replayLabel: " ",
    liveTitleFallback: "",
    justNowLabel: "",
    oneMinuteAgoLabel: "",
    minutesAgoLabel: "",
    oneHourAgoLabel: "",
    hoursAgoLabel: "",
    oneDayAgoLabel: "",
    daysAgoLabel: "",
    thousandsSuffix: "",
    millionsSuffix: "",
    cardAccessibilityLabel: "",
    watchingNowLabel: "",
    oneViewLabel: "",
    viewsLabel: "",
  },
  datesWordsCleared: { replays: [datedReplays.afternoon, datedReplays.morning], timeFormat: "date", amLabel: "", pmLabel: " " },
  // What a bad publish could send in the word fields, with the live show playing: none of it is words.
  badWords: {
    live: liveShow,
    replays: [replays.sweaters],
    videoActive: true,
    title: 7 as unknown as string,
    liveLabel: 9 as unknown as string,
    cardAccessibilityLabel: 42 as unknown as string,
    watchingNowLabel: false as unknown as string,
    viewsLabel: {} as unknown as string,
    minutesAgoLabel: null as unknown as string,
    thousandsSuffix: 1 as unknown as string,
  },
} satisfies Record<string, LiveSalesRail01Props>;
