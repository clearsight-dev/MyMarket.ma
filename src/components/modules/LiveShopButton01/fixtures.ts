import type { Product } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { LiveShopButton01Props, LiveShopLink } from "./index";

const dollars = (amount: string) => ({ amount, currencyCode: "USD" });

/**
 * A product as the store sends it; only what a card reads has a value. It has no star rating: `rating`
 * (sdk-shopify 0.20.0) is null, typed so the fixture builds on an sdk-shopify without it too.
 */
function product(id: number, title: string, overrides: Partial<Product> = {}): Product & { rating: null } {
  return {
    id: `gid://shopify/Product/${id}`,
    handle: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    title,
    description: "",
    descriptionHtml: "",
    vendor: "Example Store",
    productType: "",
    tags: [],
    totalInventory: 5,
    availableForSale: true,
    priceRange: { min: dollars("58.00"), max: dollars("58.00") },
    compareAtPriceRange: null,
    options: [],
    variants: [],
    images: [],
    featuredImage: { url: `https://cdn.shopify.com/s/files/1/product-${id}.jpg`, altText: null, width: 1200, height: 1500 },
    onlineStoreUrl: null,
    mediaContentTypes: [],
    hasVideo: false,
    media: [],
    metafields: {},
    updatedAt: "2026-10-01T00:00:00Z",
    createdAt: "2026-09-01T00:00:00Z",
    ...overrides,
    rating: null,
  };
}

export const products = {
  cardigan: product(8059433648443, "Brushed Knit Cardigan"),
  tee: product(8059429912891, "Everyday Crew Tee", { priceRange: { min: dollars("24.00"), max: dollars("24.00") } }),
  soldOut: product(8059452129595, "Ribbed Midi Skirt", { availableForSale: false }),
  inAuction: product(8059452752187, "Leather Tote", { tags: ["SEARCH-BLOCKED"] }),
  noPhoto: product(8059435680059, "Silk Scarf", { featuredImage: null }),
  // On sale: the compare-at price is above the price.
  onSale: product(8059436138811, "Pleated Wrap Dress", {
    priceRange: { min: dollars("48.00"), max: dollars("48.00") },
    compareAtPriceRange: { min: dollars("64.00"), max: dollars("64.00") },
  }),
};

/** Links the host added (lots that are web addresses, not products of the store), as the screen hands them over. */
export const links = {
  hoops: { kind: "link", id: "88", title: "Gold Hoops", price: "$45.00", imageUrl: "https://cdn.example.com/hoops.jpg", url: "https://go.example-affiliate.com/r?id=12" },
  // One the app can't open (not https): shown, but not a button.
  oldPage: { kind: "link", id: "89", title: "Old Page", price: "$12.00", imageUrl: null, url: null },
} satisfies Record<string, LiveShopLink>;

// The featured product first, as the screen orders them.
const onTheShow = [products.tee, products.cardigan, products.soldOut, products.inAuction];
// Lot numbers the gateway issued; the skirt has none yet.
const lotNumbers = { [products.tee.id]: "101", [products.cardigan.id]: "104", [products.inAuction.id]: "107" };

