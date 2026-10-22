import type { CartAmountsDueNow, Money } from "@tiledev/sdk-shopify";
import type { CartSummaryBar01Props } from "./index";

/** The bar's figures as a test describes them, as the shopper reads them ("$58.00"). */
export interface FiguresSpec {
  subtotal?: string;
  discount?: string | null;
  discountCodes?: string[];
  credit?: string | null;
  total?: string | null;
}

const usd = (text: string | null | undefined): Money | null => (text ? { amount: text.replace(/[^0-9.]/g, ""), currencyCode: "USD" } : null);

/** sdk-shopify's `CartAmountsDueNow` for a spec, as `useCartPage().amounts` hands it over: the tile formats it back. */
export function amountsOf({ subtotal, discount, discountCodes = [], credit, total }: FiguresSpec): CartAmountsDueNow {
  return { subtotalNow: usd(subtotal), orderDiscount: usd(discount), orderDiscountCodes: discountCodes, storeCredit: usd(credit), totalNow: usd(total) };
}

/** A fixture's figures turned into `amounts`; the rest of its props as they are. */
function withAmounts<T extends FiguresSpec>(spec: T): Omit<T, keyof FiguresSpec> & Pick<CartSummaryBar01Props, "amounts"> {
  const { subtotal, discount, discountCodes, credit, total, ...rest } = spec;
  const figures = { subtotal, discount, discountCodes, credit, total };
  return Object.values(figures).some((value) => value !== undefined) ? { ...rest, amounts: amountsOf(figures) } : rest;
}

