import type { LiveStream, Replay } from "@tiledev/sdk-apptile-live-selling";
import type { TSpacing } from "@tiledev/types";
import type { LiveSalesRail01Props } from "./index";

const MINUTE = 60_000;
/** Times are counted back from when the tests run, so "12 minutes ago" stays 12 minutes ago. */
const minutesAgo = (minutes: number) => Date.now() - minutes * MINUTE;
const publishedMinutesAgo = (minutes: number) => new Date(minutesAgo(minutes)).toISOString();

/** What a test says about the show on air; the rest of sdk-apptile-live-selling's `LiveStream` is filled in. */
type ShowSpec = Pick<LiveStream, "title" | "thumbnailUrl" | "startedAtMs">;

/** The show on air as `useOngoingLive().liveNow` hands it over. */
const liveStream = (spec: ShowSpec): LiveStream => ({
  streamingId: "stream-501",
  roomId: "room-501",
  mixedStreamId: null,
  description: null,
  status: "live",
  replayFeedId: "feed-501",
  isAuction: false,
  scheduledAtMs: null,
  hostName: "Jess",
  viewerMultiplier: 1,
  reactionStyle: "single",
  mutedDeviceIds: [],
  hasActiveGuest: false,
  products: [],
  productSegments: [],
  bidCap: null,
  extendedBiddingMs: 0,
  giveaways: [],
  poll: null,
  pollResults: null,
  returnable: null,
  pinnedComment: null,
  ...spec,
});

/** What a test says about a recording; the rest of sdk-apptile-live-selling's `Replay` is filled in. */
type ReplaySpec = Pick<Replay, "id" | "title" | "thumbnailUrl" | "viewCount" | "publishedAt">;

/** A recording as `useReplays()` hands it over: its show, its playlist and its products too. */
const replay = (spec: ReplaySpec): Replay => ({
  streamingId: `stream-${spec.id}`,
  videoUrl: `https://cdn.example.com/replays/${spec.id}.m3u8`,
  productIds: ["gid://shopify/Product/101"],
  ...spec,
});

const liveShow = liveStream({
  title: "Fall Boutique Haul",
  thumbnailUrl: "https://cdn.example.com/live/fall-haul.jpg",
  startedAtMs: minutesAgo(12),
});

/** The show on air with the session's viewer count beside it, as the screen passes them. */
const onAir = { live: liveShow, viewerCount: 48 };

export const replays = {
  sweaters: replay({
    id: "replay-101",
    title: "Cozy Sweater Try-On",
    thumbnailUrl: "https://cdn.example.com/replays/sweaters.jpg",
    viewCount: 1200,
    publishedAt: publishedMinutesAgo(60),
  }),
  holiday: replay({
    id: "replay-102",
    title: "Holiday Dresses Preview",
    thumbnailUrl: "https://cdn.example.com/replays/holiday.jpg",
    viewCount: 2000,
    publishedAt: publishedMinutesAgo(3 * 24 * 60),
  }),
  jewelry: replay({
    id: "replay-103",
    title: "Gold Jewelry Restock",
    thumbnailUrl: null,
    viewCount: 1_500_000,
    publishedAt: publishedMinutesAgo(0),
  }),
  boots: replay({
    id: "replay-104",
    title: "Boots and Booties",
    thumbnailUrl: "https://cdn.example.com/replays/boots.jpg",
    viewCount: 87,
    // A replay the server sent without a date.
    publishedAt: null,
  }),
  denim: replay({
    id: "replay-105",
    title: "Denim Fit Guide",
    thumbnailUrl: "https://cdn.example.com/replays/denim.jpg",
    viewCount: 320,
    publishedAt: publishedMinutesAgo(5),
  }),
  // Shows that take the one-item words: 1 minute ago with 1 view, and 1 day ago; and 2 hours ago,
  // just past them.
  firstLook: replay({
    id: "replay-106",
    title: "First Look: Winter Coats",
    thumbnailUrl: "https://cdn.example.com/replays/coats.jpg",
    viewCount: 1,
    publishedAt: publishedMinutesAgo(1),
  }),
  scarves: replay({
    id: "replay-107",
    title: "Scarves Five Ways",
    thumbnailUrl: "https://cdn.example.com/replays/scarves.jpg",
    viewCount: 64,
    publishedAt: publishedMinutesAgo(2 * 60),
  }),
  rainBoots: replay({
    id: "replay-108",
    title: "Rain Boots Restock",
    thumbnailUrl: "https://cdn.example.com/replays/rain-boots.jpg",
    viewCount: 15,
    publishedAt: publishedMinutesAgo(24 * 60),
  }),
} satisfies Record<string, Replay>;

