import type { TSpacing } from "@tiledev/types";
import type { ListHeader01Props } from "./index";

const PAST_SHOWS_LINE = "Watch a sale back and shop everything the host held up.";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  withCount: { title: "Favorites", countLabel: "{count} saved", count: 3 },
  countOfZero: { title: "Favorites", countLabel: "{count} saved", count: 0 },
  countNotKnownYet: { title: "Favorites", countLabel: "{count} saved", count: null },
  countHidden: { title: "Waitlist", countLabel: "{count} waiting", count: 2, showCount: false },
  countOnly: { title: "", countLabel: "{count} saved", count: 5 },
  nothingToShow: { title: "", count: null },
  // What a bad publish could send: text and negatives where the spacing takes numbers.
  badSpacing: {
    title: "Favorites",
    count: 1,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "8" } as unknown as TSpacing,
  },

  // A line under the title (the Live tab's "Shop Past lives").
  withSubtitle: { title: "Shop Past lives", subtitle: PAST_SHOWS_LINE },
  subtitleRestyled: {
    title: "Shop Past lives",
    subtitle: PAST_SHOWS_LINE,
    subtitleColor: "#5D4037",
    subtitleTypography: { fontSize: 15, fontWeight: "600" },
  },
  subtitleOnly: { title: "", subtitle: PAST_SHOWS_LINE },
  // A subtitle the PM cleared, and one that is only spaces: no line.
  subtitleCleared: { title: "Shop Past lives", subtitle: "" },
  subtitleBlank: { title: "Shop Past lives", subtitle: "   " },
  // What a bad publish could send where the line takes words.
  subtitleNotWords: { title: "Shop Past lives", subtitle: 42 as unknown as string },
  // More space between the title and the line, and what a bad publish could send there.
  subtitleSpaced: { title: "Shop Past lives", subtitle: PAST_SHOWS_LINE, subtitleGap: 10.5 },
  subtitleGapNotANumber: { title: "Shop Past lives", subtitle: PAST_SHOWS_LINE, subtitleGap: "wide" as unknown as number },
  subtitleGapTooLarge: { title: "Shop Past lives", subtitle: PAST_SHOWS_LINE, subtitleGap: 40 },
  // The PM's colours: the six theme colours, and colours written out.
  ownColours: {
    title: "Favorites",
    countLabel: "{count} saved",
    count: 3,
    subtitle: PAST_SHOWS_LINE,
    titleColor: "colors.primary",
    countColor: "colors.accent",
    subtitleColor: "rgba(0,0,0,0.5)",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a number.
  badColours: {
    title: "Favorites",
    countLabel: "{count} saved",
    count: 3,
    subtitle: PAST_SHOWS_LINE,
    titleColor: "#12",
    countColor: "grey-ish",
    subtitleColor: 7 as unknown as string,
  },
  // The screen hides it (e.g. "Live now" with no show on air).
  hiddenByScreen: { visible: false, title: "Live now", subtitle: PAST_SHOWS_LINE, count: 1 },
} satisfies Record<string, ListHeader01Props>;
