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
    clockColor: "colors.surface",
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
} satisfies Record<string, LiveHeader01Props>;
