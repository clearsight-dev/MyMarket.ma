import type { TSpacing, TTypography } from "@tiledev/types";
import type { SuggestionPill, SuggestionPills01Props } from "./index";

const pills = [
  { title: "Tops", collectionHandle: "tops" },
  { title: "T-Shirts", collectionHandle: "t-shirts" },
  { title: "Shoes & Accessories", collectionHandle: "shoes-accessories" },
] satisfies SuggestionPill[];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // 20 pills, more than the 15 the tile draws (a PM's list is bounded, 2026-10-16).
  tooMany: { items: Array.from({ length: 20 }, (_, index) => ({ title: `Collection ${index + 1}`, collectionHandle: `collection-${index + 1}` })) },
  byCategory: { title: "Shop by category", items: pills },
  noHeading: { items: pills },
  headingHidden: { title: "Shop by category", showTitle: false, items: pills },
  noIcon: { title: "Shop by category", items: pills, showIcon: false },
  otherIcon: { items: pills, icon: "pricetag-outline" },
  blankIcon: { items: pills, icon: "  " },
  // Pills that can't open anything, or have no words, are left out; spaces round a handle are trimmed.
  someUnusable: {
    items: [
      { title: "Tops", collectionHandle: "  tops  " },
      { title: "", collectionHandle: "sale" },
      { title: "Sale", collectionHandle: "" },
    ],
  },
  noPills: { title: "Shop by category", items: [] },
  itemsNotAList: { title: "Shop by category", items: "tops" as unknown as SuggestionPill[] },
  hidden: { title: "Shop by category", items: pills, hide: true },

  // The PM's look.
  restyled: {
    title: "Popular Searches",
    items: pills,
    titleColor: "#C2185B",
    titleTypography: { fontSize: 22, fontWeight: "700" },
    labelColor: "#1B5E20",
    labelTypography: { fontSize: 14 },
    iconColor: "#D4A373",
    spacing: { marginTop: 0, paddingBottom: 8 },
  },

  // What a bad publish could send.
  badLiveLayerValues: {
    title: "Shop by category",
    items: pills,
    titleTypography: { fontSize: "huge" } as unknown as TTypography,
    spacing: { marginTop: "lots" } as unknown as TSpacing,
  },
} satisfies Record<string, SuggestionPills01Props>;
