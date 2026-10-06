import type { TSpacing } from "@tiledev/types";
import type { OrderTotals01Props } from "./index";

/** An order's money as the screen passes it, formatted: every row there. */
const everyRow = {
  itemCount: 3,
  subtotal: "$106.00",
  discount: "$10.00",
  discountCodes: ["FALL10", "VIP"],
  shipping: "$6.95",
  tax: "$8.48",
  refunded: "$5.00",
  total: "$106.43",
  currencyCode: "USD",
};

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  everyRow,
  // One unit, no discount, tax or refund, and free shipping: those rows go, and "Free" shows.
  oneItemFreeShipping: {
    itemCount: 1,
    subtotal: "$58.00",
    discount: null,
    discountCodes: [],
    shipping: "$0.00",
    shippingIsFree: true,
    tax: null,
    refunded: null,
    total: "$58.00",
    currencyCode: "USD",
  },
  // An automatic discount: no code to show.
  automaticDiscount: { ...everyRow, discountCodes: [] },
  withSavings: { ...everyRow, showSavings: true },
  // Savings on, but nothing was saved: no line.
  savingsWithoutDiscount: { ...everyRow, discount: null, showSavings: true },
  // The screen's money before the order arrives: nothing to draw.
  nothingYet: { itemCount: 0, subtotal: null, discount: null, shipping: null, tax: null, refunded: null, total: null, currencyCode: "" },
  hidden: { ...everyRow, hidden: true },
  relabelled: {
    ...everyRow,
    showSavings: true,
    subtotalLabel: "Items ({count})",
    subtotalOneItemLabel: "Item (1)",
    discountLabel: "Promo",
    shippingLabel: "Delivery",
    freeShippingLabel: "On us",
    taxLabel: "Sales tax",
    refundedLabel: "Returned",
    totalLabel: "Paid",
    savingsLabel: "You saved",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    ...everyRow,
    shippingIsFree: true,
    showSavings: true,
    subtotalLabel: "",
    subtotalOneItemLabel: "",
    discountLabel: "",
    shippingLabel: "",
    freeShippingLabel: "",
    taxLabel: "",
    refundedLabel: "",
    totalLabel: "",
    savingsLabel: "",
  },
  pmHidesParts: { ...everyRow, showDiscountCodes: false, showDivider: false },
  // On its own, with the lines hidden: every corner round.
  allCornersRound: { ...everyRow, roundedCorners: "all" },
  pmLook: {
    ...everyRow,
    showSavings: true,
    textColor: "#111111",
    detailsColor: "#222222",
    savingsColor: "#333333",
    dividerColor: "#444444",
    cardColor: "#101010",
    cardRadius: 8,
    roundedCorners: "top",
    totalTypography: { fontSize: 20 },
    spacing: { paddingBottom: 24, marginBottom: 0 },
  },
  // What a bad publish could send: words where numbers and switches belong, a corner choice that
  // doesn't exist, and words and negatives in the spacing. The screen's count can't be read either.
  badLiveLayerValues: {
    ...everyRow,
    itemCount: Number.NaN,
    cardRadius: "round" as unknown as number,
    roundedCorners: "left" as "all",
    showSavings: "yes" as unknown as boolean,
    totalLabel: 5 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, OrderTotals01Props>;
