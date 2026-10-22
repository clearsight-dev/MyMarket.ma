import type { LiveBiddingWar01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // A late bid has just pushed the deadline out.
  warStarts: { active: true },
  // No war, or this round's has played.
  quiet: { active: false },
  /** The Live Layer turned the phone's taps off. */
  noHaptics: { active: true, withHaptics: false },
  relabelled: { active: true, title: "PRICE WAR", subtitle: "GO GO GO!", announcement: "{title}! {subtitle}", titleColor: "#FFC107", subtitleColor: "colors.primary" },
  // Every word field cleared: each falls back to its default.
  wordsCleared: { active: true, title: "", subtitle: "", announcement: "" },
  // What a bad publish could send: numbers where words go, colours that aren't colours.
  badLiveLayerValues: { active: true, title: 4 as unknown as string, titleColor: false as unknown as string, subtitleColor: 9 as unknown as string },
  // What a bad publish could send to the colours: a hex cut short, words.
  badColours: { active: true, titleColor: "#12", subtitleColor: "gold-ish" },
} satisfies Record<string, LiveBiddingWar01Props>;
