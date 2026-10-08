import type { TSpacing } from "@tiledev/types";
import type { WaitlistGrid01Props, WaitlistGridItem } from "./index";

/** One size on the waitlist, as the screen formats it. */
export const items = {
  // Enrolled in pre-order and sold out; a favourite, with a video.
  preorder: {
    id: "gid://shopify/ProductVariant/4101",
    title: "Velvet Holiday Dress",
    variantTitle: "Burgundy / M",
    price: "$68.00",
    imageUrl: "https://cdn.shopify.com/s/files/1/velvet-holiday-dress.jpg",
    hasVideo: true,
    addedOn: "Sep 28, 2026",
    action: "preorder",
    favorite: true,
  },
  // Back in stock. Its photo is already sized by the SDK.
  backInStock: {
    id: "gid://shopify/ProductVariant/4102",
    title: "Cable Knit Cardigan",
    variantTitle: "Oatmeal / L",
    price: "$54.00",
    imageUrl: "https://cdn.shopify.com/s/files/1/cable-knit-cardigan_660x.jpg?v=3",
    addedOn: "Sep 30, 2026",
    action: "addToCart",
  },
  // Back in stock, but the cart already holds every unit. A product with no options.
  inCart: {
    id: "gid://shopify/ProductVariant/4103",
    title: "Leather Crossbody Bag",
    variantTitle: "Default Title",
    price: "$45.00",
    imageUrl: "https://cdn.shopify.com/s/files/1/leather-crossbody-bag.jpg",
    addedOn: "Oct 1, 2026",
    action: "inCart",
  },
  // Still sold out. Stored by an earlier app without a date, and no photo.
  waiting: {
    id: "gid://shopify/ProductVariant/4104",
    title: "Plaid Flannel Shacket",
    variantTitle: "Red / S",
    price: "$49.00",
    imageUrl: null,
    addedOn: null,
    action: "waiting",
  },
  // Its product is being auctioned (decided 2026-10-06): nothing to tap, whatever its stock or plan.
  auctioned: {
    id: "gid://shopify/ProductVariant/4105",
    title: "Flutter Sleeve Blouse",
    variantTitle: "Navy / S",
    price: "$58.00",
    imageUrl: "https://cdn.shopify.com/s/files/1/flutter-sleeve-blouse.jpg",
    addedOn: "Oct 2, 2026",
    action: "auctioned",
  },
} satisfies Record<string, WaitlistGridItem>;

const cards = [items.preorder, items.backInStock, items.inCart, items.waiting];

/** The line a card's add just put in the cart, for the "Success!" sheet. */
const justAdded = {
  sheetTitle: "Linen Shirt Dress",
  sheetPrice: "$58.00",
  sheetImageUrl: "https://cdn.shopify.com/s/files/1/dress_288x.jpg",
  bottomInset: 34,
};

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  cards: { items: cards },
  // The date added, which the C6 card leaves out unless the PM asks for it.
  cardsWithDates: { items: cards, showAddedOn: true },
  busy: { items: [{ ...items.preorder, busy: true }, { ...items.backInStock, busy: true }] },
  loading: { loading: true },
  error: { error: true },
  empty: {},
  hidden: { hidden: true, items: cards },
  extrasHidden: { items: cards, showFavorites: false, showVideoBadge: false, showRemove: false, showVariant: false, showAddedOn: false },
  relabelled: {
    items: cards,
    showAddedOn: true,
    addedOnLabel: "Saved {date}",
    preorderLabel: "Pre-order",
    addToCartLabel: "Back! Add to Bag",
    waitingLabel: "Sold out for now",
    inCartLabel: "Already in your bag",
    removeLabel: "Stop waiting for {title}",
  },
  screenReaderRelabelled: {
    items: cards,
    playVideoLabel: "Watch {title}",
    addFavoriteLabel: "Save to wishlist",
    removeFavoriteLabel: "Take off wishlist",
  },
  // The PM's own favourite icons (the app's Wishlist Icon settings, or this grid's own).
  ownFavoriteIcons: { items: cards, favoriteSavedIcon: "heart", favoriteNotSavedIcon: "heart-outline" },
  // Favourite icons Ionicons doesn't have, and ones cleared: the stars stand in.
  badFavoriteIcons: { items: cards, favoriteSavedIcon: "love-heart", favoriteNotSavedIcon: "love-heart-outline" },
  favoriteIconsCleared: { items: cards, favoriteSavedIcon: "", favoriteNotSavedIcon: "" },
  // The flags: hidden by the PM (Being auctioned still shows), worded and coloured by the PM.
  flagsHidden: { items: [...cards, items.auctioned], showStatusFlag: false },
  flagsRelabelled: { items: cards, preorderFlagLabel: "Pre-order open", backInStockFlagLabel: "It's back" },
  flagsColored: { items: cards, readyFlagColor: "#2E7D32", readyFlagTextColor: "#FAFAFA", plainFlagColor: "#ECEFF1", plainFlagTextColor: "#37474F" },
  inCartColored: { items: [items.inCart], inCartButtonColor: "#ECEFF1", inCartButtonTextColor: "#37474F" },
  // The shopper's filters leave nothing (the header, in children, stays).
  noMatch: { items: [], noMatch: true },
  noMatchRelabelled: { items: [], noMatch: true, noMatchLabel: "No sizes like that yet." },
  noMatchLabelCleared: { items: [], noMatch: true, noMatchLabel: "  " },
  // A size whose product is being auctioned, beside one still waiting.
  auctioned: { items: [items.auctioned, items.waiting] },
  auctionedRelabelled: { items: [items.auctioned, items.waiting], auctionedLabel: "On the auction block" },
  // The PM cleared the field, or a bad publish sent something that isn't words: the tile's own words.
  auctionedLabelCleared: { items: [items.auctioned], auctionedLabel: "  " },
  auctionedLabelBad: { items: [items.auctioned], auctionedLabel: 42 as unknown as string },
  errorRelabelled: { error: true, errorLabel: "Your waitlist didn't load", retryLabel: "Try again" },
  loadingRelabelled: { loading: true, loadingLabel: "Finding your sizes" },
  oneColumn: { items: cards, columns: "1" },
  // What a bad publish could send: words and out-of-range numbers in the numeric fields.
  badLiveLayerValues: {
    items: cards,
    columns: "3" as "1",
    imageAspectRatio: "16:9" as "1:1",
    gap: -3,
    cardRadius: "round" as unknown as number,
    spacing: { paddingLeft: "wide", marginTop: -10 } as unknown as TSpacing,
  },

  // The "Success!" sheet, once a card's add lands: the line just added, as the screen formats it.
  successSheet: { items: cards, ...justAdded, sheetVisible: true },
  successSheetWithoutPhoto: { items: cards, ...justAdded, sheetVisible: true, sheetImageUrl: null },
  successSheetCheckingOut: { items: cards, ...justAdded, sheetVisible: true, checkingOut: true },
  successSheetOverHiddenGrid: { hidden: true, ...justAdded, sheetVisible: true },
  successSheetRelabelled: {
    items: cards,
    ...justAdded,
    sheetVisible: true,
    sheetHeading: "Added to Your Bag",
    checkoutLabel: "Check Out Now",
    continueLabel: "Keep Browsing",
    closeLabel: "Dismiss",
  },
  // What a bad publish could send: words and out-of-range numbers in the sheet's corner radii.
  successSheetBadValues: {
    items: cards,
    ...justAdded,
    sheetVisible: true,
    sheetRadius: "round" as unknown as number,
    thumbRadius: 999,
  },
} satisfies Record<string, WaitlistGrid01Props>;
