import type { TSpacing, TTypography } from "@tiledev/types";
import type { CollectionsCarousel01Props } from "./index";

/** A collection the PM picked, as the dashboard's collection list keeps it: its handle, the item's words and picture. */
const pick = (handle: string, title: string, image: string | null = null) =>
  ({ type: "collection", id: `gid://shopify/Collection/${handle}`, handle, title, image }) as const;

const circles = {
  featured: pick("all", "Featured", "https://cdn.example.com/collections/featured.jpg"),
  popular: pick("most-popular", "Most Popular", "https://cdn.example.com/collections/popular.jpg"),
  sets: pick("active-sets", "Active Sets", "https://cdn.example.com/collections/sets.jpg"),
};

const threeCircles = [circles.featured, circles.popular, circles.sets];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // 20 circles, more than the 15 the tile draws (a PM's list is bounded, 2026-10-16).
  tooMany: { items: Array.from({ length: 20 }, (_, index) => pick(`collection-${index + 1}`, `Collection ${index + 1}`)) },
  byCollections: { title: "Shop by Collections", items: threeCircles },
  noHeading: { items: threeCircles },
  headingHidden: { title: "Shop by Collections", showTitle: false, items: threeCircles },
  // A circle with no photo still shows its name.
  noPhoto: { items: [pick("new-arrivals", "New Arrivals")] },
  // Circles that can't open anything, or have no words, are left out; spaces round a handle are trimmed.
  someUnusable: {
    items: [
      pick("  all  ", "Featured", circles.featured.image),
      pick("most-popular", " "),
      pick("", "Active Sets"),
    ],
  },
  noCircles: { title: "Shop by Collections", items: [] },
  itemsNotAList: { title: "Shop by Collections", items: 7 as unknown as CollectionsCarousel01Props["items"] },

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
  // The PM's colours as the theme's.
  themeColours: { title: "Our Edits", items: threeCircles, titleColor: "colors.primary", labelColor: "colors.onAccent", pillColor: "colors.accent" },
  // What a bad publish could send to the colours: a hex cut short, words, a number.
  badColours: {
    title: "Our Edits",
    items: threeCircles,
    titleColor: "#12",
    labelColor: "grey-ish",
    pillColor: 7 as unknown as string,
  },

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
