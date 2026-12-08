import type { LiveStream } from "@tiledev/sdk-apptile-live-selling";
import type { TSpacing } from "@tiledev/types";
import type { UpcomingLiveStrip01Props } from "./index";

/**
 * The clock the tests set: Tuesday 24 November 2026, noon, in the phone's own time zone. Every show's
 * time is counted from it, so "TODAY", "7:00 PM" and "in 7h 0m" read the same wherever the tests run.
 */
export const FIXTURES_NOW = new Date(2026, 10, 24, 12, 0, 0).getTime();

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
/** A time on a day after the fixtures' Tuesday, at the phone's hour and minute. */
const onDay = (daysAfter: number, hour: number, minute = 0) => new Date(2026, 10, 24 + daysAfter, hour, minute, 0).getTime();

/** A scheduled show as the streams endpoint sends it; only what the strip reads matters. */
const show = (place: number, spec: Partial<LiveStream> = {}): LiveStream =>
  ({
    streamingId: `stream-${place}`,
    roomId: `room-${place}`,
    mixedStreamId: null,
    title: `Show ${place}`,
    description: null,
    thumbnailUrl: `https://cdn.example.com/shows/show-${place}.jpg`,
    status: "scheduled",
    replayFeedId: null,
    isAuction: false,
    startedAtMs: null,
    scheduledAtMs: onDay(0, 19),
    hostName: "Host",
    ...spec,
  }) as LiveStream;

/** Tonight at 7:00 PM (7 hours away), tomorrow at 10:30 AM, and Thursday at 6:00 PM. */
const severalShows: LiveStream[] = [
  show(1, { title: "Christmas jewelry part 2", scheduledAtMs: onDay(0, 19) }),
  show(2, { title: "Morning drops", scheduledAtMs: onDay(1, 10, 30) }),
  show(3, { title: "Thursday night auction", scheduledAtMs: onDay(2, 18) }),
];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // No show coming: nothing at all.
  none: { shows: [] },
  noData: {},
  // The Layout pictures (scripts/layout-pictures.mjs): one show seven hours from whenever they are drawn.
  picture: {
    shows: [show(1, { title: "Holiday PJ restock", scheduledAtMs: Date.now() + 7 * HOUR, thumbnailUrl: "https://cdn.example.com/shows/pj.jpg" })],
  },
  // One show: the whole width.
  one: { shows: [severalShows[0]], onPressShow: () => undefined, onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined },
  // Several: a row that scrolls sideways.
  several: { shows: severalShows, onPressShow: () => undefined, onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined },
  // More than the row holds: 5, or the PM's number.
  eight: { shows: Array.from({ length: 8 }, (_, index) => show(index + 1, { scheduledAtMs: FIXTURES_NOW + (index + 1) * HOUR })) },
  // 10 minutes 5 seconds away.
  startingSoon: { shows: [show(1, { title: "Flash sale", scheduledAtMs: FIXTURES_NOW + 10 * MINUTE + 5 * SECOND })], onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined },
  // Its time passed 5 minutes ago and the host isn't live yet.
  late: { shows: [show(1, { title: "Flash sale", scheduledAtMs: FIXTURES_NOW - 5 * MINUTE })], onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined },
  // Notifications are on: Remind me opens "You're on the list".
  reminded: { shows: severalShows, notificationsOn: true, onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined },
  // The show's picture with a countdown, and a round bell.
  bandAndBell: { shows: severalShows, notificationsOn: false, onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined, dateStyle: "band", buttonStyle: "bell" },
  bandStartingSoon: { shows: [show(1, { scheduledAtMs: FIXTURES_NOW + 10 * MINUTE + 5 * SECOND })], dateStyle: "band" },
  hidden: { shows: severalShows, hide: true },
  // A show with no title or picture.
  bareShow: { shows: [show(1, { title: "", thumbnailUrl: null })], dateStyle: "band" },

  // The PM's words.
  relabelled: {
    shows: severalShows,
    notificationsOn: false,
    onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined,
    title: "Coming up next",
    timeLeftLabel: "starts in {time}",
    remindLabel: "Notify me",
    todayLabel: "TONITE",
    tomorrowLabel: "NEXT",
    dayNames: "Su Mo Tu We Th Fr Sa",
    amLabel: "am",
    pmLabel: "pm",
    remindAccessibilityLabel: "Notify me of",
    startsInAccessibilityLabel: "Begins in {time}",
  },
  relabelledSoon: {
    shows: [show(1, { scheduledAtMs: FIXTURES_NOW + 10 * MINUTE }), show(2, { scheduledAtMs: FIXTURES_NOW - MINUTE })],
    startingSoonLabel: "ALMOST LIVE",
    soonLabel: "NOW",
    anyMinuteLabel: "Any second",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    shows: severalShows,
    onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined,
    title: "",
    timeLeftLabel: " ",
    remindLabel: "",
    todayLabel: "",
    dayNames: "",
    pmLabel: "",
    remindAccessibilityLabel: "",
    titleFallback: "",
  },
  restyled: {
    shows: severalShows,
    notificationsOn: false,
    onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined,
    stripColor: "#FAFAFA",
    borderColor: "#D6D4D4",
    titleColor: "#222222",
    metaColor: "#555555",
    accentColor: "#A17266",
    accentTextColor: "#FFF8E1",
    headingColor: "#333333",
    headingSpacing: { paddingLeft: 20 },
    liveColor: "#FF0000",
    liveTextColor: "#000000",
    remindIcon: "alarm-outline",
    cornerRadius: 4,
    rowSpacing: { paddingLeft: 20, paddingBottom: 4 },
  },
  // What a bad publish could send to the colours.
  badColours: {
    shows: severalShows,
    onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined,
    stripColor: "#12",
    borderColor: "grey-ish",
    titleColor: "",
    metaColor: "  ",
    accentColor: 7 as unknown as string,
    accentTextColor: "colors.",
    liveColor: "#GGGGGG",
    bandColor: "dark",
    bandTextColor: "",
  },
  // Words where numbers and choices go, out-of-range numbers, broken spacing, icons Ionicons doesn't have.
  badLiveLayerValues: {
    shows: severalShows,
    onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined,
    maxShows: "many" as unknown as number,
    cornerRadius: 99,
    dateStyle: "calendar" as unknown as "tearoff",
    buttonStyle: 3 as unknown as "button",
    hide: "yes" as unknown as boolean,
    remindIcon: "constructor",
    dayNames: "Mon Tue",
    rowSpacing: { paddingLeft: "far", paddingRight: -4 } as unknown as TSpacing,
  },
  // What a bad screen value could send: shows that aren't shows, the same show twice, no time.
  badShows: {
    shows: [
      null,
      { streamingId: "" },
      { streamingId: 5 },
      { streamingId: "stream-9", title: 42, thumbnailUrl: {}, scheduledAtMs: "noon" },
      { streamingId: "stream-9", title: "The same show again" },
    ] as unknown as LiveStream[],
    notificationsOn: "yes" as unknown as boolean,
    onTurnOnPush: async () => "on" as const, onAddToCalendar: () => undefined,
  },
  notAList: { shows: "shows" as unknown as LiveStream[] },
} satisfies Record<string, UpcomingLiveStrip01Props>;