/** Shows published at set local times, for the date format: an afternoon, a morning, just past midnight. */
export const datedReplays = {
  afternoon: replay({
    id: "replay-201",
    title: "Wednesday Live Show",
    thumbnailUrl: "https://cdn.example.com/replays/wednesday.jpg",
    viewCount: 40,
    publishedAt: new Date(2026, 8, 23, 15, 44).toISOString(),
  }),
  morning: replay({
    id: "replay-202",
    title: "New Year Restock",
    thumbnailUrl: "https://cdn.example.com/replays/new-year.jpg",
    viewCount: 12,
    publishedAt: new Date(2026, 0, 5, 9, 7).toISOString(),
  }),
  pastMidnight: replay({
    id: "replay-203",
    title: "Late Night Drop",
    thumbnailUrl: null,
    viewCount: 3,
    publishedAt: new Date(2026, 11, 31, 0, 30).toISOString(),
  }),
} satisfies Record<string, Replay>;

const someReplays = [replays.sweaters, replays.holiday, replays.jewelry];
const fiveReplays = [replays.sweaters, replays.holiday, replays.jewelry, replays.boots, replays.denim];
const singularAndPluralReplays = [replays.firstLook, replays.scarves, replays.rainBoots];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  liveAndReplays: { ...onAir, replays: someReplays },
  liveOnly: onAir,
  replaysOnly: { live: null, replays: someReplays },
  liveWithoutTitle: { live: { ...liveShow, title: "" }, viewerCount: 48 },
  // The room hasn't said how many are watching yet, and the show has no start time.
  liveWithoutViewerCountOrStart: { live: liveStream({ title: "Live Q&A", thumbnailUrl: null, startedAtMs: null }), viewerCount: null },
  replayWithoutDate: { replays: [replays.boots] },
  fewerReplays: { replays: fiveReplays, maxReplays: 3 },
  extrasHidden: { ...onAir, replays: someReplays, showTitle: false, showViewerCount: false, showTime: false },
  relabelled: {
    ...onAir,
    replays: [replays.sweaters],
    title: "Shop With Jamie",
    liveLabel: "On Air",
    replayLabel: "Watch Again",
  },
  singularAndPlural: { replays: singularAndPluralReplays },
  timesAndCountsRelabelled: {
    ...onAir,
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
    ...onAir,
    replays: [replays.sweaters, replays.firstLook],
    cardAccessibilityLabel: "{title} ({badge})",
    watchingNowLabel: "{count} people watching",
    oneViewLabel: "watched once",
    viewsLabel: "watched {count} times",
  },
  nothingToShow: { live: null, replays: [] },
  hidden: { hide: true, ...onAir, replays: someReplays },
  // What a bad publish could send: words and out-of-range numbers in the numeric fields.
  badLiveLayerValues: {
    ...onAir,
    replays: fiveReplays,
    maxReplays: "all" as unknown as number,
    cardWidthFraction: 5,
    cardRadius: "round" as unknown as number,
  },
  replayCountBelowRange: { replays: fiveReplays, maxReplays: -2 },

  // Words under the photo: a play button on each photo, the title and time below; the live show keeps its badge.
  cardsBelow: { replays: someReplays, cardStyle: "below" },
  cardsBelowWithLive: { ...onAir, replays: [replays.sweaters], cardStyle: "below" },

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
  // Every coloured part: the heading, its line and link, the Live badge and the Replay pills.
  everyColour: { ...onAir, replays: someReplays, title: "Past Streams", subtitle: "Every show, saved.", showSubtitle: true, showAction: true },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    ...onAir,
    replays: someReplays,
    title: "Past Streams",
    subtitle: "Every show, saved.",
    showSubtitle: true,
    showAction: true,
    titleColor: "#12",
    subtitleColor: "grey-ish",
    actionColor: "",
    liveColor: "  ",
    liveTextColor: 7 as unknown as string,
    replayPillColor: "colors.",
    replayPillTextColor: "black-ish",
  },
  badTimeColour: { replays: someReplays, cardStyle: "below", timeColor: "#12" },
  // A subtitle and link with their switches off, and blank words with them on.
  subtitleAndActionOff: { replays: someReplays, subtitle: "Every show, saved." },
  subtitleAndActionBlank: { replays: someReplays, subtitle: "   ", showSubtitle: true, actionLabel: " ", showAction: true },

  // The grid: two columns that scroll the page, every show it is given (no row limit).
  grid: { replays: fiveReplays, layout: "grid", cardStyle: "below", maxReplays: 3 },
  gridWithGap: { replays: fiveReplays, layout: "grid", cardStyle: "below", gap: 8 },

  // The PM's spacing: the heading's, the row's (its ends scroll with the cards) and the gap between cards.
  spaced: {
    replays: someReplays,
    title: "Past Streams",
    showAction: true,
    showSubtitle: true,
    subtitle: "Every show, saved.",
    cardStyle: "below",
    headingSpacing: { paddingTop: 20, paddingRight: 12, paddingBottom: 12, paddingLeft: 12 },
    cardRowSpacing: { paddingLeft: 8, paddingRight: 8, marginBottom: 10 },
    gap: 16,
  },
  // What a bad publish could send: words and negatives in the spacing, and gaps out of range.
  badSpacing: {
    replays: someReplays,
    title: "Past Streams",
    showAction: true,
    headingSpacing: { paddingTop: "lots", paddingLeft: -2, marginTop: "6" } as unknown as TSpacing,
    cardRowSpacing: { paddingLeft: "wide", paddingRight: -8, marginBottom: "10" } as unknown as TSpacing,
    gap: "big" as unknown as number,
  },
  gapTooLarge: { replays: someReplays, gap: 90 },
  gapTooSmall: { replays: someReplays, gap: 1 },
  gridOverlayCards: { ...onAir, replays: someReplays, layout: "grid" },

  // The words on each badge in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { liveTextColor: "#101010" },

  // The live card playing the show (the screen says so), with the words on the photo and under it.
  livePlaying: { ...onAir, replays: [replays.sweaters], videoActive: true },
  livePlayingBelow: { ...onAir, replays: [replays.sweaters], cardStyle: "below", videoActive: true },
  // The screen says so, but nothing is on air: no card to play on.
  replaysOnlyPlaying: { replays: someReplays, videoActive: true },
  // A bad screen value: anything but true keeps the poster.
  badVideoActive: { ...onAir, replays: [replays.sweaters], videoActive: "yes" as unknown as boolean },

  // Every word field cleared: each falls back to its default (a live show with no title takes the fallback's).
  wordsCleared: {
    live: { ...liveShow, title: "" },
    viewerCount: 48,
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
    ...onAir,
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
  // What a bad feed could send: counts that aren't counts, recordings that aren't recordings or have no
  // id, and a show and a recording whose words, posters and times aren't the right shape.
  badFeedValues: {
    live: { ...liveShow, title: 42, thumbnailUrl: {}, startedAtMs: "noon" } as unknown as LiveStream,
    viewerCount: Number.NaN,
    replays: [
      null,
      { ...replays.holiday, id: undefined },
      "replay-999",
      { ...replays.boots, viewCount: -4, thumbnailUrl: 7, publishedAt: 12 },
      replays.sweaters,
    ] as unknown as Replay[],
  },
} satisfies Record<string, LiveSalesRail01Props>;
