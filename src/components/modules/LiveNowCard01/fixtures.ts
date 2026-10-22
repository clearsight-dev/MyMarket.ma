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

/** What each product costs: the lowest, 12.00, isn't the first. */
const LOT_PRICES = ["42.00", "18.50", "65.00", "24.00", "30.00", "55.00", "12.00", "38.00"];
/** Where bidding opens on each product of an auction show: one the host didn't price (null, or 0) has none, so the lowest is 10. */
const OPENING_BIDS = [15, 10, null, 25, 0, 20, 30, 12];

/** `count` products with their photos, prices and opening bids. */
const photographedLots = (count: number): LiveStreamProduct[] =>
  lots(count).map((lot, index) => ({
    ...lot,
    thumbnailUrl: `https://cdn.example.com/products/lot-${index + 1}.jpg`,
    price: LOT_PRICES[index % LOT_PRICES.length],
    baseBidPrice: OPENING_BIDS[index % OPENING_BIDS.length],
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
  thumbnailUrl: "https://cdn.example.com/live/fall-haul.jpg",
  startedAtMs: minutesAgo(12),
  products: lots(8),
  isAuction: true,
});

/** Not an auction, with one product. */
const restockShow = liveStream({
  title: "Sunday Restock",
  thumbnailUrl: "https://cdn.example.com/live/restock.jpg",
  startedAtMs: minutesAgo(60),
  products: lots(1),
});

/** The auction show with its products' photos, prices and opening bids. */
const auctionShowWithPhotos: LiveStream = { ...auctionShow, products: photographedLots(8) };

/** Not an auction: two products with photos, the lower priced 18.50. */
const restockShowWithPhotos: LiveStream = { ...restockShow, products: photographedLots(2) };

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

  // The card with everything at its foot: a summary under the title, a Watch Now button and the products' photos.
  summaryButtonAndPhotos: {
    live: auctionShowWithPhotos,
    viewerCount: 1240,
    showSummary: true,
    summaryNudge: "Tap to bid",
    showButton: true,
    showProductPhotos: true,
  },
  // The same show with none of them turned on.
  photographedShowOnly: { live: auctionShowWithPhotos, viewerCount: 1240 },
  // An ordinary show's summary in the PM's words, separator and currency.
  restockSummary: { live: restockShowWithPhotos, showSummary: true, summaryFromLabel: "starting at", summarySeparator: " | ", currencyCode: "EUR" },
  // No product has an opening bid, and there is no nudge: the summary is the count alone.
  unpricedSummary: { live: auctionShow, viewerCount: 1240, showSummary: true },
  // Every summary and button word cleared: each falls back to its default, and an empty nudge is none.
  summaryWordsCleared: {
    live: restockShowWithPhotos,
    showSummary: true,
    summaryFromLabel: "",
    summarySeparator: " ",
    summaryNudge: "  ",
    showButton: true,
    buttonLabel: "",
  },
  buttonRestyled: { live: auctionShowWithPhotos, showButton: true, buttonLabel: "Join the Show", buttonColor: "#111111", buttonTextColor: "#FAFAFA" },
  // Two photos in the PM's ring and no button: the photos sit at the foot on their own.
  twoPhotos: { live: auctionShowWithPhotos, showProductPhotos: true, maxProductPhotos: 2, productPhotoRingColor: "#FFD700" },
  photosOutOfRange: { live: auctionShowWithPhotos, showProductPhotos: true, maxProductPhotos: 99 },
  // Every product's photo fits: no "+N".
  allPhotosFit: { live: restockShowWithPhotos, showProductPhotos: true },
  // No product has a photo: no circles.
  noProductPhotos: { live: auctionShow, showProductPhotos: true },
  auctionLiveWords: { live: auctionShow, viewerCount: 1240, liveAuctionLabel: "LIVE AUCTION" },
  restockLiveWords: { live: restockShow, liveAuctionLabel: "LIVE AUCTION" },
  tallCard: { live: auctionShow, cardAspectRatio: 0.8 },
  cardShapeOutOfRange: { live: auctionShow, cardAspectRatio: 3 },
  // The overlay with the PM's title template and square pills.
  titledSquarePills: { live: auctionShow, viewerCount: 1240, titleTemplate: "Now Live: {title}", pillRadius: 4 },

  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    live: auctionShowWithPhotos,
    viewerCount: 1240,
    showButton: true,
    showProductPhotos: true,
    liveColor: "#12",
    pillColor: "dark-ish",
    posterTextColor: "",
    buttonColor: "  ",
    buttonTextColor: 7 as unknown as string,
    productPhotoRingColor: "colors.",
  },
  badBannerColours: { live: restockShow, viewerCount: 1240, layout: "banner", watchLabel: "Watch Now", titleColor: "#12", watchPillColor: "dark-ish", liveColor: "" },

  // The banner on an ordinary show: the title above the poster, one LIVE tag, a watch pill in the middle.
  banner: {
    live: restockShow,
    viewerCount: 1240,
    layout: "banner",
    titleTemplate: "Now Live:{title}",
    watchLabel: "Watch Now",
    watchPillColor: "#00000080",
    liveColor: "#fb4f4f",
    pillRadius: 6,
    cardRadius: 12,
  },
  // The banner on an auction show: the tag says the auction words, the PM's own when there are some.
  bannerAuction: { live: auctionShow, viewerCount: 1240, layout: "banner" },
  bannerAuctionOwnWords: { live: auctionShow, layout: "banner", liveAuctionLabel: "LIVE AUCTION", auctionLabel: "BIDDING" },
  // The banner with the overlay's foot turned on: the summary goes above the poster; the button and photos don't show.
  bannerWithTheFoot: {
    live: auctionShowWithPhotos,
    viewerCount: 1240,
    layout: "banner",
    showSummary: true,
    summaryNudge: "Tap to bid",
    showButton: true,
    showProductPhotos: true,
  },
  // A taller poster, the PM's icon and title colour, no watch words: no pill; and the show playing over it.
  bannerRestyled: {
    live: restockShow,
    layout: "banner",
    posterHeight: 300,
    watchLabel: "Join",
    watchIcon: "play",
    titleColor: "colors.primary",
    videoActive: true,
  },
  bannerNoWatchPill: { live: restockShow, layout: "banner", watchLabel: "  " },
  // What a bad publish could send for these: an unknown layout, words where numbers go, an icon Ionicons doesn't have.
  badLayoutValues: { live: auctionShow, viewerCount: 1240, layout: "grid" as "overlay", pillRadius: "round" as unknown as number },
  badBannerValues: {
    live: restockShow,
    layout: "banner",
    posterHeight: "tall" as unknown as number,
    watchLabel: "Watch Now",
    watchIcon: "constructor",
    pillRadius: 99,
  },
  bannerTooTall: { live: restockShow, layout: "banner", posterHeight: 999 },
  // What a bad publish could send for the foot and the shape: words where numbers and switches go.
  badFootValues: {
    live: auctionShowWithPhotos,
    cardAspectRatio: "wide" as unknown as number,
    maxProductPhotos: "many" as unknown as number,
    showProductPhotos: true,
    showSummary: "yes" as unknown as boolean,
    showButton: "yes" as unknown as boolean,
  },

  // The PM hid the card while a show is on air.
  hidden: { live: auctionShow, viewerCount: 1240, hide: true },
  hiddenBanner: { live: auctionShow, layout: "banner", hide: true },
  // What a bad publish could send to the switch: words, which keep the card.
  badHide: { live: auctionShow, viewerCount: 1240, hide: "yes" as unknown as boolean },
} satisfies Record<string, LiveNowCard01Props>;
