import type { PageAccordion01Props, PageBlock } from "./index";

/** A page as the screen's blocks give it: a paragraph with a bold label, and a picture (placeholder words). */
const blocks: PageBlock[] = [
  { kind: "text", block: { spans: [{ text: "Heading", bold: true }, { text: " A paragraph of the page.", bold: false }], bullet: false } },
  { kind: "image", url: "https://cdn.example.com/page.jpg", alt: "A picture of the page" },
];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  closed: { title: "Section", blocks },
  startsOpen: { title: "Section", blocks, startsOpen: true },
  noTitle: { title: "", blocks },
  nothingToShow: { title: "Section", blocks: [] },
  hidden: { title: "Section", blocks, hide: true },
} satisfies Record<string, PageAccordion01Props>;
