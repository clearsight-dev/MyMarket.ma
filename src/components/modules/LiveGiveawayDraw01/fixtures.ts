import type { LiveGiveawayDraw, LiveGiveawayDraw01Props } from "./index";

/** A draw as the SDK latches it: the winner from `giveaway_end`, the entrants from the show's record. */
export const draw: LiveGiveawayDraw = {
  winnerName: "Mei Lin",
  entrantNames: ["Ana Ruiz", "Mei Lin", "Tom Reyes", "Jordan Lee", "Sam Okafor", "Lena Vogel"],
};

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  drawn: { draw },
  // The shopper watching is the winner.
  won: { draw, isWinner: true },
  // The record had no names in time (or only the winner's): the winner shows at once, no roll.
  noRoster: { draw: { winnerName: "Mei Lin", entrantNames: [] } },
  onlyTheWinner: { draw: { winnerName: "Mei Lin", entrantNames: ["Mei Lin"] } },
  // A very busy giveaway: the strip is capped.
  crowded: { draw: { winnerName: "Entrant 7", entrantNames: Array.from({ length: 500 }, (_, index) => `Entrant ${index}`) } },
  // Nothing drawn, or the screen hides it (the show isn't on air).
  nothing: { draw: null },
  /** The shopper won, with the phone's taps turned off in the Live Layer. */
  wonNoHaptics: { draw, isWinner: true, withHaptics: false },
  hidden: { visible: false, draw },
  noConfetti: { draw, showConfetti: false },
  relabelled: { draw, isWinner: false, selectingLabel: "Picking…", congratsLabel: "Well done", youWonLabel: "That's you!", wonLabel: "takes it home", confettiCount: 10 },
  relabelledWinner: { draw, isWinner: true, youWonLabel: "That's you!" },
  wordsCleared: { draw, selectingLabel: "", congratsLabel: "", youWonLabel: "", wonLabel: "" },
  restyled: { draw, cardColor: "#1C1714", nameColor: "#FFF8E1", headerColor: "colors.accent" },
  // What a bad publish could send: numbers where words and colours go, a count out of range.
  badLiveLayerValues: {
    draw,
    selectingLabel: 3 as unknown as string,
    cardColor: 9 as unknown as string,
    nameColor: "",
    confettiCount: 500,
    showConfetti: "yes" as unknown as boolean,
  },
  confettiAsWords: { draw, confettiCount: "lots" as unknown as number },
  // What a bad publish could send to the colours: a hex cut short, words, a blank.
  badColours: { draw, cardColor: "#12", nameColor: "cream-ish", headerColor: "  " },
} satisfies Record<string, LiveGiveawayDraw01Props>;
