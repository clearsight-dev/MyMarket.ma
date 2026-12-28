import type { ProductReviews01Props } from "./index";

const review = (id: string, rating: number, more: object = {}) => ({ id, rating, date: "2026-11-26T10:00:00Z", author: "Salma B.", verified: true, title: `Title ${id}`, body: `Words ${id}`, ...more });
const photo = (name: string) => ({ thumb: `https://cdn.example.com/${name}-small.jpg`, full: `https://cdn.example.com/${name}.jpg` });

/** Props for each state the tile can be in. */
export const fixtures = {
  withPhotos: { reviews: [review("a", 5, { photos: [photo("one"), photo("two")] }), review("b", 3, { author: "", verified: false, reply: "Thank you" }), review("c", 5, { photos: [photo("three")] })] },
  many: { reviews: Array.from({ length: 8 }, (_, index) => review(String(index), 4)), total: 23 },
  none: { reviews: [] },
  loading: { loading: true },
} satisfies Record<string, ProductReviews01Props>;