/** An auction show's lots, in the host's order: one being bid on, one won, one not opened, one unpriced. */
const lots = [
  { product: products.cardigan, startingBid: "$20.00", state: "closed" as const },
  { product: products.inAuction, startingBid: "$40.00", state: "open" as const },
  { product: products.tee, startingBid: "$10.00", state: "upcoming" as const },
  { product: products.noPhoto, startingBid: null, state: "upcoming" as const },
];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // An auction show: the sheet lists the lots and where each stands.
  auctionLots: { products: onTheShow, lots, favoriteIds: [products.cardigan.id], showQuickAdd: true },
  // An auction before the host adds a lot.
  auctionNoLots: { products: [], lots: [] },
  auctionRelabelled: {
    products: onTheShow,
    lots,
    lotsEmptyMessage: "No lots yet",
    lotStartingBidLabel: "Opens at {price}",
    biddingLiveLabel: "On the block",
    biddingClosedLabel: "Sold",
    upcomingLabel: "Coming up",
  },
  auctionWordsCleared: { products: onTheShow, lots, lotsEmptyMessage: "", lotStartingBidLabel: "", biddingLiveLabel: "", biddingClosedLabel: "", upcomingLabel: "" },
  // What a bad publish could send to the lots' words: numbers, booleans and objects where words go.
  auctionBadLiveLayerValues: {
    products: onTheShow,
    lots,
    lotStartingBidLabel: 7 as unknown as string,
    biddingLiveLabel: false as unknown as string,
    biddingClosedLabel: {} as unknown as string,
    upcomingLabel: null as unknown as string,
    showFavorites: "no" as unknown as boolean,
  },
  onTheShow: { products: onTheShow, lotNumbers, onScreenProductId: products.tee.id, favoriteIds: [products.cardigan.id] },
  // Links the host added sit among the products in the host's order (2026-10-19), the featured link first.
  withLinks: {
    products: [links.hoops, products.tee, products.cardigan, links.oldPage],
    lotNumbers: { ...lotNumbers, [links.hoops.id]: "109" },
    onScreenProductId: links.hoops.id,
    showQuickAdd: true,
  },
  // A show of links only: the sheet lists them, not the empty words.
  linksOnly: { products: [links.hoops] },
  // An auction show with a link among its lots: opened, not bid on.
  auctionWithLink: { products: onTheShow, lots: [...lots.slice(0, 2), links.hoops], showQuickAdd: true },
  // The PM turns the lot numbers off.
  lotNumbersOff: { products: onTheShow, lotNumbers, onScreenProductId: products.tee.id, showLotNumbers: false },
  onSale: { products: [products.onSale] },
  // The host hasn't added anything yet: the button stays, and the sheet says so.
  nothingYet: { products: [] },
  hidden: { visible: false, products: onTheShow },
  noPhoto: { products: [products.noPhoto] },
  quickAdd: { products: onTheShow, lotNumbers, showQuickAdd: true, auctionProductIds: [products.inAuction.id] },
  adding: { products: onTheShow, showQuickAdd: true, addingProductIds: [products.cardigan.id] },
  extrasHidden: { products: onTheShow, lotNumbers, showFavorites: false, showLotNumbers: false },
  relabelled: {
    products: onTheShow,
    lotNumbers,
    onScreenProductId: products.tee.id,
    showQuickAdd: true,
    auctionProductIds: [products.inAuction.id],
    buttonLabel: "Shop the live",
    buttonAccessibilityLabel: "Everything on this show",
    sheetTitle: "On the show",
    emptyMessage: "Nothing yet",
    onScreenLabel: "NOW",
    lotLabel: "#{lotNumber}",
    lotAccessibilityLabel: "number {lotNumber}",
    closeLabel: "Done",
    addFavoriteLabel: "Save",
    removeFavoriteLabel: "Unsave",
    addToCartLabel: "Add to Bag",
    addToCartAccessibilityLabel: "{addToCartLabel} {title}",
    soldOutLabel: "Gone",
    auctionLabel: "On auction",
    cartIcon: "bag-outline",
    buttonIcon: "pricetags-outline",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    products: onTheShow,
    lotNumbers,
    onScreenProductId: products.tee.id,
    showQuickAdd: true,
    auctionProductIds: [products.inAuction.id],
    buttonLabel: "",
    buttonAccessibilityLabel: "",
    sheetTitle: "",
    emptyMessage: "",
    onScreenLabel: "",
    lotLabel: "",
    lotAccessibilityLabel: "",
    closeLabel: "",
    addFavoriteLabel: "",
    removeFavoriteLabel: "",
    addToCartLabel: "",
    addToCartAccessibilityLabel: "",
    soldOutLabel: "",
    auctionLabel: "",
    cartIcon: "",
    buttonIcon: "",
  },
  restyled: {
    products: onTheShow,
    lotNumbers,
    onScreenProductId: products.tee.id,
    favoriteIds: [products.cardigan.id],
    favoriteColor: "#2E7D32",
    buttonColor: "colors.primary",
    buttonTextColor: "colors.onPrimary",
    badgeColor: "#F599B3",
    badgeTextColor: "#1C1714",
    lotColor: "#F5C451",
    lotTextColor: "#1C1714",
    sheetHeightPercent: 70,
    spacing: { marginLeft: 20, marginBottom: 4 } as TSpacing,
  },
  // The words on the sheet in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { emptyMessageColor: "#101010" },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    products: onTheShow,
    lotNumbers,
    onScreenProductId: products.tee.id,
    favoriteIds: [products.cardigan.id],
    showQuickAdd: true,
    buttonColor: "#12",
    buttonTextColor: "grey-ish",
    sheetColor: "",
    sheetTitleColor: "  ",
    badgeColor: 7 as unknown as string,
    badgeTextColor: "colors.",
    lotColor: "#12",
    lotTextColor: "white-ish",
    productTitleColor: "",
    priceColor: "  ",
    accentColor: "colors.",
    favoriteColor: "gold-ish",
  },
  badEmptyMessageColour: { products: [], emptyMessageColor: "#12" },
  // What a bad publish could send: words where numbers go, icons the app can't draw, a broken spacing.
  badLiveLayerValues: {
    products: onTheShow,
    sheetHeightPercent: "half" as unknown as number,
    buttonIcon: "not-an-icon",
    buttonColor: 4 as unknown as string,
    spacing: { paddingTop: "abc", marginLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  sheetTooTall: { products: onTheShow, sheetHeightPercent: 120 },

  // The button as a thumbnail: the featured tee is first, so it pictures the first other product, the cardigan.
  thumbnail: { products: onTheShow, lotNumbers, onScreenProductId: products.tee.id, buttonStyle: "thumbnail", buttonLabel: "Shop All" },
  // On an auction show, in the host's order: the tee is featured third, so it pictures the lot before it, the tote.
  thumbnailAuction: { products: onTheShow, lots, onScreenProductId: products.tee.id, buttonStyle: "thumbnail" },
  // Only the product on screen: the circle is drawn empty, and still opens the sheet.
  thumbnailNoOtherLot: { products: [products.tee], onScreenProductId: products.tee.id, buttonStyle: "thumbnail" },
  // The link before the featured product pictures the thumbnail with its own photo.
  thumbnailLink: { products: [products.tee, links.hoops], onScreenProductId: products.tee.id, buttonStyle: "thumbnail" },
  // What a bad publish could send for the style: a word it doesn't know.
  badButtonStyle: { products: onTheShow, buttonStyle: "round" as "pill" },
} satisfies Record<string, LiveShopButton01Props>;
