import type { Product } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { ProductGrid01Props } from "./index";

const dollars = (amount: string) => ({ amount, currencyCode: "USD" });

/** A photo on the CDN, by name. */
function photo(name: string) {
  return { url: `https://cdn.shopify.com/s/files/1/${name}.jpg`, altText: null, width: 1200, height: 1800 };
}

/** A variant in one colour, with a photo when `photoName` is given. */
function variant(id: number, color: string, photoName?: string, optionName = "Color"): Product["variants"][number] {
  return {
    id: `gid://shopify/ProductVariant/${id}`,
    title: color,
    sku: null,
    availableForSale: true,
    quantityAvailable: 5,
    price: dollars("42.99"),
    compareAtPrice: null,
    selectedOptions: [{ name: optionName, value: color }],
    image: photoName ? photo(photoName) : null,
  } as unknown as Product["variants"][number];
}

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
    priceRange: { min: dollars("42.99"), max: dollars("42.99") },
    compareAtPriceRange: null,
    options: [],
    variants: [],
    images: [],
    featuredImage: { url: `https://cdn.shopify.com/s/files/1/product-${id}.jpg`, altText: null, width: 1200, height: 1200 },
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
  santa: product(1, "Vintage Santa"),
  onSale: product(2, "Gilded Frame", {
    priceRange: { min: dollars("12.99"), max: dollars("12.99") },
    compareAtPriceRange: { min: dollars("19.99"), max: dollars("19.99") },
  }),
  withVideo: product(3, "Tree Ornaments", { hasVideo: true }),
  inAuction: product(4, "Auction Bowl", { tags: ["SEARCH-BLOCKED"] }),
  // Already sized by the SDK's imageTransform: drawn as it is.
  sizedPhoto: product(5, "Glass Pendant", {
    featuredImage: { url: "https://cdn.shopify.com/s/files/1/pendant_660x.jpg?v=2", altText: null, width: 660, height: 660 },
  }),
  noPhoto: product(6, "Mystery Box", { featuredImage: null }),
  soldOut: product(7, "Brass Candlestick", { availableForSale: false }),
  // Three photos, the featured one also first in the list.
  threePhotos: product(8, "Linen Dress", {
    featuredImage: photo("dress-front"),
    images: [photo("dress-front"), photo("dress-back"), photo("dress-side")],
  }),
  // Five colours: three the phone knows by name, Mustard and Tangerine only by their photos.
  fiveColors: product(9, "Cotton Tee", {
    options: [
      { id: "o1", name: "Color", values: ["Navy", "Sky Blue", "Mustard", "Black", "Tangerine"] },
      { id: "o2", name: "Size", values: ["S", "M"] },
    ],
    variants: [variant(91, "Navy"), variant(92, "Sky Blue"), variant(93, "Mustard", "tee-mustard"), variant(94, "Black"), variant(95, "Tangerine")],
  }),
  // A shop that calls the option "Colour".
  twoColours: product(10, "Wool Scarf", {
    options: [{ id: "o3", name: "Colour", values: ["Olive", "Beige"] }],
    variants: [variant(101, "Olive", undefined, "Colour"), variant(102, "Beige", undefined, "Colour")],
  }),
  // A metafield the app fetches with every product (sdk-shopify's `productMetafields`), for the line under the name.
  withFit: product(12, "Gold Bangle", { metafields: { "custom.fit": "  One Size  " } }),
  oneColor: product(11, "Plain Cap", {
    options: [{ id: "o4", name: "Color", values: ["Red"] }],
    variants: [variant(111, "Red")],
  }),
};

const cards = [products.santa, products.onSale, products.withVideo, products.inAuction];
/** One that can be bought, one sold out, one in an auction, and one more that can be bought. */
const quickAddCards = [products.santa, products.soldOut, products.inAuction, products.onSale];

