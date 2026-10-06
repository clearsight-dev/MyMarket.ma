import type { LiveFinalCountdown01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. Each test passes its own `closesAt`, relative to now. */
export const fixtures = {
  // Three seconds left of a round: inside the last five, so the digit shows.
  lastSeconds: { closesAt: Date.now() + 2_500 },
  // A minute left: nothing yet.
  aMinuteLeft: { closesAt: Date.now() + 60_000 },
  // The clock has run out: nothing.
  runOut: { closesAt: Date.now() - 500 },
  // No round open.
  hidden: { visible: false, closesAt: Date.now() + 2_500 },
  noRound: { closesAt: null },
  // The PM counts only the last 3, in gold.
  restyled: { closesAt: Date.now() + 2_500, seconds: 3, color: "#F8DF7A" },
  // What a bad publish could send: words where numbers go, a colour that isn't one.
  badLiveLayerValues: { closesAt: Date.now() + 2_500, seconds: "lots" as unknown as number, color: 4 as unknown as string },
  outOfRange: { closesAt: Date.now() + 2_500, seconds: 99 },
} satisfies Record<string, LiveFinalCountdown01Props>;
