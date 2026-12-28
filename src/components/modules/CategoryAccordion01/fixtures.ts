import type { CategoryAccordion01Props } from "./index";

/** Props for each state the tile can be in. */
export const fixtures = {
  closed: {
    title: "Drinks",
    imageUrl: "https://cdn.example.com/collections/drinks.jpg",
    items: [
      { title: "Water", link: { type: "collection", handle: "water" } },
      { title: "Juices", link: { type: "collection", handle: "juices" } },
    ],
  },
  open: {
    title: "Drinks",
    startsOpen: true,
    items: [{ title: "Water", link: { type: "collection", handle: "water" } }],
  },
  linkOnly: { title: "Organic", link: { type: "collection", handle: "bio" } },
  empty: {},
} satisfies Record<string, CategoryAccordion01Props>;
