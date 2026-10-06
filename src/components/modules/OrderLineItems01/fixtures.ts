import type { TSpacing } from "@tiledev/types";
import type { OrderLineItem, OrderLineItems01Props } from "./index";

/** An order's lines as the screen passes them, the money formatted. */
export const lines = {
  dress: {
    id: "line-1",
    title: "Blush Wrap Dress",
    variantTitle: "S / Blush",
    quantity: 2,
    imageUrl: "https://cdn.shopify.com/s/files/1/0688/products/blush-wrap.jpg",
    unitPrice: "$29.00",
    total: "$58.00",
  },
  // A product with no real options, no photo and no price of one.
  giftCard: {
    id: "line-2",
    title: "Gift Card",
    variantTitle: "Default Title",
    quantity: 1,
    imageUrl: null,
    unitPrice: null,
    total: "$25.00",
  },
  // A photo already sized by the SDK, and no variant at all.
  earrings: {
    id: "line-3",
    title: "Pearl Drop Earrings",
    quantity: 12,
    imageUrl: "https://cdn.shopify.com/s/files/1/0688/products/pearl-drop_660x.jpg",
    unitPrice: "$4.00",
    total: "$48.00",
  },
} satisfies Record<string, OrderLineItem>;

const threeLines: OrderLineItem[] = [lines.dress, lines.giftCard, lines.earrings];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  lines: { items: threeLines },
  oneLine: { items: [lines.dress] },
  // The order isn't loaded yet.
  hidden: { items: threeLines, hidden: true },
  empty: { items: [] },
  relabelled: { items: threeLines, unitPriceLabel: "{price} each", quantityLabel: "{count} bought" },
  wordsCleared: { items: threeLines, unitPriceLabel: "", quantityLabel: "" },
  pmHidesDetails: { items: threeLines, showVariant: false, showUnitPrice: false },
  // On its own, with the totals hidden: every corner round, and space under it.
  allCornersRound: { items: threeLines, roundedCorners: "all", spacing: { marginBottom: 12 } },
  pmLook: {
    items: threeLines,
    cardColor: "#101010",
    cardRadius: 8,
    roundedCorners: "bottom",
    titleColor: "#111111",
    titleTypography: { fontSize: 16 },
    detailsColor: "#222222",
    totalColor: "#333333",
    imageSize: 80,
    imageRadius: 40,
    badgeColor: "#444444",
    badgeTextColor: "#555555",
  },
  // What a bad publish could send: words and out-of-range numbers in the number fields, a corner
  // choice that doesn't exist, and words and negatives in the spacing.
  badLiveLayerValues: {
    items: threeLines,
    imageSize: "big" as unknown as number,
    imageRadius: 300,
    cardRadius: "round" as unknown as number,
    roundedCorners: "left" as "all",
    unitPriceLabel: 3 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, OrderLineItems01Props>;
