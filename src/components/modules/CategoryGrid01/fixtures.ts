import type { CategoryGrid01Props } from "./index";

const card = (handle: string, title: string) => ({ type: "collection" as const, id: `gid://shopify/Collection/${handle}`, handle, title, image: `https://cdn.example.com/collections/${handle}.jpg` });

/** Props for each state the tile can be in. */
export const fixtures = {
  grid: { title: "Categories", items: [card("drinks", "Drinks"), card("bread", "Bread & pastries"), card("baby", "Baby"), card("bio", "Organic")] },
  withoutHeading: { items: [card("drinks", "Drinks"), card("bread", "Bread & pastries")] },
  empty: { items: [] },
} satisfies Record<string, CategoryGrid01Props>;
