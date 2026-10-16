import type { TSpacing, TTypography } from "@tiledev/types";
import type { CollectionsCarousel01Props, CollectionsCarouselItem } from "./index";

const circles = {
  featured: { title: "Featured", collectionHandle: "all", imageUrl: "https://cdn.example.com/collections/featured.jpg" },
  popular: { title: "Most Popular", collectionHandle: "most-popular", imageUrl: "https://cdn.example.com/collections/popular.jpg" },
  sets: { title: "Active Sets", collectionHandle: "active-sets", imageUrl: "https://cdn.example.com/collections/sets.jpg" },
} satisfies Record<string, CollectionsCarouselItem>;

const threeCircles = [circles.featured, circles.popular, circles.sets];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // 20 circles, more than the 15 the tile draws (a PM's list is bounded, 2026-10-16).
  tooMany: { items: Array.from({ length: 20 }, (_, index) => ({ title: `Collection ${index + 1}`, collectionHandle: `collection-${index + 1}`, imageUrl: null })) },
  byCollections: { title: "Shop by Collections", items: threeCircles },
  noHeading: { items: threeCircles },
  headingHidden: { title: "Shop by Collections", showTitle: false, items: threeCircles },
  // A circle with no photo still shows its name.
  noPhoto: { items: [{ title: "New Arrivals", collectionHandle: "new-arrivals" }] },
  // Circles that can't open anything, or have no words, are left out; spaces round a handle are trimmed.
  someUnusable: {
    items: [
      { title: "Featured", collectionHandle: "  all  ", imageUrl: circles.featured.imageUrl },
      { title: " ", collectionHandle: "most-popular" },
      { title: "Active Sets", collectionHandle: "" },
    ],
  },
  noCircles: { title: "Shop by Collections", items: [] },
  itemsNotAList: { title: "Shop by Collections", items: 7 as unknown as CollectionsCarouselItem[] },

  // The PM's look.
  restyled: {
    title: "Our Edits",
    items: threeCircles,
    circleSize: 100,
    titleColor: "#C2185B",
    titleTypography: { fontSize: 22, fontWeight: "700" },
    labelColor: "#FFF8E1",
    labelTypography: { fontSize: 14 },
    pillColor: "#1B5E20",
    spacing: { paddingTop: 4, paddingLeft: 24 },
  },
  sizeInWords: { items: threeCircles, circleSize: "140" as unknown as number },

  // What a bad publish could send.
  badLiveLayerValues: {
    title: "Shop by Collections",
    items: threeCircles,
    circleSize: "big" as unknown as number,
    titleTypography: { fontSize: "huge" } as unknown as TTypography,
    spacing: { paddingTop: "lots", paddingLeft: -2 } as unknown as TSpacing,
  },
  sizeTooSmall: { items: threeCircles, circleSize: 10 },
  sizeTooBig: { items: threeCircles, circleSize: 900 },
} satisfies Record<string, CollectionsCarousel01Props>;
