import type { CollectionBanner01Props } from "./index";

/** Props for each state the tile can be in. */
export const fixtures = {
  described: { title: "Fresh fruit", description: "Apples, bananas and oranges, picked this morning." },
  plain: { title: "Fresh fruit" },
  empty: {},
} satisfies Record<string, CollectionBanner01Props>;