const specs = {
  // No discount: the subtotal alone, as production's bar.
  subtotalOnly: { subtotal: "$6.99" },
  // A code came off: the breakdown.
  discounted: { subtotal: "$58.00", discount: "$5.80", discountCodes: ["SAVE10"], total: "$52.20" },
  // An automatic discount, with no code to name.
  discountedNoCode: { subtotal: "$58.00", discount: "$5.80", discountCodes: [], total: "$52.20" },
  twoCodes: { subtotal: "$58.00", discount: "$11.60", discountCodes: ["SAVE10", "", "VIP"], total: "$46.40" },
  // Store credit on the cart: its own row, and the total to pay on Checkout.
  credited: { subtotal: "$49.00", credit: "$20.00", total: "$29.00" },
  discountAndCredit: { subtotal: "$58.00", discount: "$5.80", discountCodes: ["SAVE10"], credit: "$20.00", total: "$32.20" },
  amountOffTheButton: { subtotal: "$6.99", showAmountOnButton: false },
  // A discount without a total (or a total without a discount) isn't a breakdown: the subtotal alone.
  discountWithoutTotal: { subtotal: "$58.00", discount: "$5.80", total: null },
  totalWithoutDiscount: { subtotal: "$58.00", discount: null, total: "$52.20" },
  checkingOut: { subtotal: "$6.99", checkingOut: true },
  checkoutDisabled: { subtotal: "$6.99", checkoutDisabled: true },
  footnoteHidden: { subtotal: "$6.99", showFootnote: false },
  creditWithoutTotal: { subtotal: "$49.00", credit: "$20.00", total: null },
  withBottomInset: { subtotal: "$6.99", bottomInset: 34 },
  hidden: { subtotal: "$6.99", hidden: true },
  expired: { subtotal: "$6.99", expiredVisible: true },
  // The cart emptied while the dialog is up: the bar goes, the dialog stays.
  expiredWhileHidden: { subtotal: "$6.99", hidden: true, expiredVisible: true },
  // The expired-items dialog, with the words on it in the PM's own colours (§6.2 rule 17).
  ownTextColors: {
    subtotal: "$6.99",
    expiredVisible: true,
    expiredTitleColor: "#101010",
    expiredMessageColor: "#202020",
    expiredButtonTextColor: "#303030",
  },
  // Items You Won's checkout bar: the sum of the bids, in its own words.
  itemsYouWon: { subtotal: "$85.00", subtotalLabel: "Total Bids", checkoutLabel: "Pay for My Wins" },
  relabelled: {
    subtotal: "$58.00",
    discount: "$5.80",
    discountCodes: ["SAVE10"],
    total: "$52.20",
    subtotalLabel: "Items",
    discountWithCodesLabel: "Codes used: {codes}",
    discountAmountLabel: "minus {amount}",
    totalLabel: "To pay",
    creditLabel: "Wallet",
    credit: "$10.00",
    checkoutLabel: "Pay now",
    footnote: "Delivery is added next",
    checkingOutLabel: "Getting checkout ready",
    expiredTitle: "Some holds ran out",
    expiredMessage: "Add those items again to hold them.",
    expiredButtonLabel: "OK",
  },
  relabelledNoCode: { subtotal: "$58.00", discount: "$5.80", total: "$52.20", discountLabel: "Savings" },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    subtotal: "$58.00",
    discount: "$5.80",
    discountCodes: ["SAVE10"],
    total: "$52.20",
    subtotalLabel: "",
    discountLabel: "",
    discountWithCodesLabel: "",
    discountAmountLabel: "",
    creditLabel: "",
    totalLabel: "",
    checkoutLabel: "",
    checkingOutLabel: "",
    footnote: "",
    expiredTitle: "",
    expiredMessage: "",
    expiredButtonLabel: "",
  },
  pmLook: {
    subtotal: "$58.00",
    discount: "$5.80",
    discountCodes: ["SAVE10"],
    total: "$52.20",
    backgroundColor: "#111111",
    borderColor: "#222222",
    labelColor: "#333333",
    amountColor: "#444444",
    discountColor: "#555555",
    creditColor: "#BBBBBB",
    credit: "$1.00",
    footnoteColor: "#666666",
    footnoteBubbleColor: "#CCCCCC",
    footnoteBubbleTextColor: "#DDDDDD",
    buttonColor: "#777777",
    buttonTextColor: "#888888",
    amountTypography: { fontSize: 20 },
    buttonTypography: { fontSize: 16 },
    buttonRadius: 8,
    buttonHeight: 48,
    expiredBackgroundColor: "#999999",
    expiredAccentColor: "#AAAAAA",
  },
  // The total with a link to the bill: a discount and store credit off, so the subtotal is struck.
  totalWithDetails: {
    subtotal: "$58.00",
    discount: "$5.80",
    discountCodes: ["SAVE10"],
    credit: "$20.00",
    total: "$32.20",
    summaryLayout: "totalWithDetails",
  },
  // Nothing off: the amount to pay is the subtotal, with nothing struck.
  totalWithDetailsNothingOff: { subtotal: "$6.99", summaryLayout: "totalWithDetails" },
  totalWithDetailsRestyled: {
    subtotal: "$58.00",
    discount: "$5.80",
    discountCodes: ["SAVE10"],
    total: "$52.20",
    summaryLayout: "totalWithDetails",
    showStruckTotal: false,
    detailsLabel: "See the bill",
    detailsTitle: "Your bill",
    totalPayableLabel: "To pay now",
    detailsCloseLabel: "Close the bill",
    detailsColor: "colors.accent",
  },
  // Checkout held back until the shopper answers a line's questions.
  blocked: { subtotal: "$6.99", checkoutBlocked: true, blockedMessage: "Please customize your items to checkout" },
  blockedPmColors: {
    subtotal: "$6.99",
    checkoutBlocked: true,
    blockedMessage: "Please customize your items to checkout",
    disabledButtonColor: "#E0E0E0",
    disabledButtonTextColor: "colors.onBackground",
    blockedMessageColor: "colors.accent",
  },
  blockedWithoutMessage: { subtotal: "$6.99", checkoutBlocked: true },
  // Words set, nothing held back: no words.
  messageWithoutBlock: { subtotal: "$6.99", blockedMessage: "Please customize your items to checkout" },
  // Only the fill set: the words keep the button's own colour, and nothing is dimmed.
  disabledPmFill: { subtotal: "$6.99", checkoutDisabled: true, disabledButtonColor: "#E0E0E0" },
  itemCount: { subtotal: "$85.00", subtotalLabel: "{count} Items: Total (excluding delivery)", itemCount: 3 },
  countUnknown: { subtotal: "$85.00", subtotalLabel: "{count} Items: Total (excluding delivery)" },
  // The PM's colours as the theme's: the six names.
  themeColours: {
    subtotal: "$58.00",
    discount: "$5.80",
    discountCodes: ["SAVE10"],
    credit: "$1.00",
    total: "$52.20",
    expiredVisible: true,
    backgroundColor: "colors.primary",
    borderColor: "colors.accent",
    labelColor: "colors.onPrimary",
    amountColor: "colors.onPrimary",
    discountColor: "colors.accent",
    creditColor: "colors.onAccent",
    footnoteColor: "colors.onPrimary",
    footnoteBubbleColor: "colors.accent",
    footnoteBubbleTextColor: "colors.onAccent",
    buttonColor: "colors.background",
    buttonTextColor: "colors.onBackground",
    expiredBackgroundColor: "colors.background",
    expiredTitleColor: "colors.primary",
    expiredMessageColor: "colors.onBackground",
    expiredAccentColor: "colors.accent",
    expiredButtonTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    subtotal: "$58.00",
    discount: "$5.80",
    discountCodes: ["SAVE10"],
    credit: "$1.00",
    total: "$52.20",
    expiredVisible: true,
    backgroundColor: "#12",
    borderColor: "grey-ish",
    labelColor: "  ",
    amountColor: 7 as unknown as string,
    discountColor: "colors.",
    creditColor: "#GGGGGG",
    footnoteColor: "",
    footnoteBubbleColor: "bubble",
    footnoteBubbleTextColor: "#1",
    buttonColor: "brand",
    buttonTextColor: "white-ish",
    expiredBackgroundColor: "panel",
    expiredTitleColor: "ink",
    expiredMessageColor: "grey",
    expiredAccentColor: "accent",
    expiredButtonTextColor: "on",
  },
  // Checkout held back with bad colours: the button its own, dimmed, and the words in red.
  blockedBadColours: {
    subtotal: "$6.99",
    checkoutBlocked: true,
    blockedMessage: "Please customize your items to checkout",
    disabledButtonColor: "grey-ish",
    disabledButtonTextColor: "#12",
    blockedMessageColor: "red-ish",
  },
  totalWithDetailsBadColour: { subtotal: "$58.00", discount: "$5.80", total: "$52.20", summaryLayout: "totalWithDetails", detailsColor: "link" },
  // What a bad publish could send to the layout and the held-back words.
  badLayoutValues: {
    subtotal: "$58.00",
    discount: "$5.80",
    total: "$52.20",
    summaryLayout: "sheet" as unknown as "rows",
    subtotalLabel: "{count} Items",
    itemCount: "three" as unknown as number,
    checkoutBlocked: true,
    blockedMessage: 7 as unknown as string,
  },
  // What a bad publish could send: words and out-of-range numbers in the number fields.
  badLiveLayerValues: {
    subtotal: "$6.99",
    buttonRadius: "pill" as unknown as number,
    buttonHeight: 400,
    bottomInset: "tall" as unknown as number,
    checkoutLabel: 5 as unknown as string,
    showFootnote: "no" as unknown as boolean,
    showAmountOnButton: "no" as unknown as boolean,
  },
} satisfies Record<string, Omit<CartSummaryBar01Props, "amounts"> & FiguresSpec>;

/** Props for each state the tile can be in: what its tests render. `onCheckout` and `onCloseExpired` are the tests' own. */
export const fixtures = Object.fromEntries(Object.entries(specs).map(([name, spec]) => [name, withAmounts(spec)])) as {
  [Name in keyof typeof specs]: CartSummaryBar01Props;
};

/** A fixture's own figures, for a test that changes one of them. */
export const figures: { [Name in keyof typeof specs]: FiguresSpec } = specs;
