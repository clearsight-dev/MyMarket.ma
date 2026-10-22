import type { TSpacing } from "@tiledev/types";
import type { ReplayHeader01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  playing: { title: "09/10 - Thursday, Live Show", muted: false },
  muted: { title: "09/10 - Thursday, Live Show", muted: true },
  // The "no recording" state: nothing to silence or shrink, and no title to show. The cart stays.
  noRecording: { title: null, canMute: false, canPip: false },
  // A recording the gateway sent without a title.
  untitled: { title: "   " },
  extrasHidden: { title: "09/10 - Thursday, Live Show", showTitle: false, showMute: false },
  // The PM turned picture-in-picture and the cart off.
  pipAndCartHidden: { title: "09/10 - Thursday, Live Show", cartCount: 3, showPip: false, showCart: false },
  hidden: { visible: false, title: "09/10 - Thursday, Live Show" },
  // Three items in the cart: the badge says 3, and the button "Cart, 3".
  withCart: { title: "09/10 - Thursday, Live Show", cartCount: 3 },
  // More than 99: the badge says 99+, the button the real count.
  fullCart: { title: "09/10 - Thursday, Live Show", cartCount: 150 },
  relabelled: {
    title: "09/10 - Thursday, Live Show",
    cartCount: 2,
    closeLabel: "Leave the show",
    muteLabel: "Sound off",
    unmuteLabel: "Sound on",
    pipLabel: "Keep watching small",
    cartLabel: "Bag",
    closeIcon: "chevron-down",
    pipIcon: "albums-outline",
    cartIcon: "bag-outline",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    title: "09/10 - Thursday, Live Show",
    cartCount: 2,
    closeLabel: "",
    muteLabel: "",
    unmuteLabel: "",
    pipLabel: "",
    cartLabel: "",
    closeIcon: "",
    pipIcon: "",
    cartIcon: "",
  },
  restyled: {
    title: "09/10 - Thursday, Live Show",
    cartCount: 4,
    buttonColor: "colors.primary",
    iconColor: "#FFF8E1",
    titleColor: "#FFF8E1",
    badgeColor: "#2E7D32",
    badgeTextColor: "colors.background",
    buttonSize: 44,
    spacing: { paddingTop: 16, paddingLeft: 20 } as TSpacing,
  },
  // What a bad publish could send: words where numbers go, numbers out of range, icons the app can't draw.
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    title: "09/10 - Thursday, Live Show",
    cartCount: 5,
    buttonColor: "#12",
    iconColor: "white-ish",
    titleColor: "  ",
    badgeColor: 7 as unknown as string,
    badgeTextColor: "colors.",
  },
  badLiveLayerValues: {
    title: "09/10 - Thursday, Live Show",
    cartCount: 5,
    buttonSize: "big" as unknown as number,
    closeIcon: "not-an-icon",
    // A name every object has, which isn't an icon.
    pipIcon: "constructor",
    cartIcon: 42 as unknown as string,
    buttonColor: 7 as unknown as string,
    badgeColor: "",
    badgeTextColor: false as unknown as string,
    showPip: "yes" as unknown as boolean,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  // A count that isn't one (a bad value from the screen): no badge.
  badCount: { title: "09/10 - Thursday, Live Show", cartCount: Number.NaN },
  buttonTooBig: { title: "09/10 - Thursday, Live Show", buttonSize: 400 },
} satisfies Record<string, ReplayHeader01Props>;
