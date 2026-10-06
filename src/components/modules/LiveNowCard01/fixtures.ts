import type { TSpacing } from "@tiledev/types";
import type { LiveNowCard01Props, LiveNowShow } from "./index";

const MINUTE = 60_000;
/** Times are counted back from when the tests run, so "12 minutes ago" stays 12 minutes ago. */
const minutesAgo = (minutes: number) => Date.now() - minutes * MINUTE;

/** An auction show with everything the card can show. */
const auctionShow: LiveNowShow = {
  title: "Fall Boutique Haul",
  thumbnailUrl: "https://cdn.amore.example/live/fall-haul.jpg",
  startedAtMs: minutesAgo(12),
  viewerCount: 1240,
  productCount: 8,
  isAuction: true,
};

/** A show whose viewer count the room hasn't said yet, not an auction. */
const showWithoutViewers: LiveNowShow = {
  title: "Sunday Restock",
  thumbnailUrl: "https://cdn.amore.example/live/restock.jpg",
  startedAtMs: minutesAgo(60),
  productCount: 1,
};

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  everything: { live: auctionShow },
  // The Live tab on show, its session on this show and no bubble: the show plays on the card, muted.
  playing: { live: auctionShow, videoActive: true },
  // A bad screen value: anything but true keeps the poster.
  badVideoActive: { live: auctionShow, videoActive: "yes" as unknown as boolean },
  noViewerCount: { live: showWithoutViewers },
  // A show the gateway sent with no title, poster, start time or products.
  bareShow: { live: { title: "", thumbnailUrl: null, startedAtMs: null } },
  zeroProducts: { live: { ...showWithoutViewers, productCount: 0 } },
  justStarted: { live: { ...showWithoutViewers, startedAtMs: minutesAgo(0) } },
  oneMinuteIn: { live: { ...showWithoutViewers, startedAtMs: minutesAgo(1) } },
  hoursIn: { live: { ...showWithoutViewers, startedAtMs: minutesAgo(3 * 60) } },
  bigAudience: { live: { ...auctionShow, viewerCount: 1_500_000 } },
  nothingLive: { live: null },
  extrasHidden: { live: auctionShow, showViewerCount: false, showTime: false, showProductCount: false, showAuction: false },
  relabelled: {
    live: { ...auctionShow, startedAtMs: minutesAgo(5) },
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
    liveLabel: "",
    auctionLabel: " ",
    titleFallback: "",
    productsLabel: "",
    minutesAgoLabel: "",
    thousandsSuffix: "",
    cardAccessibilityLabel: "",
    watchingLabel: "",
  },
  restyled: { live: auctionShow, liveColor: "#f0323c", pillColor: "#00000099", posterTextColor: "#FFF8E1", cardRadius: 4 },
  // What a bad publish could send: words where numbers go, numbers out of range, a broken spacing.
  badLiveLayerValues: {
    live: auctionShow,
    cardRadius: "round" as unknown as number,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  radiusOutOfRange: { live: auctionShow, cardRadius: 99 },
  // What a bad feed could send: counts that aren't counts.
  badCounts: { live: { ...auctionShow, viewerCount: Number.NaN, productCount: -3 } },
} satisfies Record<string, LiveNowCard01Props>;
