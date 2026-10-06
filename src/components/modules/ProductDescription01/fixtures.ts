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
  oneParagraph: { blocks: [paragraph("Hand-poured soy candle in a reusable amber jar.")] },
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
} satisfies Record<string, ProductDescription01Props>;
