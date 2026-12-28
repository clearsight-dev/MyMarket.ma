import type { Money, OrderLine } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { OrderLineItems01Props } from "./index";

/** sdk-shopify's money, as `useOrder` hands it over. */
export const usd = (amount: string): Money => ({ amount, currencyCode: "USD" });

/** An order's lines as sdk-shopify's `useOrder().order.lineItems` hands them over: the tile formats the money. */
export const lines = {
  dress: {
    title: "Blush Wrap Dress",
    variantTitle: "S / Blush",
    quantity: 2,
    imageUrl: "https://cdn.shopify.com/s/files/1/0688/products/blush-wrap.jpg",
    unitPrice: usd("29.00"),
    totalPrice: usd("58.00"),
    variantId: "gid://shopify/ProductVariant/101",
  },
  // A product with no real options, no photo and no price of one.
  giftCard: {
    title: "Gift Card",
    variantTitle: "Default Title",
    quantity: 1,
    imageUrl: null,
    unitPrice: null,
    totalPrice: usd("25.00"),
    variantId: "gid://shopify/ProductVariant/102",
  },
  // A photo already sized by the SDK, no variant at all, and a variant that no longer exists.
  earrings: {
    title: "Pearl Drop Earrings",
    variantTitle: null,
    quantity: 12,
    imageUrl: "https://cdn.shopify.com/s/files/1/0688/products/pearl-drop_660x.jpg",
    unitPrice: usd("4.00"),
    totalPrice: usd("48.00"),
    variantId: null,
  },
} satisfies Record<string, OrderLine>;

const threeLines: OrderLine[] = [lines.dress, lines.giftCard, lines.earrings];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  lines: { lines: threeLines },
  oneLine: { lines: [lines.dress] },
  // The order isn't loaded yet.
  hidden: { lines: threeLines, hidden: true },
  empty: { lines: [] },
  // A line Shopify sent without its total: the total is left out.
  withoutTotal: { lines: [{ ...lines.dress, totalPrice: null }] },
  // The same variant on two lines: both are drawn.
  sameVariantTwice: { lines: [lines.dress, { ...lines.dress, quantity: 1, totalPrice: usd("29.00") }] },
  // Lines that aren't the right shape: money that isn't money is left out, and a line that isn't one is skipped.
  badLines: {
    lines: [
      { ...lines.dress, unitPrice: { amount: "lots", currencyCode: "USD" }, totalPrice: { amount: "", currencyCode: "USD" } },
      null as unknown as OrderLine,
      lines.giftCard,
    ],
  },
  // Grouped as the shop writes money.
  bigTotal: { lines: [{ ...lines.dress, quantity: 50, unitPrice: usd("29.00"), totalPrice: usd("1450.00") }] },
  relabelled: { lines: threeLines, unitPriceLabel: "{price} each", quantityLabel: "{count} bought" },
  wordsCleared: { lines: threeLines, unitPriceLabel: "", quantityLabel: "" },
  pmHidesDetails: { lines: threeLines, showVariant: false, showUnitPrice: false },
  // On its own, with the totals hidden: every corner round, and space under it.
  allCornersRound: { lines: threeLines, roundedCorners: "all", spacing: { marginBottom: 12 } },
  pmLook: {
    lines: threeLines,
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
  // The PM's colours as the theme's: the six names.
  themeColours: {
    lines: threeLines,
    cardColor: "colors.primary",
    titleColor: "colors.onPrimary",
    detailsColor: "colors.onPrimary",
    totalColor: "colors.onPrimary",
    badgeColor: "colors.accent",
    badgeTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    lines: threeLines,
    cardColor: "#12",
    titleColor: "grey-ish",
    detailsColor: "  ",
    totalColor: 7 as unknown as string,
    badgeColor: "colors.",
    badgeTextColor: "#GGGGGG",
  },
  // What a bad publish could send: words and out-of-range numbers in the number fields, a corner
  // choice that doesn't exist, and words and negatives in the spacing.
  badLiveLayerValues: {
    lines: threeLines,
    imageSize: "big" as unknown as number,
    imageRadius: 300,
    cardRadius: "round" as unknown as number,
    roundedCorners: "left" as "all",
    unitPriceLabel: 3 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, OrderLineItems01Props>;
