import type { TSpacing, TTypography } from "@tiledev/types";
import type { CollectionsGrid01Props, CollectionsGridItem } from "./index";

const cards = {
  dresses: { title: "Dresses", collectionHandle: "dresses", imageUrl: "https://cdn.example.com/collections/dresses.jpg" },
  tops: { title: "Tops", collectionHandle: "tops", imageUrl: "https://cdn.example.com/collections/tops.jpg" },
  shoes: { title: "Shoes + Accessories", collectionHandle: "shoes-accessories", imageUrl: "https://cdn.example.com/collections/shoes.jpg" },
  sale: { title: "Sale", collectionHandle: "sale", imageUrl: "https://cdn.example.com/collections/sale.jpg" },
} satisfies Record<string, CollectionsGridItem>;

const fourCards = [cards.dresses, cards.tops, cards.shoes, cards.sale];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // 20 cards, more than the 15 the tile draws (a PM's list is bounded, 2026-10-16).
  tooMany: { items: Array.from({ length: 20 }, (_, index) => ({ title: `Collection ${index + 1}`, collectionHandle: `collection-${index + 1}`, imageUrl: null })) },
  shopAll: { title: "SHOP ALL:", items: fourCards },
  noHeading: { items: fourCards },
  headingHidden: { title: "SHOP ALL:", showTitle: false, items: fourCards },
  threePerRow: { title: "Departments", items: fourCards, columns: 3 },
  threePerRowInWords: { items: fourCards, columns: "3" as unknown as number },
  onePerRow: { items: fourCards, columns: 1 },
  // A card with no photo still shows its name, over a plain square.
  noPhoto: { items: [{ title: "New Arrivals", collectionHandle: "new-arrivals" }, cards.tops] },
  // Cards that can't open anything, or have no words, are left out; spaces round a handle are trimmed.
  someUnusable: {
    items: [
      { title: "Dresses", collectionHandle: "  dresses  ", imageUrl: cards.dresses.imageUrl },
      { title: "", collectionHandle: "tops" },
      { title: "Shoes", collectionHandle: "" },
      { title: "Sale", collectionHandle: 42 as unknown as string },
    ],
  },
  noCards: { title: "SHOP ALL:", items: [] },
  onlyUnusableCards: { title: "SHOP ALL:", items: [{ title: "", collectionHandle: "" }] },
  itemsNotAList: { title: "SHOP ALL:", items: "dresses" as unknown as CollectionsGridItem[] },

  // The PM's look.
  restyled: {
    title: "Shop the Edit",
    items: fourCards,
    titleColor: "#C2185B",
    titleTypography: { fontSize: 20, fontWeight: "700" },
    labelColor: "#1B5E20",
    labelTypography: { fontSize: 14, letterSpacing: 0, textTransform: "none" },
    borderColor: "#D4A373",
    spacing: { marginTop: 0, paddingBottom: 24 },
  },
  themeColours: { title: "SHOP ALL:", items: fourCards, titleColor: "colors.primary", borderColor: "colors.border" },

  // What a bad publish could send.
  badLiveLayerValues: {
    title: "SHOP ALL:",
    items: fourCards,
    columns: "lots" as unknown as number,
    titleTypography: { fontSize: "huge" } as unknown as TTypography,
    spacing: { marginTop: "lots", paddingBottom: -4 } as unknown as TSpacing,
  },
  columnsOutOfRange: { items: fourCards, columns: 7 },
} satisfies Record<string, CollectionsGrid01Props>;
