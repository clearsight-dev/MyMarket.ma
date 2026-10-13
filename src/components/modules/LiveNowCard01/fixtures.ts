import type { LiveStream, LiveStreamProduct } from "@tiledev/sdk-apptile-live-selling";
import type { TSpacing } from "@tiledev/types";
import type { LiveNowCard01Props } from "./index";

const MINUTE = 60_000;
/** Times are counted back from when the tests run, so "12 minutes ago" stays 12 minutes ago. */
const minutesAgo = (minutes: number) => Date.now() - minutes * MINUTE;

/** `count` products the host has lined up, as the stream's record lists them. */
const lots = (count: number): LiveStreamProduct[] =>
  Array.from({ length: count }, (_, index) => ({
    storeProductId: String(9000 + index),
    productGid: `gid://shopify/Product/${9000 + index}`,
    name: `Lot ${index + 1}`,
    price: "24.00",
    thumbnailUrl: null,
    isCurrent: index === 0,
    startedAtMs: null,
    baseBidPrice: null,
    winnerCount: 0,
    externalUrl: null,
    sellId: null,
  }));

/** What a test says about the show; the rest of sdk-apptile-live-selling's `LiveStream` is filled in. */
type ShowSpec = Pick<LiveStream, "title" | "thumbnailUrl" | "startedAtMs"> & Partial<LiveStream>;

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

/** An auction show with eight products lined up: with its viewers, everything the card can show. */
const auctionShow = liveStream({
  title: "Fall Boutique Haul",
  thumbnailUrl: "https://cdn.amore.example/live/fall-haul.jpg",
  startedAtMs: minutesAgo(12),
  products: lots(8),
  isAuction: true,
});

/** Not an auction, with one product. */
const restockShow = liveStream({
  title: "Sunday Restock",
  thumbnailUrl: "https://cdn.amore.example/live/restock.jpg",
  startedAtMs: minutesAgo(60),
  products: lots(1),
});

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  everything: { live: auctionShow, viewerCount: 1240 },
  // The Live tab on show, its session on this show and no bubble: the show plays on the card, muted.
  playing: { live: auctionShow, viewerCount: 1240, videoActive: true },
  // A bad screen value: anything but true keeps the poster.
  badVideoActive: { live: auctionShow, viewerCount: 1240, videoActive: "yes" as unknown as boolean },
  // The room hasn't said how many are watching yet.
  noViewerCount: { live: restockShow, viewerCount: null },
  // A show the gateway sent with no title, poster or start time, and a record with no product list.
  bareShow: { live: { ...liveStream({ title: "", thumbnailUrl: null, startedAtMs: null }), products: undefined } as unknown as LiveStream },
  zeroProducts: { live: { ...restockShow, products: [] } },
  justStarted: { live: { ...restockShow, startedAtMs: minutesAgo(0) } },
  oneMinuteIn: { live: { ...restockShow, startedAtMs: minutesAgo(1) } },
  hoursIn: { live: { ...restockShow, startedAtMs: minutesAgo(3 * 60) } },
  bigAudience: { live: auctionShow, viewerCount: 1_500_000 },
  nothingLive: { live: null, viewerCount: 1240 },
  extrasHidden: { live: auctionShow, viewerCount: 1240, showViewerCount: false, showTime: false, showProductCount: false, showAuction: false },
  relabelled: {
    live: { ...auctionShow, startedAtMs: minutesAgo(5) },
    viewerCount: 1240,
    liveLabel: "ON AIR",
    auctionLabel: "BIDDING",
    productsLabel: "{count} items",
    minutesAgoLabel: "{count} min ago",
    thousandsSuffix: "K",
    cardAccessibilityLabel: "{title}, on air now",
    watchingLabel: "{count} people watching",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    live: { ...auctionShow, title: "" },
    viewerCount: 1240,
    liveLabel: "",
    auctionLabel: " ",
    titleFallback: "",
    productsLabel: "",
    minutesAgoLabel: "",
    thousandsSuffix: "",
    cardAccessibilityLabel: "",
    watchingLabel: "",
  },
  restyled: { live: auctionShow, viewerCount: 1240, liveColor: "#f0323c", pillColor: "#00000099", posterTextColor: "#FFF8E1", cardRadius: 4 },
  // What a bad publish could send: words where numbers go, numbers out of range, a broken spacing.
  badLiveLayerValues: {
    live: auctionShow,
    viewerCount: 1240,
    cardRadius: "round" as unknown as number,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  radiusOutOfRange: { live: auctionShow, viewerCount: 1240, cardRadius: 99 },
  // What a bad feed could send: a viewer count that isn't a count, products that aren't a list.
  badCounts: { live: { ...auctionShow, products: { length: -3 } } as unknown as LiveStream, viewerCount: Number.NaN },
  // What a bad record could send in the show's other fields: none of it is the right shape.
  badShowFields: {
    live: { ...auctionShow, title: 42, thumbnailUrl: {}, startedAtMs: "noon", isAuction: "yes" } as unknown as LiveStream,
    viewerCount: -5,
  },
} satisfies Record<string, LiveNowCard01Props>;
