import type { TSpacing } from "@tiledev/types";
import type { LiveCartChip, LiveCartChips01Props } from "./index";

const withLot: LiveCartChip = { id: "cart-1", name: "Jane", productTitle: "Brushed Knit Cardigan", lotNumber: "104" };
const named: LiveCartChip = { id: "cart-2", name: "Jane", productTitle: "Everyday Crew Tee", lotNumber: null };
const nameless: LiveCartChip = { id: "cart-3", name: null, productTitle: "Ribbed Midi Skirt", lotNumber: null };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  adds: { chips: [withLot, named, nameless] },
  nothingAdded: { chips: [] },
  hidden: { visible: false, chips: [named] },
  relabelled: {
    chips: [withLot, named, nameless],
    addedWithLotLabel: "Lot {lotNumber} in a cart",
    namedAddedLabel: "{name} grabbed",
    addedLabel: "Someone grabbed",
    cartIcon: "bag-handle",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: { chips: [withLot, named, nameless], addedWithLotLabel: "", namedAddedLabel: "", addedLabel: "", cartIcon: "" },
  restyled: {
    chips: [named],
    chipColor: "colors.primary",
    textColor: "colors.onPrimary",
    titleColor: "#F5C451",
    spacing: { paddingLeft: 20, marginBottom: 4 } as TSpacing,
  },
  // What a bad publish could send: a number where a colour goes, an icon the app can't draw, a broken spacing.
  badLiveLayerValues: {
    chips: [named],
    chipColor: 4 as unknown as string,
    cartIcon: "not-an-icon",
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank.
  badColours: { chips: [named], chipColor: "#12", textColor: "white-ish", titleColor: "  " },
} satisfies Record<string, LiveCartChips01Props>;
