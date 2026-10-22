import type { Image, Money, StandaloneVariant, WaitlistAction, WaitlistPageItem } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { WaitlistGrid01Props } from "./index";

/** A price in dollars, as Shopify sends it. */
const usd = (amount: string): Money => ({ amount, currencyCode: "USD" });
/** A photo, as Shopify sends it. */
const photo = (url: string): Image => ({ url, altText: null, width: null, height: null });
/** Midday on a date in the phone's time zone, in ms, so it reads as that date wherever the tests run. */
export const middayOn = (year: number, month: number, day: number) => new Date(year, month - 1, day, 12).getTime();

/** A size Shopify read on its own, with enough of its product to draw a card (sdk-shopify's `StandaloneVariant`). */
export function variantOf(details: {
  id: string;
  productId: string;
  productTitle: string;
  title: string;
  price: string;
  /** The size's own photo. */
  imageUrl?: string | null;
  /** The product's photo, which a size without one of its own shows. */
  productImageUrl?: string | null;
  hasVideo?: boolean;
}): StandaloneVariant {
  return {
    id: details.id,
    title: details.title,
    sku: null,
    availableForSale: true,
    quantityAvailable: null,
    price: usd(details.price),
    compareAtPrice: null,
    selectedOptions: [],
    image: details.imageUrl ? photo(details.imageUrl) : null,
    sellingPlan: null,
    product: {
      id: details.productId,
      title: details.productTitle,
      handle: details.productTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      featuredImage: details.productImageUrl ? photo(details.productImageUrl) : null,
      hasVideo: details.hasVideo === true,
      tags: [],
    },
  };
}

/** One size on the waitlist, as sdk-shopify's `useWaitlistPage().items` gives it. */
const onWaitlist = (variant: StandaloneVariant, addedAt: number, action: WaitlistAction): WaitlistPageItem => ({
  id: variant.id,
  variant,
  addedAt,
  action,
  busy: false,
});

/** One size on the waitlist each, as sdk-shopify's waitlist page gives it. */
export const items = {
  // Enrolled in pre-order and sold out; a favourite, with a video. Its own photo, not its product's.
  preorder: onWaitlist(
    variantOf({
      id: "gid://shopify/ProductVariant/4101",
      productId: "gid://shopify/Product/901",
      productTitle: "Velvet Holiday Dress",
      title: "Burgundy / M",
      price: "68.00",
      imageUrl: "https://cdn.shopify.com/s/files/1/velvet-holiday-dress.jpg",
      productImageUrl: "https://cdn.shopify.com/s/files/1/velvet-holiday-dress-front.jpg",
      hasVideo: true,
    }),
    middayOn(2026, 9, 28),
    "preorder",
  ),
  // Back in stock. Its photo is already sized by the SDK.
  backInStock: onWaitlist(
    variantOf({
      id: "gid://shopify/ProductVariant/4102",
      productId: "gid://shopify/Product/902",
      productTitle: "Cable Knit Cardigan",
      title: "Oatmeal / L",
      price: "54.00",
      imageUrl: "https://cdn.shopify.com/s/files/1/cable-knit-cardigan_660x.jpg?v=3",
    }),
    middayOn(2026, 9, 30),
    "addToCart",
  ),
  // Back in stock, but the cart already holds every unit. A product with no options, and no photo of
  // the size's own: the product's shows.
  inCart: onWaitlist(
    variantOf({
      id: "gid://shopify/ProductVariant/4103",
      productId: "gid://shopify/Product/903",
      productTitle: "Leather Crossbody Bag",
      title: "Default Title",
      price: "45.00",
      imageUrl: null,
      productImageUrl: "https://cdn.shopify.com/s/files/1/leather-crossbody-bag.jpg",
    }),
    middayOn(2026, 10, 1),
    "inCart",
  ),
  // Still sold out. Stored by an earlier app without a date (0), and no photo at all.
  waiting: onWaitlist(
    variantOf({
      id: "gid://shopify/ProductVariant/4104",
      productId: "gid://shopify/Product/904",
      productTitle: "Plaid Flannel Shacket",
      title: "Red / S",
      price: "49.00",
    }),
    0,
    "waiting",
  ),
  // Its product is being auctioned (sdk-shopify's `blocked`, decided 2026-10-06): nothing to tap,
  // whatever its stock or plan.
  auctioned: onWaitlist(
    variantOf({
      id: "gid://shopify/ProductVariant/4105",
      productId: "gid://shopify/Product/905",
      productTitle: "Flutter Sleeve Blouse",
      title: "Navy / S",
      price: "58.00",
      imageUrl: "https://cdn.shopify.com/s/files/1/flutter-sleeve-blouse.jpg",
    }),
    middayOn(2026, 10, 2),
    "blocked",
  ),
};

