import type { SilentAuctionRound, SilentAuctionRoundLot } from "@tiledev/sdk-apptile-live-selling";
import type { TSpacing } from "@tiledev/types";
import type { SilentAuctionBanner01Props, SilentAuctionBannerRound } from "./index";

/**
 * When these fixtures were made. Start times are counted from it, and the tests set the clock to it, so
 * "Tomorrow at 7:00 PM" stays tomorrow however long the tests take.
 */
export const FIXTURES_MADE_AT = Date.now();

/** A day `daysAway` from the fixtures' day, at `hour`:`minute` on the phone's clock. */
const dayAt = (daysAway: number, hour: number, minute = 0) => {
  const made = new Date(FIXTURES_MADE_AT);
  return new Date(made.getFullYear(), made.getMonth(), made.getDate() + daysAway, hour, minute).getTime();
};

/** Where bidding opens on each lot: one the store didn't price (null, or 0) has none, so the lowest is 10. */
const OPENING_BIDS = [15, 10, null, 25, 0, 20, 30, 12];

/** `count` lots as the rounds endpoint lists them (sdk-apptile-live-selling's `SilentAuctionRoundLot`). */
const lots = (count: number, { photos = true } = {}): SilentAuctionRoundLot[] =>
  Array.from({ length: count }, (_, index) => ({
    storeProductId: String(7000 + index),
    thumbnailUrl: photos ? `https://cdn.example.com/lots/lot-${index + 1}.jpg` : null,
    lotNumber: index + 1,
    startingBid: OPENING_BIDS[index % OPENING_BIDS.length],
    bidIncrement: 5,
    startsAt: null,
    endsAt: null,
  }));

/**
 * The round as `useSilentAuctionRounds().rounds` hands it over (sdk-apptile-live-selling's
 * `SilentAuctionRound`), with what a test says about it.
 */
const silentAuctionRound = (spec: Partial<SilentAuctionRound>): SilentAuctionRound => ({
  id: "round-301",
  name: "Fall Jewels",
  streamingId: null,
  status: "ACTIVE",
  startsAt: dayAt(-1, 19),
  endsAt: dayAt(2, 19),
  notification: { title: "Fall Jewel Auction", body: "Bid on 8 lots", thumbnailUrl: "https://cdn.example.com/rounds/fall-notice.jpg" },
  startNotification: { title: "Fall Jewels Start Soon", body: "Pre shop now", thumbnailUrl: "https://cdn.example.com/rounds/fall-start.jpg" },
  lots: lots(8),
  ...spec,
});

/** Bidding is open on eight lots: everything the card can show. */
const openRound = silentAuctionRound({});

