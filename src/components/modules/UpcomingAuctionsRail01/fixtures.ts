import type { TSpacing } from "@tiledev/types";
import type { UpcomingAuctionLot, UpcomingAuctionsRail01Props } from "./index";

/**
 * When these fixtures were made. Start times are counted from it, and the tests set the clock to it, so
 * "Starts in 01:02:03" reads the same however long the tests take.
 */
export const FIXTURES_MADE_AT = Date.now();

const SECOND = 1000;
const HOUR = 3600 * SECOND;
/** A start `ms` after the fixtures were made. */
const startsIn = (ms: number) => FIXTURES_MADE_AT + ms;

/** A lot as the screen makes it from `useSilentAuctionLots({ order: "upcoming" })`'s `{ lot, product }`. */
const lot = (place: number, spec: Partial<UpcomingAuctionLot> = {}): UpcomingAuctionLot => ({
  productId: `gid://shopify/Product/${8000 + place}`,
  productHandle: `lot-${place}`,
  title: `Lot ${place}`,
  photoUrl: `https://cdn.example.com/lots/lot-${place}.jpg`,
  startsAt: startsIn(2 * HOUR),
  ...spec,
});

/** Three upcoming lots: one in 1 h 2 min 3 s, one in 2 h, one in 26 h. */
const upcomingLots: UpcomingAuctionLot[] = [
  lot(1, { title: "Gold Hoop Earrings", startsAt: startsIn(HOUR + 2 * 60 * SECOND + 3 * SECOND) }),
  lot(2, { title: "Pearl Drop Necklace" }),
  lot(3, { title: "Emerald Cocktail Ring", startsAt: startsIn(26 * HOUR) }),
];

