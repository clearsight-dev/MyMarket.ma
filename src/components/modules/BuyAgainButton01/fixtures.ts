import type { TSpacing } from "@tiledev/types";
import type { BuyAgainButton01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  ready: {},
  // The screen is adding the order's items.
  busy: { busy: true },
  // An order with no lines: nothing to add.
  disabled: { disabled: true },
  // The order isn't loaded yet.
  hidden: { hidden: true },
  relabelled: { label: "Reorder", busyLabel: "Putting it back in your bag" },
  wordsCleared: { label: "", busyLabel: "" },
  // Pinned under the page, on a phone with a home indicator.
  pinned: { bottomInset: 34 },
  // Production's pill, placed by the alignment (which a full-width button ignores).
  pill: { fullWidth: false },
  centred: { fullWidth: false, align: "center" },
  leftAligned: { fullWidth: false, align: "left" },
  alignedButFullWidth: { align: "left" },
  pmLook: {
    barColor: "#0a0a0a",
    barBorderColor: "#0b0b0b",
    buttonColor: "#111111",
    textColor: "#222222",
    labelTypography: { fontSize: 14 },
    buttonRadius: 6,
    spacing: { marginTop: 8, paddingRight: 24, paddingBottom: 20 },
  },
  // The PM's colours as the theme's: the six names.
  themeColours: { barColor: "colors.background", barBorderColor: "colors.onBackground", buttonColor: "colors.accent", textColor: "colors.onAccent" },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number.
  badColours: { barColor: "#12", barBorderColor: "grey-ish", buttonColor: "  ", textColor: 7 as unknown as string },
  // What a bad publish could send: an alignment that doesn't exist, words and an out-of-range number
  // in the corner radius and the inset, a word for the switch, and words and negatives in the spacing.
  badLiveLayerValues: {
    fullWidth: false,
    align: "middle" as "left",
    buttonRadius: "round" as unknown as number,
    label: 9 as unknown as string,
    spacing: { paddingBottom: "lots", paddingLeft: -4, marginTop: "6" } as unknown as TSpacing,
    bottomInset: "tall" as unknown as number,
  },
  badSwitch: { fullWidth: "no" as unknown as boolean },
  tooTallInset: { bottomInset: 900 },
  tooRound: { buttonRadius: 500 },
} satisfies Record<string, BuyAgainButton01Props>;
