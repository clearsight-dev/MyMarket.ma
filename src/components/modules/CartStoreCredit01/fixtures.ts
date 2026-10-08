import type { TSpacing } from "@tiledev/types";
import type { CartStoreCredit01Props } from "./index";

/** What every state shares: a balance and what the sheet opens with. The callbacks are the test's. */
const credit = { balance: "$50.00", prefillAmount: "20.00", currencySymbol: "$" };

/** Props for each state the tile can be in: what its tests render (with `onApply` / `onRemove` added). */
export const fixtures = {
  ready: { ...credit, state: "ready" },
  loading: { state: "loading", balance: null },
  // Zero is a balance too: shown, with nothing to apply.
  nothingToApply: { balance: "$0.00", state: "nothingToApply" },
  applying: { ...credit, state: "applying" },
  applied: { ...credit, state: "applied", applied: "$20.00" },
  removing: { ...credit, state: "removing", applied: "$20.00" },
  // Shopify's store credit: only its checkout takes it.
  useAtCheckout: { balance: "$12.50", state: "useAtCheckout" },
  couldNotLoad: { state: "couldNotLoad", balance: null, errorText: "No connection. Check your network and try again." },
  // A pre-order line on the cart: the tinted strip, and why.
  preOrder: { ...credit, state: "ready", disabledNote: "Can't be applied: your cart has a pre-order item" },
  applyFailed: { ...credit, state: "ready", errorText: "That is more than your available credit." },
  // Only a balance, as the screen passed before Apply existed: shown, nothing to press.
  balanceOnly: { balance: "$12.50" },
  noBalance: { balance: null },
  emptyBalance: { balance: "" },
  hidden: { ...credit, hidden: true },
  pmWords: {
    ...credit,
    state: "ready",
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
  preOrderLook: { ...credit, state: "ready", disabledNote: "Not with a pre-order.", borderRadius: 20, blockedBackgroundColor: "#BBBBBB", accentColor: "#555555", labelColor: "#333333" },
  pmWordsApplied: { ...credit, state: "applied", applied: "$20.00", appliedLabel: "{amount} off", removeLabel: "Take off" },
  // Every word cleared: each falls back to its default.
  labelsCleared: {
    ...credit,
    state: "ready",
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
    state: "ready",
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
  // What a bad publish could send: words and out-of-range numbers, an icon and a state that don't exist,
  // and words and negatives in the spacing.
  badLiveLayerValues: {
    ...credit,
    state: "sideways" as unknown as "ready",
    borderRadius: "round" as unknown as number,
    sheetCornerRadius: -5,
    icon: "piggy-bank",
    label: 4 as unknown as string,
    applyLabel: { words: "Apply" } as unknown as string,
    spacing: { paddingTop: "lots", marginLeft: -4, marginTop: "6" } as unknown as TSpacing,
  },
  radiusTooLarge: { ...credit, borderRadius: 300, disabledNote: "Not with a pre-order." },
} satisfies Record<string, CartStoreCredit01Props>;
