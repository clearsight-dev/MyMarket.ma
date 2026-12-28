import type { Money } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { OrderTotals01Props } from "./index";

/** sdk-shopify's money, as `useOrder` hands it over. */
export const usd = (amount: string): Money => ({ amount, currencyCode: "USD" });

/** The order's money as the tile takes it: sdk-shopify's `OrderDetails` fields it shows. */
export type OrderMoney = NonNullable<OrderTotals01Props["order"]>;

/** An order's money as `useOrder().order` hands it over: every row there. */
export const orderWithEveryRow: OrderMoney = {
  itemCount: 3,
  subtotal: usd("106.00"),
  totalDiscount: usd("10.00"),
  discountCodes: ["FALL10", "VIP"],
  totalShipping: usd("6.95"),
  totalTax: usd("8.48"),
  totalRefunded: usd("5.00"),
  totalPrice: usd("106.43"),
};

const everyRow = { order: orderWithEveryRow };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  everyRow,
  // One unit, no discount, tax or refund, and shipping that cost nothing: those rows go, and "Free" shows.
  oneItemFreeShipping: {
    order: {
      itemCount: 1,
      subtotal: usd("58.00"),
      totalDiscount: null,
      discountCodes: [],
      totalShipping: usd("0.00"),
      totalTax: null,
      totalRefunded: null,
      totalPrice: usd("58.00"),
    },
  },
  // Shipping Shopify didn't send: no Shipping row.
  withoutShipping: { order: { ...orderWithEveryRow, totalShipping: null } },
  // An automatic discount: no code to show.
  automaticDiscount: { order: { ...orderWithEveryRow, discountCodes: [] } },
  withSavings: { ...everyRow, showSavings: true },
  // Savings on, but nothing was saved: no line.
  savingsWithoutDiscount: { order: { ...orderWithEveryRow, totalDiscount: null }, showSavings: true },
  // The order in another currency: its own code beside the total.
  inCanadianDollars: { order: { ...orderWithEveryRow, totalPrice: { amount: "106.43", currencyCode: "CAD" } } },
  // Money that isn't money, and codes that aren't a list: those rows and codes are left out.
  badMoney: {
    order: {
      ...orderWithEveryRow,
      totalTax: { amount: "lots", currencyCode: "USD" },
      totalRefunded: { amount: "", currencyCode: "USD" },
      totalShipping: "$6.95" as unknown as Money,
      discountCodes: "FALL10" as unknown as string[],
    },
  },
  // Before the order arrives: nothing to draw.
  nothingYet: { order: null },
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
    order: { ...orderWithEveryRow, totalShipping: usd("0.00") },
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
  // The PM's colours as the theme's: the six names.
  themeColours: {
    ...everyRow,
    showSavings: true,
    textColor: "colors.onPrimary",
    detailsColor: "colors.onPrimary",
    savingsColor: "colors.accent",
    dividerColor: "colors.onPrimary",
    cardColor: "colors.primary",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    ...everyRow,
    showSavings: true,
    textColor: "#12",
    detailsColor: "grey-ish",
    savingsColor: "  ",
    dividerColor: 7 as unknown as string,
    cardColor: "colors.",
  },
  // What a bad publish could send: words where numbers and switches belong, a corner choice that
  // doesn't exist, and words and negatives in the spacing. The screen's count can't be read either.
  badLiveLayerValues: {
    order: { ...orderWithEveryRow, itemCount: Number.NaN },
    cardRadius: "round" as unknown as number,
    roundedCorners: "left" as "all",
    showSavings: "yes" as unknown as boolean,
    totalLabel: 5 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, OrderTotals01Props>;