/** `count` lots, one an hour apart. */
const manyLots = (count: number) => Array.from({ length: count }, (_, index) => lot(index + 1, { startsAt: startsIn((index + 1) * HOUR) }));

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  upcoming: { lots: upcomingLots },
  // With somewhere to go, the shopper's favourites and their stars.
  everything: {
    lots: upcomingLots,
    favoriteIds: ["gid://shopify/Product/8002"],
    onPressLot: () => undefined,
    onToggleFavorite: () => undefined,
    onPressViewAll: () => undefined,
  },
  // The lots are being read: placeholder cards under the heading.
  loading: { lots: [], loading: true },
  // A read that already has lots shows them, not placeholders.
  loadingWithLots: { lots: upcomingLots, loading: true },
  // No lots coming: nothing at all.
  empty: { lots: [] },
  noData: {},
  hidden: { lots: upcomingLots, hide: true },
  // Bidding opened before the list came: "Auction Started".
  alreadyStarted: { lots: [lot(1, { startsAt: FIXTURES_MADE_AT - HOUR })] },
  // A lot the service sent with no start time.
  noStartTime: { lots: [lot(1, { startsAt: null })] },
  // Two lots of one round opening in 2 seconds, and one an hour later.
  aboutToStart: { lots: [lot(1, { startsAt: startsIn(2 * SECOND) }), lot(2, { startsAt: startsIn(2 * SECOND) }), lot(3, { startsAt: startsIn(HOUR) })] },
  // A lot with no title or photo: the fallback title on the plain photo.
  bareLot: { lots: [lot(1, { title: null, photoUrl: null })] },
  // More lots than a rail shows: 15 at most, or the PM's number.
  twentyLots: { lots: manyLots(20) },
  fourOfEight: { lots: manyLots(8), maxLots: 4 },

  // Everything the PM can turn off.
  extrasHidden: {
    lots: upcomingLots,
    onToggleFavorite: () => undefined,
    onPressViewAll: () => undefined,
    showTitle: false,
    showViewAll: false,
    showBell: false,
    showFavorites: false,
  },
  // The PM's words.
  relabelled: {
    lots: upcomingLots,
    favoriteIds: ["gid://shopify/Product/8002"],
    onToggleFavorite: () => undefined,
    onPressViewAll: () => undefined,
    title: "Next Drops",
    viewAllLabel: "See all",
    startsInLabel: "Opens in",
    timerSeparator: " : ",
    addFavoriteLabel: "Save",
    removeFavoriteLabel: "Unsave",
    viewAllAccessibilityLabel: "{action} {title}",
  },
  relabelledStarts: {
    lots: [lot(1, { startsAt: FIXTURES_MADE_AT - HOUR }), lot(2, { startsAt: null, title: null })],
    startedLabel: "Open now",
    noStartTimeLabel: "Date to come",
    lotTitleFallback: "A lot",
  },
  relabelledLoading: { lots: [], loading: true, loadingLabel: "Reading the lots" },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    lots: [upcomingLots[0], lot(4, { startsAt: FIXTURES_MADE_AT - HOUR }), lot(5, { startsAt: null, title: "" })],
    onToggleFavorite: () => undefined,
    onPressViewAll: () => undefined,
    title: "",
    viewAllLabel: " ",
    startsInLabel: "",
    startedLabel: "",
    noStartTimeLabel: "",
    lotTitleFallback: "",
    timerSeparator: "",
    addFavoriteLabel: "",
    viewAllAccessibilityLabel: "",
  },
  restyled: {
    lots: upcomingLots,
    favoriteIds: ["gid://shopify/Product/8002"],
    onToggleFavorite: () => undefined,
    onPressViewAll: () => undefined,
    titleColor: "#222222",
    viewAllColor: "#333333",
    viewAllBorderColor: "#444444",
    viewAllBackgroundColor: "#EEEEEE",
    cardColor: "#FAFAFA",
    cardBorderColor: "#D6D4D4",
    cardTitleColor: "#555555",
    timerStripColor: "#A17266",
    timerTextColor: "#FFF8E1",
    favoriteColor: "#E91E63",
    favoriteBackgroundColor: "#FFFFFF",
    bellIcon: "alarm-outline",
    favoriteSavedIcon: "bookmark",
    favoriteNotSavedIcon: "bookmark-outline",
    cardWidth: 180,
    gap: 8,
    cardRadius: 8,
    headingSpacing: { paddingTop: 8, paddingBottom: 8 },
    cardRowSpacing: { paddingLeft: 20, paddingBottom: 4 },
  },

  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    lots: upcomingLots,
    onToggleFavorite: () => undefined,
    onPressViewAll: () => undefined,
    titleColor: "#12",
    viewAllColor: "grey-ish",
    viewAllBorderColor: "",
    viewAllBackgroundColor: "  ",
    cardColor: 7 as unknown as string,
    cardBorderColor: "colors.",
    cardTitleColor: "#12",
    timerStripColor: "gold-ish",
    timerTextColor: "",
    favoriteColor: "  ",
    favoriteBackgroundColor: "white-ish",
  },

  // What a bad publish could send: words where numbers and switches go, out-of-range numbers, broken
  // spacing, icons Ionicons doesn't have.
  badLiveLayerValues: {
    lots: upcomingLots,
    onToggleFavorite: () => undefined,
    cardWidth: "wide" as unknown as number,
    gap: -3,
    cardRadius: 99,
    maxLots: "many" as unknown as number,
    showBell: "no" as unknown as boolean,
    hide: "yes" as unknown as boolean,
    bellIcon: "constructor",
    favoriteNotSavedIcon: "not-an-icon",
    headingSpacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
    cardRowSpacing: { paddingLeft: "far" } as unknown as TSpacing,
  },
  outOfRange: { lots: manyLots(20), cardWidth: 999, maxLots: 1 },
  // What a bad screen value could send: lots that aren't lots, the same lot twice, favourites that aren't a list.
  badLots: {
    lots: [
      null,
      { productId: "" },
      { productId: 5 },
      { productId: "gid://shopify/Product/9001", title: 42, photoUrl: {}, startsAt: "noon" },
      { productId: "gid://shopify/Product/9001", title: "The same lot again" },
    ] as unknown as UpcomingAuctionLot[],
    favoriteIds: "gid://shopify/Product/9001" as unknown as string[],
    onToggleFavorite: () => undefined,
  },
  notAList: { lots: "lots" as unknown as UpcomingAuctionLot[], loading: "yes" as unknown as boolean },
} satisfies Record<string, UpcomingAuctionsRail01Props>;
