import type { TSpacing, TTypography } from "@tiledev/types";
import type { CollectionsGrid01Props } from "./index";

/** A collection the PM picked, as the dashboard's collection list keeps it: its handle, the item's words and picture. */
const pick = (handle: string, title: string, image: string | null = null) =>
  ({ type: "collection", id: `gid://shopify/Collection/${handle}`, handle, title, image }) as const;

const cards = {
  dresses: pick("dresses", "Dresses", "https://cdn.example.com/collections/dresses.jpg"),
  tops: pick("tops", "Tops", "https://cdn.example.com/collections/tops.jpg"),
  shoes: pick("shoes-accessories", "Shoes + Accessories", "https://cdn.example.com/collections/shoes.jpg"),
  sale: pick("sale", "Sale", "https://cdn.example.com/collections/sale.jpg"),
};

const fourCards = [cards.dresses, cards.tops, cards.shoes, cards.sale];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // 20 cards, more than the 15 the tile draws (a PM's list is bounded, 2026-10-16).
  tooMany: { items: Array.from({ length: 20 }, (_, index) => pick(`collection-${index + 1}`, `Collection ${index + 1}`)) },
  shopAll: { title: "SHOP ALL:", items: fourCards },
  noHeading: { items: fourCards },
  headingHidden: { title: "SHOP ALL:", showTitle: false, items: fourCards },
  threePerRow: { title: "Departments", items: fourCards, columns: 3 },
  threePerRowInWords: { items: fourCards, columns: "3" as unknown as number },
  onePerRow: { items: fourCards, columns: 1 },
  // A card with no photo still shows its name, over a plain square.
  noPhoto: { items: [pick("new-arrivals", "New Arrivals"), cards.tops] },
  // Cards that can't open anything, or have no words, are left out; spaces round a handle are trimmed.
  someUnusable: {
    items: [
      pick("  dresses  ", "Dresses", cards.dresses.image),
      pick("tops", ""),
      pick("", "Shoes"),
      pick(42 as unknown as string, "Sale"),
    ],
  },
  noCards: { title: "SHOP ALL:", items: [] },
  onlyUnusableCards: { title: "SHOP ALL:", items: [pick("", "")] },
  itemsNotAList: { title: "SHOP ALL:", items: "dresses" as unknown as CollectionsGrid01Props["items"] },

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

  // The PM hid the grid: neither the heading nor the cards.
  hidden: { title: "SHOP ALL:", items: fourCards, hide: true },
  // What a bad publish could send to the switch: words, which keep the grid.
  badHide: { title: "SHOP ALL:", items: fourCards, hide: "yes" as unknown as boolean },
} satisfies Record<string, CollectionsGrid01Props>;
