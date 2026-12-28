import type { CartBar01Props } from "./index";

const photo = (name: string) => `https://cdn.example.com/${name}.jpg`;

/** Props for each state the tile can be in. */
export const fixtures = {
  empty: { cartCount: 0 },
  one: { cartCount: 1, photos: [photo("milk")] },
  many: { cartCount: 7, photos: [photo("milk"), photo("bread"), photo("tea"), photo("rice")] },
} satisfies Record<string, CartBar01Props>;
