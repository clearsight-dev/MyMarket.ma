import type { Money } from "@tiledev/sdk-shopify";
import type { ProductPageBottomBar01Props } from "./index";

/** sdk-shopify's money, as `useProductPage().selection.price` hands it over. */
export const usd = (amount: string): Money => ({ amount, currencyCode: "USD" });

/** The line's photo as Shopify gives it: the variant page reads the product's photos 1080 px wide. */
export const dressPhotoUrl = "https://cdn.shopify.com/s/files/1/dress_1080x.jpg";

/** What every state shares: the chosen size and its price. */
const chosen = { price: usd("58.00"), selectionLabel: "Ivory / L", signedIn: true };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // One button (the default layout).
  buy: { ...chosen, mode: "buy", compareAtPrice: usd("72.00") },
  waitingForVariants: { ...chosen, mode: "buy", pending: true },
  adding: { ...chosen, mode: "buy", adding: true },
  noSuchCombination: { ...chosen, mode: "buy", soldOut: true },
  lastOneInCart: { ...chosen, mode: "allInCart", inCartCount: 1 },
  lastFewInCart: { ...chosen, mode: "allInCart", inCartCount: 3 },
  outOfStock: { ...chosen, mode: "soldOut" },
  outOfStockSignedOut: { ...chosen, mode: "soldOut", signedIn: false },
  reserved: { ...chosen, mode: "heldInOtherCarts" },
  auction: { ...chosen, mode: "blocked" },
  // A sold-out size the store takes pre-orders for.
  preorder: { ...chosen, mode: "preorder" },
  preorderAdding: { ...chosen, mode: "preorder", adding: true },
  preorderOwnLabel: { ...chosen, mode: "preorder", preorderLabel: "Pre-order Now" },
  // A PM emptied the field: the button keeps its name.
  preorderEmptiedLabel: { ...chosen, mode: "preorder", preorderLabel: "" },
  preorderSuccessSheet: { ...chosen, mode: "preorder", sheetVisible: true, sheetTitle: "Flutter Sleeve Tie-Front Blouse" },
  successSheet: {
    ...chosen,
    mode: "buy",
    sheetVisible: true,
    sheetTitle: "Linen Shirt Dress",
    sheetImageUrl: dressPhotoUrl,
  },
  // A photo Shopify gives without a size in its name, as an uploaded file's.
  successSheetPlainPhoto: { ...chosen, mode: "buy", sheetVisible: true, sheetTitle: "Linen Shirt Dress", sheetImageUrl: "https://cdn.shopify.com/s/files/1/dress.jpg?v=1712345678" },
  successSheetWithoutPhoto: { ...chosen, mode: "buy", sheetVisible: true, sheetTitle: "Linen Shirt Dress", sheetImageUrl: null },
  checkingOut: { ...chosen, mode: "buy", sheetVisible: true, sheetTitle: "Linen Shirt Dress", checkingOut: true },
  // Money and a photo that can't be read: a price that isn't a number, and a photo that isn't an address.
  unreadableValues: {
    ...chosen,
    mode: "buy",
    price: usd("free"),
    compareAtPrice: { amount: 72 } as unknown as Money,
    sheetVisible: true,
    sheetTitle: "Linen Shirt Dress",
    sheetImageUrl: 42 as unknown as string,
  },

  // Two buttons.
  twoButtonsNothingInCart: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 0 },
  twoButtonsSomeInCart: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 2 },
  twoButtonsAllInCart: { ...chosen, layout: "twoButtons", mode: "allInCart", inCartCount: 2 },
  twoButtonsUpdating: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 2, updating: true },
  twoButtonsOutOfStock: { ...chosen, layout: "twoButtons", mode: "soldOut" },
  twoButtonsOutOfStockSignedOut: { ...chosen, layout: "twoButtons", mode: "soldOut", signedIn: false },
  twoButtonsReserved: { ...chosen, layout: "twoButtons", mode: "heldInOtherCarts" },
  twoButtonsAuction: { ...chosen, layout: "twoButtons", mode: "blocked" },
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
  filledOutOfStock: { ...chosen, mode: "soldOut", buttonColor: "#6C5444", buttonTextColor: "#FFFFFF" },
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
  },
} satisfies Record<string, ProductPageBottomBar01Props>;
