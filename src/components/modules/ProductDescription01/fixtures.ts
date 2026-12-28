import type { DescriptionBlock } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { ProductDescription01Props } from "./index";

/** A run of text: plain, or `{ bold: "Details: " }`. */
type Run = string | { bold: string };

/** A paragraph as `parseDescriptionHtml` gives it: its runs, each bold or not. */
function paragraph(...runs: Run[]): DescriptionBlock {
  return { bullet: false, spans: runs.map((run) => (typeof run === "string" ? { text: run, bold: false } : { text: run.bold, bold: true })) };
}

function bullet(...runs: Run[]): DescriptionBlock {
  return { ...paragraph(...runs), bullet: true };
}

/** The Linen Shirt Dress's description: an intro, a bold-labelled paragraph and two bullets. */
const linenDress = [
  paragraph("Our bestselling shirt dress, cut for an easy fit."),
  paragraph({ bold: "Details: " }, "100% European linen, mother-of-pearl buttons."),
  bullet({ bold: "Fit: " }, "True to size; the model wears a small."),
  bullet("Machine wash cold, line dry."),
];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  paragraphsAndBullets: { blocks: linenDress },
  oneParagraph: { blocks: [paragraph("Hand-poured soy candle in a reusable glass jar.")] },
  ownBullet: { blocks: linenDress, bulletGlyph: "–" },
  // A product without a description.
  noDescription: { blocks: [] },
  // What a bad publish could send: a word for the gap, and text and negatives where the spacing takes numbers.
  badLiveLayerValues: {
    blocks: linenDress,
    blockGap: "wide" as unknown as TNumber,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "8" } as unknown as TSpacing,
  },
  // ...and a gap past the slider's end.
  badGapTooWide: { blocks: linenDress, blockGap: 99 },

  // The accordion: a closed row that opens to the description.
  accordion: { blocks: linenDress, layout: "accordion" },
  // The PM's own words, icon and line colour.
  accordionOwnLook: {
    blocks: linenDress,
    layout: "accordion",
    accordionTitle: "Details",
    accordionIcon: "information-circle-outline",
    dividerColor: "#E8E8E8",
  },
  accordionNoIcon: { blocks: linenDress, layout: "accordion", showAccordionIcon: false },
  // The PM has it start open: the description shown when the page opens.
  accordionStartsOpen: { blocks: linenDress, layout: "accordion", accordionStartsOpen: true },
  // A PM who emptied the title: the row keeps its name.
  accordionEmptiedTitle: { blocks: linenDress, layout: "accordion", accordionTitle: "" },
  accordionNoDescription: { blocks: [], layout: "accordion" },
  // What a bad publish could send: a layout the tile doesn't have, and an icon the app can't draw.
  badLayout: { blocks: linenDress, layout: "folded" as "open" },
  badAccordionIcon: { blocks: linenDress, layout: "accordion", accordionIcon: "not-an-icon" },
  // ...and words for the start-open switch, which keep it closed.
  badStartsOpen: { blocks: linenDress, layout: "accordion", accordionStartsOpen: "yes" as unknown as boolean },
  // The PM's colours: the line in one of the theme's six, the words written out.
  ownColours: { blocks: linenDress, layout: "accordion", textColor: "#5D4037", dividerColor: "colors.primary" },
  // What a bad publish could send to the colours: a hex cut short, words.
  badColours: { blocks: linenDress, layout: "accordion", textColor: "#12", dividerColor: "grey-ish" },
} satisfies Record<string, ProductDescription01Props>;
