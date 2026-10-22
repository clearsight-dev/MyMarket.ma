import type { TSpacing } from "@tiledev/types";
import type { LiveSoldChip, LiveSoldChips01Props } from "./index";

const withLot: LiveSoldChip = { id: "sold-1", quantity: 1, productName: "Brushed Knit Cardigan", lotNumber: "104" };
const withoutLot: LiveSoldChip = { id: "sold-2", quantity: 2, productName: "Everyday Crew Tee", lotNumber: null };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  sales: { chips: [withLot, withoutLot] },
  nothingSold: { chips: [] },
  hidden: { visible: false, chips: [withLot] },
  relabelled: { chips: [withLot, withoutLot], soldWithLotLabel: "Lot {lotNumber} is gone", countLabel: "{quantity}× sold" },
  // Every word field cleared: each falls back to its default.
  wordsCleared: { chips: [withLot, withoutLot], soldWithLotLabel: "", countLabel: "" },
  restyled: {
    chips: [withLot, withoutLot],
    chipColor: "colors.primary",
    textColor: "colors.onPrimary",
    countColor: "#F599B3",
    spacing: { paddingLeft: 20, marginBottom: 4 } as TSpacing,
  },
  // What a bad publish could send: a number where a colour goes, a broken spacing.
  badLiveLayerValues: {
    chips: [withLot],
    chipColor: 4 as unknown as string,
    soldWithLotLabel: 9 as unknown as string,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank.
  badColours: { chips: [withLot, withoutLot], chipColor: "#12", textColor: "white-ish", countColor: "  " },
} satisfies Record<string, LiveSoldChips01Props>;
