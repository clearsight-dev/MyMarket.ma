import type { ProductPageBottomBar01Props } from "./index";

/** What every state shares: the chosen size and its price, as the screen formats them. */
const chosen = { price: "$58.00", selectionLabel: "Ivory / L", signedIn: true };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // One button (the default layout).
  buy: { ...chosen, mode: "buy", compareAtPrice: "$72.00" },
  waitingForVariants: { ...chosen, mode: "buy", pending: true },
  adding: { ...chosen, mode: "buy", adding: true },
  noSuchCombination: { ...chosen, mode: "buy", soldOut: true },
  lastOneInCart: { ...chosen, mode: "inCart", inCartCount: 1 },
  lastFewInCart: { ...chosen, mode: "inCart", inCartCount: 3 },
  outOfStock: { ...chosen, mode: "outOfStock" },
  outOfStockSignedOut: { ...chosen, mode: "outOfStock", signedIn: false },
  reserved: { ...chosen, mode: "reserved" },
  auction: { ...chosen, mode: "auction" },
  // A sold-out size the store takes pre-orders for.
  preorder: { ...chosen, mode: "preorder" },
  preorderAdding: { ...chosen, mode: "preorder", adding: true },
  preorderOwnLabel: { ...chosen, mode: "preorder", preorderLabel: "Pre-order Now" },
  // A PM emptied the field: the button keeps its name.
  preorderEmptiedLabel: { ...chosen, mode: "preorder", preorderLabel: "" },
  preorderSuccessSheet: { ...chosen, mode: "preorder", sheetVisible: true, sheetTitle: "Flutter Sleeve Tie-Front Blouse", sheetPrice: "$58.00" },
  successSheet: {
    ...chosen,
    mode: "buy",
    sheetVisible: true,
    sheetTitle: "Linen Shirt Dress",
    sheetPrice: "$58.00",
    sheetImageUrl: "https://cdn.shopify.com/s/files/1/dress_288x.jpg",
  },
  checkingOut: { ...chosen, mode: "buy", sheetVisible: true, sheetTitle: "Linen Shirt Dress", sheetPrice: "$58.00", checkingOut: true },

  // Two buttons.
  twoButtonsNothingInCart: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 0 },
  twoButtonsSomeInCart: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 2 },
  twoButtonsAllInCart: { ...chosen, layout: "twoButtons", mode: "inCart", inCartCount: 2 },
  twoButtonsUpdating: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 2, updating: true },
  twoButtonsOutOfStock: { ...chosen, layout: "twoButtons", mode: "outOfStock" },
  twoButtonsOutOfStockSignedOut: { ...chosen, layout: "twoButtons", mode: "outOfStock", signedIn: false },
  twoButtonsReserved: { ...chosen, layout: "twoButtons", mode: "reserved" },
  twoButtonsAuction: { ...chosen, layout: "twoButtons", mode: "auction" },
  twoButtonsPreorderNothingInCart: { ...chosen, layout: "twoButtons", mode: "preorder", inCartCount: 0 },
  twoButtonsPreorderSignedOut: { ...chosen, layout: "twoButtons", mode: "preorder", inCartCount: 0, signedIn: false },
  twoButtonsPreorderAdding: { ...chosen, layout: "twoButtons", mode: "preorder", inCartCount: 0, adding: true },
  twoButtonsPreorderWaitingForVariants: { ...chosen, layout: "twoButtons", mode: "preorder", inCartCount: 0, pending: true },
  twoButtonsPreorderOwnLabel: { ...chosen, layout: "twoButtons", mode: "preorder", inCartCount: 0, preorderLabel: "" },
  twoButtonsPreorderInCart: { ...chosen, layout: "twoButtons", mode: "preorder", inCartCount: 3 },
  filledTwoButtonsPreorder: { ...chosen, layout: "twoButtons", mode: "preorder", inCartCount: 0, buttonColor: "#6C5444", buttonTextColor: "#FFFFFF" },
  // A filled button: the PM's fill and the words, icons and spinner in the colour set for it.
  filled: { ...chosen, mode: "buy", buttonColor: "#6C5444", buttonTextColor: "#FFFFFF" },
  filledAdding: { ...chosen, mode: "buy", adding: true, buttonColor: "#6C5444", buttonTextColor: "#FFFFFF" },
  filledOutOfStock: { ...chosen, mode: "outOfStock", buttonColor: "#6C5444", buttonTextColor: "#FFFFFF" },
  filledTwoButtons: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 2, buttonColor: "#6C5444", buttonTextColor: "#FFFFFF" },

  // No line between the price and the button (the variant page, as Freckled Poppy's product sheet).
  noPriceDivider: { ...chosen, mode: "buy", showPriceDivider: false },
  noPriceDividerTwoButtons: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 2, showPriceDivider: false },
  // A bad publish: words where the switch takes true or false.
  badPriceDivider: { ...chosen, mode: "buy", showPriceDivider: "no" as unknown as boolean },

  // What a bad publish could send: words and out-of-range numbers in the numeric fields.
  badLiveLayerValues: {
    ...chosen,
    mode: "buy",
    layout: "sideways" as "oneButton",
    buttonRadius: "round" as unknown as number,
    sheetRadius: -8,
    thumbRadius: 999,
    sheetVisible: true,
    sheetTitle: "Linen Shirt Dress",
    sheetPrice: "$58.00",
  },
} satisfies Record<string, ProductPageBottomBar01Props>;
