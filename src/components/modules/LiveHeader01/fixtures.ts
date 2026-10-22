import type { TSpacing } from "@tiledev/types";
import type { LiveHeader01Props } from "./index";

/** 12 minutes 23 seconds in. */
export const TWELVE_MINUTES = (12 * 60 + 23) * 1000;
/** Over an hour: 2:05:09. */
export const TWO_HOURS = (2 * 3600 + 5 * 60 + 9) * 1000;
/** The reference screenshot's clock: 3:21:28. */
export const THREE_HOURS = (3 * 3600 + 21 * 60 + 28) * 1000;
/** The widest clock: 12:34:56. */
export const TWELVE_HOURS = (12 * 3600 + 34 * 60 + 56) * 1000;

/**
 * When a show started that has been on this long: the header's `startedAt`, on the phone's clock. The
 * fixtures take it as the file loads; a test that reads the clock's exact second passes a fresh one.
 */
export const startedAgo = (onFor: number) => Date.now() - onFor;

export const MINUTE = 60 * 1000;
/** 8 minutes 48 seconds left: the hold timer in old Amore's screenshot (ENG-691, 2026-09-17). */
export const EIGHT_MINUTES = 8 * MINUTE + 48 * 1000;

/**
 * When a hold ends that has this long to go: one of the header's `holdEndTimes`, on the phone's clock.
 * Taken as the file loads, as `startedAgo`; a test that reads the timer's exact second passes a fresh one.
 */
