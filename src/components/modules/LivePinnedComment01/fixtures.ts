import type { TSpacing } from "@tiledev/types";
import type { LivePinnedComment01Props } from "./index";

const pin = { id: "pin-1", text: "Use code LIVE10 for 10% off everything tonight" };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  pinned: { pinnedComment: pin },
  // A pin longer than two lines: cut on screen, read whole.
  long: { pinnedComment: { id: "pin-2", text: `${"Free shipping over $50 on every order placed during the show. ".repeat(4)}Ends at midnight.` } },
  // Nothing pinned, unpinned, or the show has ended (the SDK drops it): nothing.
  nothingPinned: { pinnedComment: null },
  blank: { pinnedComment: { id: "pin-3", text: "   " } },
  hidden: { visible: false, pinnedComment: pin },
  noIcon: { pinnedComment: pin, showIcon: false },
  relabelled: { pinnedComment: pin, pinnedLabel: "From the host" },
  wordsCleared: { pinnedComment: pin, pinnedLabel: "" },
  restyled: {
    pinnedComment: pin,
    backgroundColor: "colors.primary",
    textColor: "#FFF8E1",
    iconColor: "colors.accent",
    spacing: { marginLeft: 20, marginBottom: 6 } as TSpacing,
  },
  // What a bad publish could send: numbers where colours go, a broken spacing.
  badLiveLayerValues: {
    pinnedComment: pin,
    backgroundColor: 4 as unknown as string,
    textColor: "",
    spacing: { marginLeft: "far", marginRight: -1 } as unknown as TSpacing,
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank.
  badColours: { pinnedComment: pin, backgroundColor: "#12", textColor: "cream-ish", iconColor: "  " },
} satisfies Record<string, LivePinnedComment01Props>;
