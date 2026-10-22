import type { CartStoreCreditStatus, Money } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { CartStoreCredit01Props } from "./index";

/** sdk-shopify's money, as `useCartStoreCredit` hands it over. */
export const usd = (amount: string): Money => ({ amount, currencyCode: "USD" });

/** What every state shares: a balance and what the sheet opens with. The callbacks are the test's. */
const credit = { balance: usd("50.00"), suggestedAmount: usd("20.00") };

/** Props for each state the tile can be in: what its tests render (with `onApply` / `onRemove` added). */
export const fixtures = {
  ready: { ...credit, status: "ready" },
  loading: { status: "loading", balance: null },
  // Zero is a balance too: shown, with nothing to apply.
  nothingToApply: { balance: usd("0.00"), status: "ready" },
  applying: { ...credit, status: "applying" },
  applied: { ...credit, status: "applied", applied: usd("20.00") },
  removing: { ...credit, status: "removing", applied: usd("20.00") },
  // Shopify's store credit: only its checkout takes it.
  useAtCheckout: { balance: usd("12.50"), status: "atCheckout" },
  couldNotLoad: { status: "error", balance: null, errorText: "No connection. Check your network and try again." },
  // A pre-order line on the cart: the tinted strip, and why.
  preOrder: { ...credit, status: "ready", disabledNote: "Can't be applied: your cart has a pre-order item" },
  applyFailed: { ...credit, status: "ready", errorText: "That is more than your available credit." },
  // Only a balance, as the screen passed before Apply existed: shown, nothing to press.
  balanceOnly: { balance: usd("12.50") },
  noBalance: { balance: null },
  emptyBalance: { balance: { amount: "", currencyCode: "" } as unknown as Money },
  hidden: { ...credit, hidden: true },
  pmWords: {
    ...credit,
    status: "ready",
    label: "Your Credit",
    balanceLabel: "You have {balance}",
    applyLabel: "Use",
    sheetTitle: "Use Your Credit",
    sheetFieldLabel: "How much?",
    sheetButtonLabel: "Use Credit",
    sheetBalanceLabel: "You have {balance}",
    sheetNote: "We only take what you spend.",
  },
  // The strip, in the PM's colours and corners.
  preOrderLook: { ...credit, status: "ready", disabledNote: "Not with a pre-order.", borderRadius: 20, blockedBackgroundColor: "#BBBBBB", accentColor: "#555555", labelColor: "#333333" },
  pmWordsApplied: { ...credit, status: "applied", applied: usd("20.00"), appliedLabel: "{amount} off", removeLabel: "Take off" },
  // Every word cleared: each falls back to its default.
  labelsCleared: {
    ...credit,
    status: "ready",
    label: "",
    balanceLabel: "",
    applyLabel: "",
    removeLabel: "",
    appliedLabel: "",
    atCheckoutNote: "",
    sheetTitle: "",
    sheetFieldLabel: "",
    sheetButtonLabel: "",
    sheetBalanceLabel: "",
    sheetNote: "",
    invalidAmountText: "",
    closeLabel: "",
    loadingLabel: "",
    applyingLabel: "",
    removingLabel: "",
  },
  pmLook: {
    ...credit,
    status: "ready",
    icon: "gift-outline",
    backgroundColor: "#111111",
    borderColor: "#222222",
    borderRadius: 20,
    labelColor: "#333333",
    labelTypography: { fontSize: 16 },
    balanceColor: "#444444",
    balanceTypography: { fontSize: 14 },
    accentColor: "#555555",
    accentTextColor: "#666666",
    noteColor: "#777777",
    errorColor: "#888888",
    spacing: { marginBottom: 0, marginTop: 8 },
    sheetBackgroundColor: "#999999",
    sheetFieldBorderColor: "#AAAAAA",
    sheetCornerRadius: 8,
  },
  // What a bad publish could send: words and out-of-range numbers, an icon and a status that don't exist,
  // and words and negatives in the spacing.
  badLiveLayerValues: {
    ...credit,
    status: "sideways" as unknown as CartStoreCreditStatus,
    borderRadius: "round" as unknown as number,
    sheetCornerRadius: -5,
    icon: "piggy-bank",
    label: 4 as unknown as string,
    applyLabel: { words: "Apply" } as unknown as string,
    spacing: { paddingTop: "lots", marginLeft: -4, marginTop: "6" } as unknown as TSpacing,
  },
  radiusTooLarge: { ...credit, borderRadius: 300, disabledNote: "Not with a pre-order." },
  // The PM's colours as the theme's: the six names, the sheet's included.
  themeColours: {
    ...credit,
    status: "ready",
    backgroundColor: "colors.primary",
    borderColor: "colors.accent",
    labelColor: "colors.onPrimary",
    balanceColor: "colors.onPrimary",
    accentColor: "colors.accent",
    accentTextColor: "colors.onAccent",
    noteColor: "colors.onPrimary",
    errorColor: "colors.accent",
    sheetBackgroundColor: "colors.primary",
    sheetTextColor: "colors.onPrimary",
    sheetPlaceholderColor: "colors.onPrimary",
    sheetFieldBorderColor: "colors.onPrimary",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    ...credit,
    status: "ready",
    backgroundColor: "#12",
    borderColor: "grey-ish",
    labelColor: "  ",
    balanceColor: 7 as unknown as string,
    accentColor: "colors.",
    accentTextColor: "#GGGGGG",
    noteColor: "",
    errorColor: "red-ish",
    sheetBackgroundColor: "sheet",
    sheetTextColor: "#1",
    sheetPlaceholderColor: "faint",
    sheetFieldBorderColor: "line",
  },
  preOrderInBadColours: { ...credit, status: "ready", disabledNote: "Not with a pre-order.", blockedBackgroundColor: "tint", accentColor: "#12", labelColor: "  " },
  // The sheet's words in the PM's own colours (§6.2 rule 17).
  sheetOwnTextColors: { ...credit, status: "ready", sheetTextColor: "#101010", sheetPlaceholderColor: "#202020" },
} satisfies Record<string, CartStoreCredit01Props>;
