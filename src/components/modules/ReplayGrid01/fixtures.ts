import type { Replay } from "@tiledev/sdk-apptile-live-selling";
import type { TSpacing } from "@tiledev/types";
import type { ReplayGrid01Props } from "./index";

const MINUTE = 60_000;
/** Times are counted back from when the tests run, so "1 hour ago" stays 1 hour ago. */
const publishedMinutesAgo = (minutes: number) => new Date(Date.now() - minutes * MINUTE).toISOString();

/** What a test says about a recording; the rest of sdk-apptile-live-selling's `Replay` is filled in. */
type ReplaySpec = Pick<Replay, "id" | "title" | "thumbnailUrl" | "viewCount" | "publishedAt">;

/** A recording as `useReplays()` hands it over: its show, its playlist and its products too. */
const replay = (spec: ReplaySpec): Replay => ({
  streamingId: `stream-${spec.id}`,
  videoUrl: `https://cdn.amore.example/replays/${spec.id}.m3u8`,
  productIds: ["gid://shopify/Product/101"],
  ...spec,
});

export const replays = {
  sweaters: replay({
    id: "replay-101",
    title: "Cozy Sweater Try-On",
    thumbnailUrl: "https://cdn.amore.example/replays/sweaters.jpg",
    viewCount: 1200,
    publishedAt: publishedMinutesAgo(60),
  }),
  holiday: replay({
    id: "replay-102",
    title: "Holiday Dresses Preview",
    thumbnailUrl: "https://cdn.amore.example/replays/holiday.jpg",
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
  // Watched once, a minute ago.
  firstLook: replay({
    id: "replay-104",
    title: "First Look: Winter Coats",
    thumbnailUrl: "https://cdn.amore.example/replays/coats.jpg",
    viewCount: 1,
    publishedAt: publishedMinutesAgo(1),
  }),
  // A recording the gateway sent without a date.
  boots: replay({
    id: "replay-105",
    title: "Boots and Booties",
    thumbnailUrl: "https://cdn.amore.example/replays/boots.jpg",
    viewCount: 87,
    publishedAt: null,
  }),
} satisfies Record<string, Replay>;

const someReplays = [replays.sweaters, replays.holiday, replays.jewelry, replays.firstLook];

/** A long page: enough rows to scroll towards the end. */
const manyReplays: Replay[] = Array.from({ length: 40 }, (_, index) =>
  replay({
    id: `replay-${200 + index}`,
    title: `Live Show ${index + 1}`,
    thumbnailUrl: `https://cdn.amore.example/replays/show-${index + 1}.jpg`,
    viewCount: 10 * index,
    publishedAt: publishedMinutesAgo((index + 1) * 24 * 60),
  }),
);

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  shows: { replays: someReplays },
  withoutDate: { replays: [replays.boots] },
  many: { replays: manyReplays },
  firstLoad: { replays: [], loading: true },
  // A refresh with cards on screen: the cards stay, no spinner in their place.
  reloadingWithShows: { replays: someReplays, loading: true },
  loadingMore: { replays: someReplays, loadingMore: true },
  hidden: { hidden: true, replays: someReplays },
  nothingToShow: { replays: [] },
  extrasHidden: { replays: someReplays, showViews: false, showTime: false },
  relabelled: {
    replays: someReplays,
    minutesAgoLabel: "{count} min ago",
    oneHourAgoLabel: "an hour ago",
    daysAgoLabel: "{count}d ago",
    justNowLabel: "moments ago",
    thousandsSuffix: "K",
    millionsSuffix: "m",
    cardAccessibilityLabel: "{title} (recorded)",
    oneViewLabel: "watched once",
    viewsLabel: "watched {count} times",
    loadingMoreLabel: "Fetching older shows",
    loadingMore: true,
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    replays: someReplays,
    oneHourAgoLabel: "",
    daysAgoLabel: " ",
    thousandsSuffix: "",
    cardAccessibilityLabel: "",
    viewsLabel: "",
    oneViewLabel: "",
    loadingMoreLabel: "",
    loadingMore: true,
  },
  restyled: {
    replays: someReplays,
    cardRadius: 0,
    titleColor: "#5D4037",
    timeColor: "#A94D62",
    viewsPillColor: "#000000",
    viewsTextColor: "#FFF8E1",
  },
  // What a bad publish could send: words where numbers go, numbers out of range, a broken spacing.
  badLiveLayerValues: {
    replays: someReplays,
    gap: "wide" as unknown as number,
    cardRadius: 40,
    spacing: { paddingLeft: "abc", paddingRight: -4, paddingBottom: "20" } as unknown as TSpacing,
  },
  // What a bad feed could send: a view count that isn't a count, a date that isn't a date.
  badFeedValues: {
    replays: [{ ...replays.sweaters, viewCount: Number.NaN, publishedAt: "not a date" }],
  },
  // What a bad feed could send in the list itself: a gap, a recording with no id, an id alone, and one
  // whose poster and date aren't words.
  badRecordings: {
    replays: [
      null,
      { ...replays.holiday, id: undefined },
      "replay-999",
      { ...replays.boots, thumbnailUrl: {}, publishedAt: 12 },
      replays.sweaters,
    ] as unknown as Replay[],
  },
} satisfies Record<string, ReplayGrid01Props>;
