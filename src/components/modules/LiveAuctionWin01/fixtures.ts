import type { LiveAuctionWin01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // Someone else won the lot.
  someoneWon: { winner: { key: "104|Jane|45", name: "Jane", amount: "$45.00", isYou: false } },
  // The shopper won it.
  youWon: { winner: { key: "104|Jess|60", name: "Jess", amount: "$60.00", isYou: true } },
  // No hammer, or it has played.
  nothing: { winner: null },
  /** The shopper won, with the phone's taps turned off in the Live Layer. */
  youWonNoHaptics: { winner: { key: "104|Jess|60", name: "Jess", amount: "$60.00", isYou: true }, withHaptics: false },
  relabelled: {
    winner: { key: "104|Jane|45", name: "Jane", amount: "$45.00", isYou: false },
    wonLabel: "takes it home for",
    youLabel: "Yay, you",
    announcement: "{name} {wonLabel} {amount}!",
    ringColor: "#C0C0C0",
    captionColor: "#FFC107",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: { winner: { key: "104|Jess|60", name: "Jess", amount: "$60.00", isYou: true }, wonLabel: "", youLabel: "", announcement: "" },
  // What a bad publish could send.
  badLiveLayerValues: {
    winner: { key: "104|Jane|45", name: "Jane", amount: "$45.00", isYou: false },
    wonLabel: 3 as unknown as string,
    ringColor: false as unknown as string,
    discColor: 7 as unknown as string,
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a name cut short.
  badColours: {
    winner: { key: "104|Jane|45", name: "Jane", amount: "$45.00", isYou: false },
    ringColor: "#12",
    discColor: "white-ish",
    initialColor: "  ",
    captionColor: "colors.",
  },
} satisfies Record<string, LiveAuctionWin01Props>;