/** Every part of a card that takes a colour: a sale, a sold-out, a video, an auction, a line under the name, both badges. */
const everyColourPart = {
  products: [products.santa, products.onSale, products.withVideo, products.inAuction, products.soldOut, products.withFit],
  subtitleMetafield: "custom.fit",
  showSoldOutBadge: true,
  showSaleBadge: true,
} satisfies ProductGrid01Props;

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  cards: { products: cards, favoriteIds: [products.onSale.id] },
  photos: { products: [products.santa, products.sizedPhoto, products.noPhoto] },
  loading: { loading: true },
  error: { error: true },
  empty: {},
  emptyWithoutMessage: { emptyLabel: "" },
  loadingNextPage: { products: cards, loadingMore: true },
  relabelled: {
    products: cards,
    favoriteIds: [products.onSale.id],
    playVideoLabel: "Watch {title}",
    addFavoriteLabel: "Save to wishlist",
    removeFavoriteLabel: "Take off wishlist",
  },
  loadingRelabelled: { loading: true, loadingLabel: "Finding gifts" },
  loadingNextPageRelabelled: { products: cards, loadingMore: true, loadingMoreLabel: "Finding more gifts" },
  screenReaderLabelsCleared: {
    products: cards,
    favoriteIds: [products.onSale.id],
    playVideoLabel: "",
    addFavoriteLabel: "",
    removeFavoriteLabel: "",
  },
  loadingLabelsCleared: { loading: true, loadingLabel: "" },
  hidden: { hidden: true, products: cards },
  badgesHidden: { products: cards, favoriteIds: [products.onSale.id], showFavorites: false, showVideoBadge: false, showFlag: false, showCompareAtPrice: false },
  quickAdd: { products: quickAddCards, showQuickAdd: true },
  // The screen is adding Vintage Santa.
  quickAddAdding: { products: quickAddCards, showQuickAdd: true, addingProductIds: [products.santa.id] },
  quickAddRelabelled: {
    products: quickAddCards,
    showQuickAdd: true,
    addingProductIds: [products.onSale.id],
    addToCartLabel: "Grab It",
    soldOutLabel: "All Gone",
    flagLabel: "Live Now",
    addToCartAccessibilityLabel: "{title}: {addToCartLabel}",
    addingLabel: "Putting it in your bag",
  },
  // Every label emptied by the PM.
  quickAddLabelsCleared: {
    products: quickAddCards,
    showQuickAdd: true,
    addingProductIds: [products.onSale.id],
    addToCartLabel: "",
    soldOutLabel: "",
    flagLabel: "",
    addToCartAccessibilityLabel: "",
    addingLabel: "",
  },
  ownIcons: {
    products: cards,
    favoriteIds: [products.onSale.id],
    showQuickAdd: true,
    quickAddStyle: "button",
    cartIcon: "bag-outline",
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
  },
  // Names the icon set doesn't have.
  unknownIcons: {
    products: cards,
    favoriteIds: [products.onSale.id],
    showQuickAdd: true,
    quickAddStyle: "button",
    cartIcon: "trolley",
    favoriteSavedIcon: "gold-star",
    favoriteNotSavedIcon: "",
  },
  // What a bad publish could send: words and out-of-range numbers in the numeric fields.
  badLiveLayerValues: {
    products: cards,
    columns: "7" as "1",
    titleLines: "nine" as "1",
    gap: -3,
    cardRadius: "round" as unknown as number,
    spacing: { paddingLeft: "wide", marginTop: -10 } as unknown as TSpacing,
  },

  // Whole photos rather than cropped; and a fit the grid doesn't know, from a bad publish.
  photosWhole: { products: [products.santa], imageFit: "contain" },
  // The 2026-10-08 card: photos to swipe through, the colours, and Add to Cart as a bar on the photo.
  swipePhotos: { products: [products.threePhotos, products.santa] },
  onePhotoEach: { products: [products.threePhotos], photosPerCard: 1 },
  // The app's Swipe Photos off, its default (ENG-958): the screens pass one photo a card, dots asked for or not.
  swipePhotosOff: { products: [products.threePhotos, products.santa], photosPerCard: 1, showPhotoDots: true },
  oneColumn: { products: [products.threePhotos, products.sizedPhoto], columns: "1" },
  colors: { products: [products.fiveColors, products.twoColours, products.oneColor] },
  colorsHidden: { products: [products.fiveColors], showColors: false },
  colorsTwoCircles: { products: [products.fiveColors], maxColorCircles: 2, moreColorsLabel: "and {count} more", colorsAccessibilityLabel: "In {count}: {names}" },
  quickAddAsButton: { products: quickAddCards, showQuickAdd: true, quickAddStyle: "button" },
  // The words on each fill in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { retryTextColor: "#101010", compareAtPriceColor: "#202020", soldOutButtonTextColor: "#303030" },
  photosBadFit: { products: [products.santa], imageFit: "stretch" as unknown as "cover" },
  // Every card's photo to the image cache (a list kept on the device: Favorites).
  prefetching: { products: [products.santa, products.sizedPhoto, products.noPhoto, products.threePhotos], prefetchPhotos: true },

  // A framed card: a border with rounded corners round the whole card, the whole photo, one photo with no
  // dots, no colours, the name and price 8 in from every edge with a small gap, and a fill inside the star.
  framedCards: {
    products: [products.santa, products.onSale, products.threePhotos, products.fiveColors],
    favoriteIds: [products.onSale.id],
    showCardBorder: true,
    cardRadius: 8,
    imageFit: "contain",
    photosPerCard: 1,
    showPhotoDots: false,
    showColors: false,
    textSpacing: { paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 },
    textGap: 3.5,
    favoriteFillColor: "colors.background",
  },
  // What a bad publish could send to the text's spacing, its gap and the star's fill.
  badTextValues: {
    products: [products.santa, products.fiveColors],
    textSpacing: { paddingTop: "wide", paddingLeft: -2 } as unknown as TSpacing,
    textGap: "big" as unknown as number,
    favoriteFillColor: 42 as unknown as string,
  },
  // A listing card centred on a white backdrop, with a line under the name, badges, and no price on a lot.
  listingLook: {
    products: [products.withFit, products.onSale, products.soldOut, products.inAuction],
    textAlign: "center",
    photoBackgroundColor: "#FFFFFF",
    subtitleMetafield: "custom.fit",
    subtitleColor: "colors.accent",
    showSoldOutBadge: true,
    showSaleBadge: true,
    hidePriceWhenFlagged: true,
    showFlag: false,
    favoriteColor: "colors.accent",
  },
  saleBadgeRelabelled: { products: [products.onSale], showSaleBadge: true, saleBadgeLabel: "{amount} off" },
  // The auction badge, when shown, is the only badge: no sold-out or saving badge beside it.
  flagBeatsBadges: { products: [products.inAuction], showSoldOutBadge: true, showSaleBadge: true },
  // What a bad publish could send to the new options.
  badCardOptions: {
    products: [products.withFit, products.onSale, products.soldOut],
    textAlign: "right" as unknown as "left",
    subtitleMetafield: 42 as unknown as string,
    showSoldOutBadge: "yes" as unknown as boolean,
    showSaleBadge: true,
    saleBadgeLabel: "",
    hidePriceWhenFlagged: "yes" as unknown as boolean,
    favoriteColor: "  ",
  },
  // A stock badge: Out of Stock on a product that can't be bought, Unavailable on one the screen marks gone
  // (drawn from what the device kept), with the sold-out and saving badges on too, which it beats.
  stockBadges: {
    products: [products.santa, products.soldOut, products.onSale, products.inAuction],
    unavailableProductIds: [products.onSale.id],
    showStockBadge: true,
    showSoldOutBadge: true,
    showSaleBadge: true,
    stockBadgeColor: "#d9d9d9",
    stockBadgeTextColor: "#0A0A0A",
  },
  stockBadgesRelabelled: {
    products: [products.soldOut, products.santa],
    unavailableProductIds: [products.santa.id],
    showStockBadge: true,
    outOfStockBadgeLabel: "Gone for now",
    unavailableBadgeLabel: "No longer sold",
  },
  // The auction badge, when shown, still beats the stock badge.
  flagBeatsStockBadge: { products: [products.inAuction], unavailableProductIds: [products.inAuction.id], showStockBadge: true },
  // A product the screen marks unavailable, with the stock badge off (the default): no badge, and it still opens nothing.
  unavailableWithoutBadge: {
    products: [products.santa, products.onSale],
    unavailableProductIds: [products.santa.id],
    showQuickAdd: true,
  },
  // What a bad publish could send to the stock badge: "yes" isn't on, and cleared words fall back.
  badStockBadge: {
    products: [products.soldOut, products.santa],
    unavailableProductIds: [products.santa.id],
    showStockBadge: "yes" as unknown as boolean,
    showSoldOutBadge: true,
  },
  stockBadgeLabelsCleared: {
    products: [products.soldOut, products.santa],
    unavailableProductIds: [products.santa.id],
    showStockBadge: true,
    outOfStockBadgeLabel: "",
    unavailableBadgeLabel: "",
  },

  // Every part that takes a colour: a sale, a sold-out, a video, an auction and a line under the name; Add to Cart's bar.
  everyColourPart: { ...everyColourPart },
  // The PM's colours as the theme's six, each where it differs from the tile's own.
  themeColours: {
    ...everyColourPart,
    cardColor: "colors.primary",
    photoBackgroundColor: "colors.onBackground",
    productTitleColor: "colors.onPrimary",
    priceColor: "colors.onAccent",
    compareAtPriceColor: "colors.background",
    subtitleColor: "colors.onPrimary",
    favoriteColor: "colors.onPrimary",
    soldOutBadgeColor: "colors.primary",
    soldOutBadgeTextColor: "colors.onPrimary",
    saleBadgeColor: "colors.background",
    saleBadgeTextColor: "colors.onBackground",
    stockBadgeColor: "colors.accent",
    stockBadgeTextColor: "colors.onAccent",
    quickAddBarColor: "colors.background",
    quickAddBarTextColor: "colors.onBackground",
    soldOutButtonTextColor: "colors.onPrimary",
    accentColor: "colors.background",
    retryTextColor: "colors.onBackground",
  },
  // What a bad publish could send to every colour: hexes cut short or of no colour, words, blanks, a number, a name cut short.
  badColours: {
    ...everyColourPart,
    cardColor: "#12",
    photoBackgroundColor: "grey-ish",
    productTitleColor: "  ",
    priceColor: 7 as unknown as string,
    compareAtPriceColor: "colors.",
    subtitleColor: "#GGGGGG",
    favoriteColor: "",
    favoriteFillColor: "#12",
    soldOutBadgeColor: "grey-ish",
    soldOutBadgeTextColor: "  ",
    saleBadgeColor: 7 as unknown as string,
    saleBadgeTextColor: "colors.",
    stockBadgeColor: "#GGGGGG",
    stockBadgeTextColor: "",
    quickAddBarColor: "#12",
    quickAddBarTextColor: "grey-ish",
    soldOutButtonTextColor: "  ",
    accentColor: 7 as unknown as string,
    retryTextColor: "colors.",
  },
} satisfies Record<string, ProductGrid01Props>;