/** The same round before it starts, tomorrow at 7 in the evening. */
const scheduledRound = silentAuctionRound({ status: "SCHEDULED", startsAt: dayAt(1, 19) });

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // Bidding is open.
  active: { round: openRound },
  activeWithPress: { round: openRound, onPress: () => undefined },
  // Before it starts: today, tomorrow and later.
  scheduledToday: { round: { ...scheduledRound, startsAt: dayAt(0, 19) }, onPress: () => undefined },
  scheduledTomorrow: { round: scheduledRound, onPress: () => undefined },
  scheduledTomorrowMorning: { round: { ...scheduledRound, startsAt: dayAt(1, 9, 5) } },
  scheduledLater: { round: { ...scheduledRound, startsAt: dayAt(4, 19, 30) } },
  // A scheduled round the service sent without a start time: the summary ends at the bids.
  scheduledNoStart: { round: { ...scheduledRound, startsAt: null } },
  // The rounds are being read: the screen has no round to pass yet.
  loading: { round: null },
  // No round is running.
  noRound: { round: null },
  hidden: { round: openRound, onPress: () => undefined, hide: true },
  // A round with no notices, name, lots or start: the fallback title on the plain card.
  bareRound: { round: silentAuctionRound({ name: null, notification: null, startNotification: null, lots: [], startsAt: null }) },
  // The title from the start notice, then from the round's name.
  startNoticeOnly: { round: silentAuctionRound({ notification: null }) },
  nameOnly: { round: silentAuctionRound({ notification: null, startNotification: { body: "Soon" } }) },
  oneLot: { round: silentAuctionRound({ lots: lots(1) }) },
  // No lot has an opening bid: no "bids from".
  unpricedLots: { round: silentAuctionRound({ lots: lots(3).map((lot) => ({ ...lot, startingBid: null })) }) },
  // No lot has a photo: no circles.
  noLotPhotos: { round: silentAuctionRound({ lots: lots(4, { photos: false }) }) },
  // Two lots: both photos fit, no "+N".
  allPhotosFit: { round: silentAuctionRound({ lots: lots(2) }) },
  euros: { round: openRound, currencyCode: "EUR" },

  // Every summary part, the pill and the photos turned off.
  extrasHidden: { round: openRound, onPress: () => undefined, showSummary: false, showButton: false, showLotPhotos: false },
  // The PM's words.
  relabelled: {
    round: scheduledRound,
    onPress: () => undefined,
    upcomingTagLabel: "SOON",
    preShopLabel: "Preview",
    lotsLabel: "{count} pieces",
    bidsFromLabel: "from {price}",
    summarySeparator: " | ",
    startsTomorrowLabel: "Opens tomorrow, {time}",
    amLabel: "am",
    pmLabel: "pm",
    cardAccessibilityLabel: "{title}, a silent auction",
  },
  relabelledOpen: { round: openRound, onPress: () => undefined, liveTagLabel: "OPEN", bidNowLabel: "Place a Bid", biddingOpenNudge: "bid before it closes" },
  // The PM's day and month names, and a later start's own template.
  relabelledDates: {
    round: { ...scheduledRound, startsAt: dayAt(4, 19, 30) },
    startsLaterLabel: "{weekday} {day} {month}, {time}",
    dayNames: "Su Mo Tu We Th Fr Sa",
    monthNames: "janv févr mars avr mai juin juil août sept oct nov déc",
  },
  // Every word field cleared: each falls back to its default, and a cleared nudge is none.
  wordsCleared: {
    round: { ...openRound, name: null, notification: null, startNotification: null },
    onPress: () => undefined,
    liveTagLabel: "",
    bidNowLabel: " ",
    titleFallback: "",
    lotsLabel: "",
    bidsFromLabel: "",
    biddingOpenNudge: " ",
    summarySeparator: "",
    cardAccessibilityLabel: "",
  },
  scheduledWordsCleared: {
    round: scheduledRound,
    onPress: () => undefined,
    upcomingTagLabel: "",
    preShopLabel: "",
    startsTomorrowLabel: "",
    amLabel: "",
    pmLabel: " ",
  },
  // Too few day or month names: the defaults.
  tooFewNames: { round: { ...scheduledRound, startsAt: dayAt(4, 19, 30) }, dayNames: "Mon Tue", monthNames: "Jan" },
  restyled: {
    round: openRound,
    onPress: () => undefined,
    liveTagColor: "#fb4f4f",
    tagTextColor: "#FFF8E1",
    liveTagIcon: "flash",
    posterTextColor: "#FAFAFA",
    buttonColor: "#111111",
    buttonTextColor: "#FAFAFA",
    lotPhotoRingColor: "#FFD700",
    cardRadius: 4,
    cardAspectRatio: 1.2,
  },
  // The words on each fill in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { moreLotsTextColor: "#101010" },
  restyledUpcoming: { round: scheduledRound, upcomingTagColor: "#2A6F97", upcomingTagIcon: "calendar-outline" },
  // The PM's colours as the theme's: an accent tag and ring, words in the page's ink.
  themeColours: {
    round: openRound,
    onPress: () => undefined,
    liveTagColor: "colors.accent",
    tagTextColor: "colors.onAccent",
    posterTextColor: "colors.onPrimary",
    buttonColor: "colors.primary",
    buttonTextColor: "colors.onPrimary",
    lotPhotoRingColor: "colors.accent",
    moreLotsTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    round: openRound,
    onPress: () => undefined,
    liveTagColor: "#12",
    tagTextColor: "cream-ish",
    posterTextColor: "",
    buttonColor: "  ",
    buttonTextColor: 7 as unknown as string,
    lotPhotoRingColor: "colors.",
    moreLotsTextColor: "white-ish",
  },
  badUpcomingColour: { round: scheduledRound, upcomingTagColor: "blue-ish" },
  twoPhotos: { round: openRound, maxLotPhotos: 2 },
  photosOutOfRange: { round: openRound, maxLotPhotos: 99 },

  // What a bad publish could send: words where numbers and switches go, out-of-range numbers, a broken
  // spacing, an icon Ionicons doesn't have.
  badLiveLayerValues: {
    round: openRound,
    onPress: () => undefined,
    cardRadius: "round" as unknown as number,
    cardAspectRatio: "tall" as unknown as number,
    maxLotPhotos: "many" as unknown as number,
    showSummary: "no" as unknown as boolean,
    hide: "yes" as unknown as boolean,
    liveTagIcon: "constructor",
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  outOfRange: { round: openRound, cardRadius: 99, cardAspectRatio: 9 },
  // What a bad record could send: none of the round's fields is the right shape.
  badRoundFields: {
    round: {
      name: 42,
      status: 7,
      startsAt: "noon",
      notification: "Fall",
      startNotification: { title: 9, thumbnailUrl: {} },
      lots: [null, { thumbnailUrl: 5, startingBid: "ten" }, { thumbnailUrl: "", startingBid: Number.NaN }],
    } as unknown as SilentAuctionBannerRound,
  },
  badScheduledFields: { round: { ...scheduledRound, startsAt: Number.NaN, lots: { length: -3 } } as unknown as SilentAuctionBannerRound },
  notARound: { round: "round" as unknown as SilentAuctionBannerRound },
} satisfies Record<string, SilentAuctionBanner01Props>;
