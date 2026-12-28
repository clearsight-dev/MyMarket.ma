import type { Money } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { ProductPageBottomBar01Props } from "./index";

/** sdk-shopify's money, as `useProductPage().selection.price` hands it over. */
export const usd = (amount: string): Money => ({ amount, currencyCode: "USD" });

/** The line's photo as Shopify gives it: the variant page reads the product's photos 1080 px wide. */
export const dressPhotoUrl = "https://cdn.shopify.com/s/files/1/dress_1080x.jpg";

/** What every state shares: the chosen size and its price. */
const chosen = { price: usd("58.00"), selectionLabel: "Ivory / L" };

/**
 * An outlined bar, its colours set: the page's colour inside an accent ring, the words in the accent.
 * The tile's own buttons are filled (ENG-690, 2026-10-19), so an outlined bar names both.
 */
const outlined = { buttonColor: "#FFFFFF", buttonTextColor: "colors.primary" };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // One button (the default layout).
  buy: { ...chosen, mode: "buy", compareAtPrice: usd("72.00") },
  waitingForVariants: { ...chosen, mode: "buy", pending: true },
  adding: { ...chosen, mode: "buy", adding: true },
  noSuchCombination: { ...chosen, mode: "buy", soldOut: true },
  lastOneInCart: { ...chosen, mode: "allInCart", inCartCount: 1 },
  lastFewInCart: { ...chosen, mode: "allInCart", inCartCount: 3 },
  // A sold-out size: it can't be added. sdk-shopify's other modes that can't be bought, a size held in other
  // carts (a reservation service's) and a blocked product, aren't this app's and draw the same.
  outOfStock: { ...chosen, mode: "soldOut" },
  heldInOtherCarts: { ...chosen, mode: "heldInOtherCarts" },
  blocked: { ...chosen, mode: "blocked" },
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
  twoButtonsHeldInOtherCarts: { ...chosen, layout: "twoButtons", mode: "heldInOtherCarts" },
  twoButtonsBlocked: { ...chosen, layout: "twoButtons", mode: "blocked" },
  twoButtonsPreorderNothingInCart: { ...chosen, layout: "twoButtons", mode: "preorder", inCartCount: 0 },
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

  // No line between the price and the button (the variant page's product sheet).
  noPriceDivider: { ...chosen, mode: "buy", showPriceDivider: false },
  noPriceDividerTwoButtons: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 2, showPriceDivider: false },
  // A bad publish: words where the switch takes true or false.
  badPriceDivider: { ...chosen, mode: "buy", showPriceDivider: "no" as unknown as boolean },

  // An outlined bar with smaller icons and a compact price row: no line, less room above and below the price.
  outlinedCompact: {
    ...chosen,
    ...outlined,
    mode: "buy",
    buttonIconSize: 18,
    showPriceDivider: false,
    priceRowSpacing: { paddingTop: 14, paddingBottom: 12 },
  },
  outlinedCompactTwoButtons: {
    ...chosen,
    ...outlined,
    layout: "twoButtons",
    mode: "buy",
    inCartCount: 2,
    buttonIconSize: 18,
    showPriceDivider: false,
    priceRowSpacing: { paddingTop: 14, paddingBottom: 12 },
  },
  // What a bad publish could send for them: words and a size past the slider's ends, text and negatives in the spacing.
  badIconSizeAndSpacing: {
    ...chosen,
    mode: "buy",
    buttonIconSize: "big" as unknown as number,
    priceRowSpacing: { paddingTop: "abc", paddingLeft: -4, paddingBottom: "8" } as unknown as TSpacing,
  },
  iconTooBig: { ...chosen, mode: "buy", buttonIconSize: 99 },

  // View Cart filled while Add to Cart stays outlined: two buttons once the cart holds the size, and one
  // button when it holds every unit.
  filledViewCartTwoButtons: {
    ...chosen,
    ...outlined,
    layout: "twoButtons",
    mode: "buy",
    inCartCount: 2,
    viewCartButtonColor: "#111111",
    viewCartTextColor: "#FFFFFF",
  },
  filledViewCartAllInCart: { ...chosen, ...outlined, mode: "allInCart", inCartCount: 1, viewCartButtonColor: "#111111", viewCartTextColor: "#FFFFFF", viewCartBorderColor: "#444444" },
  // The line along the bar's top, and the room under the buttons.
  hairlineTop: { ...chosen, mode: "buy", topBorderWidth: "hairline" },
  noTopLine: { ...chosen, mode: "buy", topBorderWidth: "0" },
  // The room under the buttons goes on top of the phone's safe area (ENG-572): none, an iPhone's home
  // indicator (34) and Android's three-button navigation bar (48).
  noHomeBar: { ...chosen, mode: "buy", bottomInset: 0 },
  homeIndicator: { ...chosen, mode: "buy", bottomInset: 34 },
  androidButtons: { ...chosen, mode: "buy", bottomInset: 48 },
  homeIndicatorTwoButtons: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 2, bottomInset: 34 },
  homeIndicatorTwoButtonsOutOfStock: { ...chosen, layout: "twoButtons", mode: "soldOut", bottomInset: 34 },
  compactBottom: { ...chosen, mode: "buy", spacing: { paddingBottom: 12, paddingTop: 4 }, bottomInset: 0 },
  compactBottomOnAPhoneWithAHomeBar: { ...chosen, mode: "buy", spacing: { paddingBottom: 8 }, bottomInset: 34 },
  compactBottomOnAnAndroidWithButtons: { ...chosen, mode: "buy", spacing: { paddingBottom: 8 }, bottomInset: 48 },
  flushOnPurpose: { ...chosen, mode: "buy", spacing: { paddingBottom: 0 }, bottomInset: 34 },
  // What a bad publish could send: a line width the tile doesn't have, text and negatives in the spacing.
  badTopLineAndSpacing: {
    ...chosen,
    mode: "buy",
    topBorderWidth: "thick" as "1",
    bottomInset: 0,
    spacing: { paddingBottom: "abc", paddingTop: -3 } as unknown as TSpacing,
  },
  iconTooSmall: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 2, buttonIconSize: 2 },

  // A bar without the price: the button at the bar's own top (12 here), on a phone without a home bar.
  noPrice: { ...chosen, mode: "buy", showPrice: false, spacing: { paddingTop: 12, paddingBottom: 12 }, bottomInset: 0 },
  noPriceTwoButtons: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 2, showPrice: false },
  // Every unit in the cart: View Cart alone, with longer words and no note above it.
  allInCartWithoutNote: {
    ...chosen,
    mode: "allInCart",
    inCartCount: 1,
    showPrice: false,
    showInCartNote: false,
    viewCartLabel: "That's all we have - go to your cart",
  },
  // Sold out without the price: Sold out at the bar's own top (12 here), where Add to Cart is.
  outOfStockNoPrice: { ...chosen, mode: "soldOut", showPrice: false, spacing: { paddingTop: 12 } },
  // The words on each fill in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownWordsColors: {
    compareAtPriceColor: "#101010",
    inCartNoteColor: "#404040",
    sheetTextColor: "#606060",
    sheetButtonTextColor: "#707070",
  },
  // A combination the store doesn't sell, in the PM's own disabled colours.
  noSuchCombinationOwnColors: { ...chosen, mode: "buy", soldOut: true, oneButtonDisabledColor: "#D8D8D8", oneButtonDisabledTextColor: "#9B9B9B" },
  // The screen has no bar to show (no size it can offer); a sheet already open stays.
  hidden: { ...chosen, mode: "buy", hidden: true },
  hiddenWithSheetOpen: { ...chosen, mode: "buy", hidden: true, sheetVisible: true, sheetTitle: "Linen Shirt Dress" },
  // What a bad publish could send to the price's switch, sold out: words.
  badSoldOutOptions: { ...chosen, mode: "soldOut", showPrice: "no" as unknown as boolean },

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

  // One button with More Details beside it: the variant page's way to the product's own page.
  moreDetails: { ...chosen, mode: "buy", showMoreDetails: true },
  moreDetailsInCart: { ...chosen, mode: "allInCart", inCartCount: 1, showMoreDetails: true },
  moreDetailsOutOfStock: { ...chosen, mode: "soldOut", showMoreDetails: true },
  // The PM's words and colours, and words a PM emptied.
  moreDetailsRestyled: {
    ...chosen,
    mode: "buy",
    showMoreDetails: true,
    moreDetailsLabel: "View Product",
    moreDetailsButtonColor: "#111111",
    moreDetailsTextColor: "#FAFAFA",
    moreDetailsBorderColor: "#333333",
  },
  moreDetailsEmptiedLabel: { ...chosen, mode: "buy", showMoreDetails: true, moreDetailsLabel: " " },
  // Where it never shows: the two-button layout.
  moreDetailsTwoButtons: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 0, showMoreDetails: true },
  moreDetailsTwoButtonsInCart: { ...chosen, layout: "twoButtons", mode: "buy", inCartCount: 2, showMoreDetails: true },
  // What a bad publish could send to the switch: words, which aren't on.
  moreDetailsBadSwitch: { ...chosen, mode: "buy", showMoreDetails: "yes" as unknown as boolean },

  // The PM's colours as the theme's six, each where it differs from the tile's own; spread over another state's props.
  themeColours: {
    accentColor: "colors.background",
    buttonColor: "colors.onPrimary",
    buttonTextColor: "colors.onBackground",
    backgroundColor: "colors.primary",
    borderColor: "colors.onPrimary",
    selectionColor: "colors.onPrimary",
    priceColor: "colors.onAccent",
    compareAtPriceColor: "colors.background",
    oneButtonDisabledColor: "colors.accent",
    oneButtonDisabledTextColor: "colors.onAccent",
    disabledButtonColor: "colors.primary",
    disabledTextColor: "colors.onPrimary",
    inCartNoteColor: "colors.onPrimary",
    sheetBackgroundColor: "colors.primary",
    sheetTextColor: "colors.onPrimary",
    sheetBackdropColor: "colors.onBackground",
    sheetAccentColor: "colors.background",
    sheetButtonTextColor: "colors.onBackground",
  },
  // What a bad publish could send to every colour: hexes cut short or of no colour, words, blanks, a number, a name cut short.
  badColours: {
    accentColor: "#12",
    buttonColor: "grey-ish",
    buttonTextColor: "  ",
    backgroundColor: 7 as unknown as string,
    borderColor: "colors.",
    selectionColor: "#GGGGGG",
    priceColor: "",
    compareAtPriceColor: "#12",
    oneButtonDisabledColor: "grey-ish",
    oneButtonDisabledTextColor: "  ",
    disabledButtonColor: 7 as unknown as string,
    disabledTextColor: "colors.",
    inCartNoteColor: "#GGGGGG",
    viewCartButtonColor: "grey-ish",
    viewCartTextColor: "  ",
    viewCartBorderColor: 7 as unknown as string,
    moreDetailsButtonColor: "colors.",
    moreDetailsTextColor: "#GGGGGG",
    moreDetailsBorderColor: "",
    sheetBackgroundColor: 7 as unknown as string,
    sheetTextColor: "colors.",
    sheetBackdropColor: "#GGGGGG",
    sheetAccentColor: "",
    sheetButtonTextColor: "#12",
  },
} satisfies Record<string, ProductPageBottomBar01Props>;
