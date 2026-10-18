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
  cardigans: pick("cardigans", "Cardigans", "https://cdn.example.com/collections/cardigans.jpg"),
  sets: pick("matching-sets", "Matching Sets", "https://cdn.example.com/collections/matching-sets.jpg"),
  layers: pick("layers", "Layers", "https://cdn.example.com/collections/layers.jpg"),
};

const fourCards = [cards.dresses, cards.tops, cards.shoes, cards.sale];
/** Four of a fashion store's departments, as old Home pages showed them. */
const departments = [cards.tops, cards.dresses, cards.sets, cards.layers];
/** Six, for the staggered grid and two bento blocks. */
const sixCards = [cards.tops, cards.cardigans, cards.dresses, cards.sets, cards.layers, cards.sale];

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

  // Layouts and options added 2026-10-18, one look each (the Store's pictures are drawn from these).
  // A sideways row of round photos, each name in a see-through pill: CollectionsCarousel01's look.
  rowOfCircles: { title: "Shop by Collections", items: sixCards, layout: "row" },
  // Two columns of cards of different heights.
  staggered: { title: "TRENDING", items: [cards.tops, cards.cardigans, cards.dresses, cards.layers], layout: "staggered" },
  // A tall card beside two short ones, under a heading and a line.
  bento: {
    title: "Radiance Rituals",
    subtitle: "Discover skin-loving formulas and cult favourites that deliver results",
    items: [cards.tops, cards.dresses, cards.layers],
    layout: "bento",
    borderColor: "colors.border",
  },
  // Each name on a coloured bar across its photo's foot.
  nameOnBar: { items: departments, nameOnBar: true, borderColor: "colors.border" },
  // A line under the heading: three to a row.
  subtitle: {
    title: "Beauty, Your Way",
    subtitle: "Discover handpicked products for every skin, style, and self-care ritual",
    items: sixCards,
    columns: 3,
    borderColor: "colors.border",
  },

  // States of the new options the tests check.
  // The row restyled: CollectionsCarousel01's fields, on this tile.
  rowRestyled: {
    title: "Our Edits",
    items: [cards.dresses, cards.tops],
    layout: "row",
    circleSize: 100,
    titleColor: "#C2185B",
    titleTypography: { fontSize: 22, fontWeight: "700" },
    labelColor: "#FFF8E1",
    labelTypography: { fontSize: 14 },
    pillColor: "#1B5E20",
    spacing: { paddingTop: 4, paddingLeft: 24 },
  },
  // The row with a line under its heading, a bar asked for (the circles keep their pill), and a card with no photo.
  rowWithSubtitleAndBar: {
    title: "Shop by Collections",
    subtitle: "Fresh picks every week",
    items: [cards.dresses, pick("new-arrivals", "New Arrivals")],
    layout: "row",
    nameOnBar: true,
  },
  // Bento with six (two blocks, the tall card at the right, then the left), five (one block and two side
  // by side) and four (one block and one wide card).
  bentoSix: { items: sixCards, layout: "bento" },
  bentoFive: { items: sixCards.slice(0, 5), layout: "bento" },
  bentoFour: { items: sixCards.slice(0, 4), layout: "bento" },
  // The bar in its default colours on a bento block, and the bar's colour set by the PM.
  bentoOnBars: { items: [cards.tops, cards.dresses, cards.layers], layout: "bento", nameOnBar: true },
  ownBar: { items: departments, nameOnBar: true, nameBarColor: "#D81B60", labelColor: "#FFFFFF" },
  // A line under no heading, and a line the PM emptied.
  subtitleWithoutHeading: { subtitle: "Shop the edit", items: fourCards },
  subtitleCleared: { title: "SHOP ALL:", subtitle: "   ", items: fourCards },
  // The PM's own line look.
  ownSubtitleLook: { title: "SHOP ALL:", subtitle: "Shop the edit", subtitleColor: "#6D4C41", subtitleTypography: { fontSize: 15 }, items: fourCards },
  // What a bad publish could send to the options added 2026-10-18.
  badLayoutOptions: {
    title: "SHOP ALL:",
    items: fourCards,
    layout: "carousel" as "grid",
    nameOnBar: "yes" as unknown as boolean,
    subtitle: 42 as unknown as string,
    circleSize: "big" as unknown as number,
  },
  rowCircleSizeInWords: { items: fourCards, layout: "row", circleSize: "140" as unknown as number },
  rowCircleTooSmall: { items: fourCards, layout: "row", circleSize: 10 },
  rowCircleTooBig: { items: fourCards, layout: "row", circleSize: 900 },
} satisfies Record<string, CollectionsGrid01Props>;
