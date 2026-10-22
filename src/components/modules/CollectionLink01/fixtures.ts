import type { TSpacing, TTypography } from "@tiledev/types";
import type { CollectionLink01Props } from "./index";

const newArrivals = { title: "New Arrivals", collectionHandle: "new-arrivals" };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  newArrivals,
  handleWithSpacesAround: { title: "Dresses", collectionHandle: "  dresses  " },
  withArrow: { ...newArrivals, showChevron: true },
  noDivider: { ...newArrivals, showDivider: false },
  longTitle: { title: "Spring Linen Sets, Matching Separates and Every Weekend Piece Under $50", collectionHandle: "spring-linen-sets" },

  // The PM's line limit for the title: 1–3.
  oneLine: { ...newArrivals, titleMaxLines: 1 },
  threeLines: { ...newArrivals, titleMaxLines: 3 },
  threeLinesInWords: { ...newArrivals, titleMaxLines: "3" as unknown as number },

  // The PM's spacing box with only the top filled in.
  tighterTop: { ...newArrivals, spacing: { paddingTop: 8 } },

  // The PM's look: every colour, a background, and a bigger, bolder title.
  restyled: {
    ...newArrivals,
    showChevron: true,
    textColor: "#C2185B",
    chevronColor: "#1B5E20",
    dividerColor: "#D4A373",
    backgroundColor: "#FFF8E1",
    titleTypography: { fontSize: 22, fontWeight: "700" },
  },
  themeColours: { ...newArrivals, showChevron: true, textColor: "colors.primary", chevronColor: "#707070" },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number.
  badColours: { ...newArrivals, showChevron: true, textColor: "#12", chevronColor: "grey-ish", dividerColor: "  ", backgroundColor: 7 as unknown as string },

  // Nothing to show: no title, or no collection to open.
  noTitle: { title: "", collectionHandle: "new-arrivals" },
  noHandle: { title: "New Arrivals", collectionHandle: "" },
  blankHandle: { title: "New Arrivals", collectionHandle: "   " },
  handleNotText: { title: "New Arrivals", collectionHandle: 42 as unknown as string },

  // What a bad publish could send: words and out-of-range numbers for the line limit, words and
  // negatives in the spacing, and a word for the font size.
  lineLimitInWords: { ...newArrivals, titleMaxLines: "abc" as unknown as number },
  lineLimitZero: { ...newArrivals, titleMaxLines: 0 },
  lineLimitTooHigh: { ...newArrivals, titleMaxLines: 7 },
  badLiveLayerValues: {
    title: "Sale",
    collectionHandle: "sale",
    showChevron: true,
    titleMaxLines: "lots" as unknown as number,
    titleTypography: { fontSize: "huge" } as unknown as TTypography,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, CollectionLink01Props>;
