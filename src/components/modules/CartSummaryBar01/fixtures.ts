import type { CartSummaryBar01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. `onCheckout` and `onCloseExpired` are the tests' own. */
export const fixtures = {
  // No discount: the subtotal alone, as production's bar.
  subtotalOnly: { subtotal: "$6.99" },
  // A code came off: the breakdown.
  discounted: { subtotal: "$58.00", discount: "$5.80", discountCodes: ["SAVE10"], total: "$52.20" },
  // An automatic discount, with no code to name.
  discountedNoCode: { subtotal: "$58.00", discount: "$5.80", discountCodes: [], total: "$52.20" },
  twoCodes: { subtotal: "$58.00", discount: "$11.60", discountCodes: ["SAVE10", "", "VIP"], total: "$46.40" },
  // A discount without a total (or a total without a discount) isn't a breakdown: the subtotal alone.
  discountWithoutTotal: { subtotal: "$58.00", discount: "$5.80", total: null },
  totalWithoutDiscount: { subtotal: "$58.00", discount: null, total: "$52.20" },
  checkingOut: { subtotal: "$6.99", checkingOut: true },
  checkoutDisabled: { subtotal: "$6.99", checkoutDisabled: true },
  footnoteHidden: { subtotal: "$6.99", showFootnote: false },
  withBottomInset: { subtotal: "$6.99", bottomInset: 34 },
  hidden: { subtotal: "$6.99", hidden: true },
  expired: { subtotal: "$6.99", expiredVisible: true },
  // The cart emptied while the dialog is up: the bar goes, the dialog stays.
  expiredWhileHidden: { subtotal: "$6.99", hidden: true, expiredVisible: true },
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
    footnoteColor: "#666666",
    buttonColor: "#777777",
    buttonTextColor: "#888888",
    amountTypography: { fontSize: 20 },
    buttonTypography: { fontSize: 16 },
    buttonRadius: 8,
    buttonHeight: 48,
    expiredBackgroundColor: "#999999",
    expiredAccentColor: "#AAAAAA",
  },
  // What a bad publish could send: words and out-of-range numbers in the number fields.
  badLiveLayerValues: {
    subtotal: "$6.99",
    buttonRadius: "pill" as unknown as number,
    buttonHeight: 400,
    bottomInset: "tall" as unknown as number,
    checkoutLabel: 5 as unknown as string,
    showFootnote: "no" as unknown as boolean,
  },
} satisfies Record<string, CartSummaryBar01Props>;
