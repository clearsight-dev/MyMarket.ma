import type { CategorySidebar01Props } from "./index";

/** Props for each state the tile can be in. */
export const fixtures = {
  fresh: {
    categories: [{ handle: "fresh", title: "All fresh" }, { handle: "fruit", title: "Fruit" }, { handle: "herbs", title: "Herbs" }],
    pictures: { fresh: { imageUrl: "https://cdn.example.com/fresh.jpg" }, fruit: { imageUrl: "https://cdn.example.com/fruit.jpg" } },
    selectedHandle: "fruit",
  },
  empty: { categories: [] },
} satisfies Record<string, CategorySidebar01Props>;