export const holdEndsIn = (timeLeft: number) => Date.now() + timeLeft;

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  playing: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 48, backShrinks: true },
  muted: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 48, muted: true, backShrinks: true },
  // Joining the room: nothing to shrink yet, so back closes; no viewer count or start time yet.
  connecting: { startedAt: null, viewerCount: null, canPip: false },
  // The show is over: no LIVE pill, clock or count; nothing to silence or shrink; back closes.
  ended: { ended: true, startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 48, canMute: false, canPip: false, cartCount: 2 },
  // Over an hour, and a big audience.
  longShow: { startedAt: startedAgo(TWO_HOURS), viewerCount: 1240, backShrinks: true },
  hugeAudience: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 1_500_000, backShrinks: true },
  withCart: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 48, cartCount: 3, backShrinks: true },
  fullCart: { startedAt: startedAgo(TWELVE_MINUTES), cartCount: 150, backShrinks: true },
  extrasHidden: {
    startedAt: startedAgo(TWELVE_MINUTES),
    viewerCount: 48,
    cartCount: 3,
    showLiveBadge: false,
    showClock: false,
    showViewerCount: false,
    showMute: false,
    showPip: false,
    showCart: false,
  },
  hidden: { visible: false, startedAt: startedAgo(TWELVE_MINUTES) },
  relabelled: {
    startedAt: startedAgo(TWELVE_MINUTES),
    viewerCount: 1240,
    cartCount: 2,
    backShrinks: true,
    liveLabel: "ON AIR",
    thousandsSuffix: "K",
    shrinkLabel: "Keep watching small",
    closeLabel: "Leave the show",
    muteLabel: "Sound off",
    unmuteLabel: "Sound on",
    pipLabel: "Mini player",
    cartLabel: "Bag",
    watchingLabel: "{count} people watching",
    clockLabel: "On air for {time}",
    backIcon: "chevron-down",
    pipIcon: "albums-outline",
    cartIcon: "bag-outline",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    startedAt: startedAgo(TWELVE_MINUTES),
    viewerCount: 1240,
    cartCount: 2,
    backShrinks: true,
    liveLabel: "",
    thousandsSuffix: "",
    millionsSuffix: "",
    shrinkLabel: "",
    closeLabel: "",
    muteLabel: "",
    unmuteLabel: "",
    pipLabel: " ",
    cartLabel: "",
    watchingLabel: "",
    clockLabel: "",
    backIcon: "",
    pipIcon: "",
    cartIcon: "",
  },
  restyled: {
    startedAt: startedAgo(TWELVE_MINUTES),
    viewerCount: 48,
    cartCount: 4,
    backShrinks: true,
    buttonColor: "colors.primary",
    iconColor: "#FFF8E1",
    liveColor: "#B3261E",
    clockColor: "#F1F1F1",
    clockTextColor: "#2E7D32",
    pillColor: "#00000099",
    pillTextColor: "#FFF8E1",
    cartColor: "colors.primary",
    cartIconColor: "#FFF8E1",
    badgeColor: "#2E7D32",
    badgeTextColor: "colors.background",
    buttonSize: 36,
    cartSize: 44,
    spacing: { paddingTop: 16, paddingLeft: 20 } as TSpacing,
  },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    startedAt: startedAgo(TWELVE_MINUTES),
    viewerCount: 48,
    cartCount: 5,
    backShrinks: true,
    buttonColor: "#12",
    iconColor: "white-ish",
    liveColor: "",
    pillColor: "  ",
    pillTextColor: 7 as unknown as string,
    clockColor: "colors.",
    clockTextColor: "#12",
    cartColor: "white-ish",
    cartIconColor: "",
    badgeColor: "  ",
    badgeTextColor: "colors.",
    holdTimerColor: "#12",
    holdTimerTextColor: "white-ish",
  },
  // What a bad publish could send: words where numbers go, numbers out of range, icons the app can't draw.
  badLiveLayerValues: {
    startedAt: startedAgo(TWELVE_MINUTES),
    viewerCount: 48,
    cartCount: 5,
    backShrinks: true,
    buttonSize: "big" as unknown as number,
    cartSize: "" as unknown as number,
    backIcon: "not-an-icon",
    // A name every object has, which isn't an icon.
    pipIcon: "constructor",
    cartIcon: 42 as unknown as string,
    buttonColor: 7 as unknown as string,
    liveColor: "",
    clockColor: 3 as unknown as string,
    pillTextColor: false as unknown as string,
    badgeColor: "",
    showPip: "yes" as unknown as boolean,
    liveLabel: 9 as unknown as string,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  // What a bad screen value could send: counts and a start time that aren't numbers.
  badCounts: { startedAt: Number.NaN, viewerCount: Number.NaN, cartCount: Number.NaN, backShrinks: true },
  buttonTooBig: { startedAt: startedAgo(TWELVE_MINUTES), buttonSize: 400, cartSize: 400 },
  // Below the smallest buttons the PM can choose: held to 26 and 30, still 44 to a finger with their reach.
  buttonTooSmall: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 48, cartCount: 1, backShrinks: true, buttonSize: 4, cartSize: 4 },

  // The reference screenshot on the Head of Engineering's iPhone 14 (390 points wide), 2026-10-05:
  // every piece on, 3:21:28 in, 16 watching, one item in the cart. One row.
  onTheIPhone: { startedAt: startedAgo(THREE_HOURS), viewerCount: 16, cartCount: 1, backShrinks: true },
  // The widest it gets: a PM's long LIVE word, hours on the clock, a huge audience, the largest buttons,
  // a full cart.
  widest: {
    startedAt: startedAgo(TWELVE_HOURS),
    viewerCount: 1_500_000,
    cartCount: 150,
    backShrinks: true,
    liveLabel: "LIVE AUCTION",
    buttonSize: 40,
    cartSize: 48,
  },
  // A PM's clock alone (no LIVE word), and LIVE alone (no clock).
  clockOnly: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 48, showLiveBadge: false },
  liveOnly: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 48, showClock: false },
  // An auction show with words beside back, its own LIVE words, square pills with no dot and no clock,
  // the buttons off and the pills at the right end.
  backWordsAndPillsRight: {
    startedAt: startedAgo(TWELVE_MINUTES),
    viewerCount: 48,
    isAuction: true,
    backShrinks: true,
    backText: "Back",
    backTextTypography: { fontSize: 15 },
    auctionLiveLabel: "LIVE AUCTION",
    showLiveDot: false,
    pillRadius: 4,
    showClock: false,
    showMute: false,
    showPip: false,
    showCart: false,
    statusPlacement: "right",
  },
  // The pills asked for at the right with the cart still on: they stay beside back.
  pillsRightWithTheCart: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 48, showMute: false, showPip: false, statusPlacement: "right" },
  // The auction words on a show that isn't an auction, and an auction show without them: LIVE either way.
  auctionWordsOrdinaryShow: { startedAt: startedAgo(TWELVE_MINUTES), auctionLiveLabel: "LIVE AUCTION" },
  auctionShowWithoutItsWords: { startedAt: startedAgo(TWELVE_MINUTES), isAuction: true, auctionLiveLabel: " " },
  // What a bad publish could send for these: corners out of range or not a number, an unknown place, words for a switch.
  badPillValues: {
    startedAt: startedAgo(TWELVE_MINUTES),
    viewerCount: 48,
    pillRadius: 40,
    statusPlacement: "middle" as "left",
    showLiveDot: "no" as unknown as boolean,
    backText: 7 as unknown as string,
    showMute: false,
    showPip: false,
    showCart: false,
  },
  pillCornersNotANumber: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 48, pillRadius: "square" as unknown as number },
  // Every pill switched off but the buttons on: back sits beside sound.
  pillsOff: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 48, cartCount: 1, backShrinks: true, showLiveBadge: false, showClock: false, showViewerCount: false },

  // The cart hold's timer (ENG-691). Old Amore's screenshot: 8:48 under a cart with one item, 20 watching.
  holdTimer: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 20, cartCount: 1, backShrinks: true, holdEndTimes: [holdEndsIn(EIGHT_MINUTES)] },
  // Two held lines: the timer is the soonest's.
  holdTimerTwoHolds: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 20, cartCount: 2, backShrinks: true, holdEndTimes: [holdEndsIn(25 * MINUTE), holdEndsIn(4 * MINUTE)] },
  // Every hold more than 10 minutes away: no timer yet.
  holdTimerNotYet: { startedAt: startedAgo(TWELVE_MINUTES), viewerCount: 20, cartCount: 1, backShrinks: true, holdEndTimes: [holdEndsIn(25 * MINUTE)] },
  // The show has ended: the cart stays, and so does its timer.
  holdTimerShowEnded: { ended: true, startedAt: startedAgo(TWELVE_MINUTES), canMute: false, canPip: false, cartCount: 1, holdEndTimes: [holdEndsIn(EIGHT_MINUTES)] },
  // The PM's switch off, and the cart button off: no timer either way.
  holdTimerSwitchedOff: { startedAt: startedAgo(TWELVE_MINUTES), cartCount: 1, backShrinks: true, holdEndTimes: [holdEndsIn(EIGHT_MINUTES)], showHoldTimer: false },
  holdTimerWithoutTheCart: { startedAt: startedAgo(TWELVE_MINUTES), cartCount: 1, backShrinks: true, holdEndTimes: [holdEndsIn(EIGHT_MINUTES)], showCart: false },
  // The PM's look: shown from 20 minutes, a red pill, bigger words, square corners, its own screen-reader words.
  holdTimerRestyled: {
    startedAt: startedAgo(TWELVE_MINUTES),
    cartCount: 1,
    backShrinks: true,
    holdEndTimes: [holdEndsIn(15 * MINUTE)],
    holdTimerMinutes: 20,
    holdTimerColor: "#B3261E",
    holdTimerTextColor: "colors.onPrimary",
    holdTimerTypography: { fontSize: 14 },
    holdTimerLabel: "Your items are kept for {time}",
    pillRadius: 4,
    cartSize: 44,
  },
  // What a bad publish could send: words for the minutes, a colour that isn't one, words that aren't
  // words, a switch that isn't one (it stays on); and from a bad screen value, ends that aren't times.
  holdTimerBadValues: {
    startedAt: startedAgo(TWELVE_MINUTES),
    cartCount: 1,
    backShrinks: true,
    holdEndTimes: [Number.NaN, "soon" as unknown as number, null as unknown as number, holdEndsIn(EIGHT_MINUTES)],
    holdTimerMinutes: "ten" as unknown as number,
    holdTimerColor: 5 as unknown as string,
    holdTimerTextColor: "",
    holdTimerLabel: 7 as unknown as string,
    showHoldTimer: "no" as unknown as boolean,
  },
  // A negative number of minutes: held to the smallest, 1.
  holdTimerNegativeMinutes: { startedAt: startedAgo(TWELVE_MINUTES), cartCount: 1, backShrinks: true, holdEndTimes: [holdEndsIn(5 * MINUTE)], holdTimerMinutes: -5 },
  // Not a list at all.
  holdTimerEndsNotAList: { startedAt: startedAgo(TWELVE_MINUTES), cartCount: 1, backShrinks: true, holdEndTimes: holdEndsIn(EIGHT_MINUTES) as unknown as number[] },
} satisfies Record<string, LiveHeader01Props>;