const cards = [items.preorder, items.backInStock, items.inCart, items.waiting];

/** The cards, with the dress's product starred. */
const waitlist = { items: cards, favoriteIds: [items.preorder.variant.product.id] };

/** The size a card's add just put in the cart, for the "Success!" sheet. Its photo already sized. */
const justAdded = {
  addedVariant: variantOf({
    id: "gid://shopify/ProductVariant/4201",
    productId: "gid://shopify/Product/911",
    productTitle: "Linen Shirt Dress",
    title: "White / S",
    price: "58.00",
    imageUrl: "https://cdn.shopify.com/s/files/1/dress_288x.jpg",
  }),
  bottomInset: 34,
};

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  cards: { ...waitlist },
  // The date added, which the C6 card leaves out unless the PM asks for it.
  cardsWithDates: { ...waitlist, showAddedOn: true },
  // Dates that can't be read: none shows, never "Invalid Date".
  unreadableDates: {
    items: [
      { ...items.preorder, addedAt: Number.NaN },
      { ...items.backInStock, addedAt: 9e15 },
      { ...items.inCart, addedAt: "Oct 1" as unknown as number },
    ],
    showAddedOn: true,
  },
  // What a bad answer could hold: an entry with no variant, one whose variant lost its product, and a
  // price that isn't a number. The rest still draw.
  badItems: {
    items: [
      { id: "gid://shopify/ProductVariant/4900" } as unknown as WaitlistPageItem,
      { ...items.waiting, id: "gid://shopify/ProductVariant/4901", variant: { ...items.waiting.variant, product: undefined } } as unknown as WaitlistPageItem,
      null as unknown as WaitlistPageItem,
      { ...items.backInStock, variant: { ...items.backInStock.variant, price: usd("lots") } },
      items.preorder,
    ],
  },
  busy: { items: [{ ...items.preorder, busy: true }, { ...items.backInStock, busy: true }] },
  loading: { loading: true },
  error: { error: true },
  empty: {},
  hidden: { hidden: true, ...waitlist },
  extrasHidden: { ...waitlist, showFavorites: false, showVideoBadge: false, showRemove: false, showVariant: false, showAddedOn: false },
  relabelled: {
    ...waitlist,
    showAddedOn: true,
    addedOnLabel: "Saved {date}",
    preorderLabel: "Pre-order",
    addToCartLabel: "Back! Add to Bag",
    waitingLabel: "Sold out for now",
    inCartLabel: "Already in your bag",
    removeLabel: "Stop waiting for {title}",
  },
  screenReaderRelabelled: {
    ...waitlist,
    playVideoLabel: "Watch {title}",
    addFavoriteLabel: "Save to wishlist",
    removeFavoriteLabel: "Take off wishlist",
  },
  // Stars from what isn't a list of ids (a bad answer): no card is a favourite.
  favoriteIdsNotAList: { items: cards, favoriteIds: "gid://shopify/Product/901" as unknown as string[] },
  // The PM's own favourite icons (the app's Wishlist Icon settings, or this grid's own).
  ownFavoriteIcons: { ...waitlist, favoriteSavedIcon: "heart", favoriteNotSavedIcon: "heart-outline" },
  // Favourite icons Ionicons doesn't have, and ones cleared: the stars stand in.
  badFavoriteIcons: { ...waitlist, favoriteSavedIcon: "love-heart", favoriteNotSavedIcon: "love-heart-outline" },
  favoriteIconsCleared: { ...waitlist, favoriteSavedIcon: "", favoriteNotSavedIcon: "" },
  // The flags: hidden by the PM (Being auctioned still shows), worded and coloured by the PM.
  flagsHidden: { items: [...cards, items.auctioned], showStatusFlag: false },
  flagsRelabelled: { ...waitlist, preorderFlagLabel: "Pre-order open", backInStockFlagLabel: "It's back" },
  flagsColored: { ...waitlist, readyFlagColor: "#2E7D32", readyFlagTextColor: "#FAFAFA", plainFlagColor: "#ECEFF1", plainFlagTextColor: "#37474F" },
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
  oneColumn: { ...waitlist, columns: "1" },
  // What a bad publish could send: words and out-of-range numbers in the numeric fields.
  badLiveLayerValues: {
    ...waitlist,
    columns: "3" as "1",
    imageAspectRatio: "tall",
    gap: -3,
    cardRadius: "round" as unknown as number,
    spacing: { paddingLeft: "wide", marginTop: -10 } as unknown as TSpacing,
  },
  // Every card's photo to the image cache (a list kept on the device: the Waitlist).
  prefetching: { ...waitlist, prefetchPhotos: true },

  // The banded card in a frame: the bin beside the title, a line each for the price, the size and the date,
  // and a band across every card's foot; no flags, as the band says where each size stands.
  banded: {
    items: [...cards, items.auctioned],
    favoriteIds: [items.preorder.variant.product.id],
    cardLayout: "band",
    showCardBorder: true,
    cardRadius: 16,
    imageAspectRatio: "4:5",
    showStatusFlag: false,
    showAddedOn: true,
    removeColor: "#B3261E",
    favoriteFillColor: "colors.background",
  },
  // Banded with the flags on: Being auctioned is a flag like the others.
  bandedWithFlags: { items: [items.auctioned, items.waiting], cardLayout: "band" },
  bandedBusy: { items: [{ ...items.preorder, busy: true }], cardLayout: "band" },
  // A layout the grid doesn't know, and a fill that isn't a colour, from a bad publish.
  badLayoutAndFill: { ...waitlist, cardLayout: "stacked" as "compact", favoriteFillColor: 42 as unknown as string },

  // The "Success!" sheet, once a card's add lands: the size just added.
  successSheet: { ...waitlist, ...justAdded },
  successSheetWithoutPhoto: {
    ...waitlist,
    ...justAdded,
    addedVariant: { ...justAdded.addedVariant, image: null, product: { ...justAdded.addedVariant.product, featuredImage: null } },
  },
  // A size with no photo of its own: the sheet shows its product's, at the card size, as the card does.
  successSheetProductPhoto: {
    ...waitlist,
    ...justAdded,
    addedVariant: { ...justAdded.addedVariant, image: null, product: { ...justAdded.addedVariant.product, featuredImage: photo("https://cdn.shopify.com/s/files/1/linen-shirt-dress.jpg") } },
  },
  successSheetCheckingOut: { ...waitlist, ...justAdded, checkingOut: true },
  successSheetOverHiddenGrid: { hidden: true, ...justAdded },
  successSheetRelabelled: {
    ...waitlist,
    ...justAdded,
    sheetHeading: "Added to Your Bag",
    checkoutLabel: "Check Out Now",
    continueLabel: "Keep Browsing",
    closeLabel: "Dismiss",
  },
  // What a bad publish could send: words and out-of-range numbers in the sheet's corner radii.
  successSheetBadValues: {
    ...waitlist,
    ...justAdded,
    sheetRadius: "round" as unknown as number,
    thumbRadius: 999,
  },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    ...waitlist,
    cardColor: "#12",
    titleColor: "grey-ish",
    priceColor: "",
    detailsColor: "  ",
    buttonColor: 7 as unknown as string,
    buttonTextColor: "colors.",
    inCartButtonColor: "#12",
    inCartButtonTextColor: "grey-ish",
    readyFlagColor: "",
    readyFlagTextColor: "  ",
    plainFlagColor: "colors.",
    plainFlagTextColor: "#12",
    starColor: "gold-ish",
    favoriteFillColor: "white-ish",
    removeColor: "",
  },
  badSheetColours: {
    ...waitlist,
    ...justAdded,
    sheetBackgroundColor: "#12",
    sheetTextColor: "grey-ish",
    sheetBackdropColor: "",
    sheetAccentColor: "  ",
    sheetButtonTextColor: "colors.",
  },
  // The words on each fill in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { detailsColor: "#101010", sheetTextColor: "#202020", sheetButtonTextColor: "#303030" },
} satisfies Record<string, WaitlistGrid01Props>;
