import type { TNumber, TSpacing } from "@tiledev/types";
import type { ProductCarousel01Props } from "./index";
import type { ProductWithRating } from "./ProductCard";

const dollars = (amount: string) => ({ amount, currencyCode: "USD" });

/** A product as the store sends it; only what a card reads has a value. No stars unless a fixture gives them. */
function product(id: number, title: string, overrides: Partial<ProductWithRating> = {}): ProductWithRating {
  return {
    id: `gid://shopify/Product/${id}`,
    handle: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    title,
    description: "",
    descriptionHtml: "",
    vendor: "Example Store",
    productType: "",
    tags: [],
    totalInventory: 50,
    availableForSale: true,
    priceRange: { min: dollars("42.99"), max: dollars("42.99") },
    compareAtPriceRange: null,
    options: [],
    variants: [],
    images: [],
    featuredImage: { url: `https://cdn.shopify.com/s/files/1/product-${id}_660x.jpg`, altText: null, width: 660, height: 660 },
    onlineStoreUrl: null,
    mediaContentTypes: [],
    hasVideo: false,
    media: [],
    metafields: {},
    rating: null,
    updatedAt: "2026-10-01T00:00:00Z",
    createdAt: "2026-09-01T00:00:00Z",
    ...overrides,
  };
}

export const products = {
  wrapTop: product(11, "Sage Linen Wrap Top"),
  onSale: product(12, "Gilded Oval Mirror", {
    priceRange: { min: dollars("34.99"), max: dollars("34.99") },
    compareAtPriceRange: { min: dollars("48.00"), max: dollars("48.00") },
  }),
  // No featured image: the card takes the product's first image.
  firstImageOnly: product(13, "Pearl Drop Earrings", {
    featuredImage: null,
    images: [{ url: "https://cdn.shopify.com/s/files/1/earrings-front_660x.jpg", altText: null, width: 660, height: 660 }],
  }),
  noPhoto: product(14, "Mystery Gift Box", { featuredImage: null }),
  soldOut: product(15, "Velvet Hair Bow", { availableForSale: false, totalInventory: 0 }),
  // On sale and sold out: the sold-out badge wins.
  soldOutOnSale: product(16, "Silk Square Scarf", {
    availableForSale: false,
    totalInventory: 0,
    priceRange: { min: dollars("20.00"), max: dollars("20.00") },
    compareAtPriceRange: { min: dollars("30.00"), max: dollars("30.00") },
  }),
  cardigan: product(17, "Ribbed Knit Cardigan", { priceRange: { min: dollars("58.00"), max: dollars("58.00") } }),
  tote: product(18, "Woven Straw Tote", {
    priceRange: { min: dollars("39.00"), max: dollars("39.00") },
    compareAtPriceRange: { min: dollars("52.00"), max: dollars("52.00") },
  }),
  skirt: product(19, "Pleated Midi Skirt", { priceRange: { min: dollars("64.50"), max: dollars("64.50") } }),
  // Three left: low in stock, and on sale.
  lastFew: product(20, "Linen Bucket Hat", {
    totalInventory: 3,
    priceRange: { min: dollars("26.50"), max: dollars("26.50") },
    compareAtPriceRange: { min: dollars("52.99"), max: dollars("52.99") },
  }),
  // Stars from the store's review metafields (sdk-shopify 0.20.0): 4.6 of 5 from 12 reviews.
  wellReviewed: product(21, "Cotton Market Bag", { rating: { value: 4.6, scaleMax: 5, count: 12 } }),
  // A 10-point scale: 7 of 10 is 3.5 stars; the review app wrote no count.
  tenPointScale: product(22, "Clay Bud Vase", { rating: { value: 7, scaleMax: 10, count: 0 } }),
};

/** Six products with photos, one on sale and one sold out: what the layouts are shown with. */
const showcase = [products.wrapTop, products.cardigan, products.onSale, products.tote, products.skirt, products.soldOut];
/** A summer campaign photo behind the cards. */
const campaignPicture = "https://cdn.shopify.com/s/files/1/files/summer-campaign_1200x.jpg";
/** Four products from a collection: one on sale, one with only a first image, one with no photo. */
const collection = [products.wrapTop, products.onSale, products.firstImageOnly, products.noPhoto];
/** Two that can be bought and one sold out. */
const quickAddCards = [products.wrapTop, products.soldOut, products.onSale];
/** A collection's first page as the screen could pass it: more than the row ever shows. */
export const fourteenProducts = Array.from({ length: 14 }, (_, index) => product(100 + index, `Cotton Tee No. ${index + 1}`));
/** A row's products: one to buy, one on sale, one sold out. */
const railProducts = [products.wrapTop, products.onSale, products.soldOut];
/** One with stars and a count, one with stars and no count, one with none. */
const reviewed = [products.wellReviewed, products.tenPointScale, products.wrapTop];

const openCollection = () => undefined;

/** Every part of the section that takes a colour: the heading, View All, every badge, the stars, the favourites, Add to Cart. */
const everyColourPart = {
  title: "New In",
  products: [products.wrapTop, products.onSale, products.soldOut, products.lastFew, products.wellReviewed],
  onPressViewAll: openCollection,
  showRating: true,
  showFavorites: true,
  showSoldOutBadge: true,
  showSaleBadge: true,
  showLowStockBadge: true,
} satisfies ProductCarousel01Props;

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // What a dropped tile draws before the PM sets anything: only the screen's data and callbacks.
  fieldsUnset: { products: collection, onPressViewAll: openCollection },
  row: { collectionHandle: "summer", products: collection, onPressViewAll: openCollection },

  // Each layout, drawn with values only (its layout's picture; the Store's picture is `bordered`).
  cards: { collectionHandle: "new-in", title: "New In", products: showcase, onPressViewAll: openCollection, layout: "cards" },
  // Bordered cards: square-cornered, centred words, a filled Add to Cart inside the card's spacing.
  bordered: {
    collectionHandle: "new-arrivals",
    title: "New Arrivals",
    products: showcase,
    onPressViewAll: openCollection,
    layout: "bordered",
    cardWidthFraction: 0.56,
    textAlign: "center",
    cardRadius: 0,
    cardColor: "colors.background",
    cardSpacing: { paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 10 },
    textSpacing: { paddingTop: 4, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 },
    showQuickAdd: true,
    quickAddButton: "filled",
  },
  // Thin cards: a small photo at the left, the name and price beside it, Add to Cart under them.
  photoBeside: {
    collectionHandle: "trending",
    title: "Trending",
    products: showcase,
    onPressViewAll: openCollection,
    layout: "photoBeside",
    cardWidthFraction: 0.6,
    photoPlacement: "beside",
    besidePhotoWidth: 88,
    cardRadius: 0,
    cardSpacing: { paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 },
    showQuickAdd: true,
    quickAddButton: "filled",
  },
  // Round photos with only the name under them, centred, on no card, and a + on each.
  roundPhotos: {
    collectionHandle: "skincare",
    title: "Skincare",
    products: showcase,
    onPressViewAll: openCollection,
    layout: "roundPhotos",
    cardWidthFraction: 0.3,
    photoShape: "circle",
    showPrice: false,
    textAlign: "center",
    showCardBorder: false,
    cardColor: "colors.background",
    showQuickAdd: true,
    quickAddButton: "plusOnPhoto",
  },
  // A large picture, the cards (photo beside the words, with Add to Cart) over its lower part.
  overPicture: {
    collectionHandle: "skincare",
    products: showcase,
    showTitle: false,
    showViewAll: false,
    onPressViewAll: openCollection,
    layout: "overPicture",
    backgroundImageUrl: campaignPicture,
    backgroundImageHeight: 300,
    cardsOverlap: 110,
    cardWidthFraction: 0.6,
    photoPlacement: "beside",
    besidePhotoWidth: 88,
    cardRadius: 0,
    cardSpacing: { paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 },
    showQuickAdd: true,
    quickAddButton: "filled",
    addToCartLabel: "ADD TO CART",
  },

  // The products are being read and none are known yet.
  loading: { collectionHandle: "summer", products: [], loading: true, onPressViewAll: openCollection },
  loadingRelabelled: { collectionHandle: "summer", products: [], loading: true, loadingLabel: "Fetching the collection" },
  loadingLabelCleared: { collectionHandle: "summer", products: [], loading: true, loadingLabel: "" },
  // The products couldn't be read.
  error: { collectionHandle: "summer", products: [], error: true, onRetry: () => undefined, onPressViewAll: openCollection },
  errorRelabelled: { collectionHandle: "summer", products: [], error: true, onRetry: () => undefined, errorLabel: "These didn't load", retryLabel: "Try Again" },
  errorLabelsCleared: { collectionHandle: "summer", products: [], error: true, onRetry: () => undefined, errorLabel: "", retryLabel: "" },
  // The screen gives Retry nothing to do: the line alone.
  errorWithNoRetry: { collectionHandle: "summer", products: [], error: true },
  // A refresh failed with the cards already on screen: they stay.
  errorWithProducts: { collectionHandle: "summer", products: collection, error: true, onRetry: () => undefined },
  // A collection with no products.
  emptyCollection: { collectionHandle: "summer", products: [] },
  // No collection chosen: the screen reads nothing.
  noCollection: { products: [] },
  sectionHidden: { products: collection, hide: true },
  sectionHiddenWhileFailing: { products: [], error: true, hide: true },
  headingHidden: { products: collection, showTitle: false },
  ownHeading: { products: collection, title: "Summer Edit" },
  // The PM emptied the heading: no heading, never an empty one.
  headingCleared: { products: collection, title: "  " },
  // The heading centred: alone, beside View All, and on a pill.
  headingCentred: { products: collection, title: "Summer Edit", titleAlign: "center" },
  headingCentredBesideViewAll: { products: collection, title: "Summer Edit", titleAlign: "center", onPressViewAll: openCollection },
  headingCentredOnPill: { products: collection, title: "SALE", titleAlign: "center", titleOnPill: true },
  compareAtHidden: { products: collection, showCompareAtPrice: false },
  // The struck-through price in the PM's own colour (§6.2 rule 17), spread over another state's props.
  ownTextColors: { compareAtPriceColor: "#101010" },
  // The PM's other card settings, each inside its range.
  ownCardShape: {
    products: collection,
    imageAspectRatio: "4:5",
    titleLines: "1",
    cardWidthFraction: 0.5,
    cardRadius: 12,
    showCardBorder: false,
  },
  // How many show: 8 by default, the PM's number, held to 2–12.
  manyProducts: { products: fourteenProducts },
  fewerProducts: { products: fourteenProducts, productCount: 3 },
  mostProducts: { products: fourteenProducts, productCount: 12 },
  productCountTooBig: { products: fourteenProducts, productCount: 40 },
  productCountTooSmall: { products: fourteenProducts, productCount: 1 },
  badProductCount: { products: fourteenProducts, productCount: "all" as unknown as TNumber },
  quickAdd: { products: quickAddCards, showQuickAdd: true },
  // The screen is adding the Sage Linen Wrap Top.
  quickAddAdding: { products: quickAddCards, showQuickAdd: true, addingProductIds: [products.wrapTop.id] },
  quickAddRelabelled: {
    products: quickAddCards,
    showQuickAdd: true,
    addingProductIds: [products.onSale.id],
    addToCartLabel: "Grab It",
    soldOutLabel: "All Gone",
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
    addToCartAccessibilityLabel: "",
    addingLabel: "",
  },
  ownCartIcon: { products: quickAddCards, showQuickAdd: true, cartIcon: "bag-outline" },
  // A name the icon set doesn't have.
  unknownCartIcon: { products: quickAddCards, showQuickAdd: true, cartIcon: "trolley" },
  // The filled Add to Cart, with one product being added.
  filledQuickAdd: { products: quickAddCards, showQuickAdd: true, quickAddButton: "filled", addingProductIds: [products.onSale.id] },
  // Filled, inside the card's spacing: the plate lines up with the photo.
  filledQuickAddInsideCardSpacing: {
    products: quickAddCards,
    showQuickAdd: true,
    quickAddButton: "filled",
    cardSpacing: { paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 10 },
  },
  // The PM's own Add to Cart colours, outlined.
  ownQuickAddColors: {
    products: quickAddCards,
    showQuickAdd: true,
    quickAddColor: "#3E2723",
    quickAddTextColor: "#5D4037",
    soldOutButtonColor: "#BDBDBD",
    soldOutButtonTextColor: "#9E9E9E",
  },
  // A row of centred cards with the favourite icon and both badges.
  listingLook: {
    products: railProducts,
    favoriteIds: [products.onSale.id],
    showFavorites: true,
    showSoldOutBadge: true,
    showSaleBadge: true,
    textAlign: "center",
    onPressViewAll: openCollection,
  },
  // The PM's own View All: words, colours, a thicker border and round corners.
  ownViewAll: {
    products: collection,
    onPressViewAll: openCollection,
    viewAllLabel: "Shop All",
    viewAllAccessibilityLabel: "See every product in {title}",
    viewAllColor: "#2B4C7E",
    viewAllBorderColor: "#9AB3D5",
    viewAllBorderWidth: 2,
    viewAllCornerRadius: 12,
    viewAllTypography: { fontSize: 14 },
  },
  viewAllOff: { products: collection, showViewAll: false, onPressViewAll: openCollection },
  // View All with the heading hidden: the button alone, at the right.
  viewAllWithoutHeading: { products: collection, showTitle: false, onPressViewAll: openCollection },
  // The heading emptied: View All is named by its words alone.
  viewAllWithHeadingCleared: { products: collection, title: "", onPressViewAll: openCollection },
  // The screen gives View All nowhere to go.
  viewAllWithNoAction: { products: collection },
  // View All under the cards, in the middle.
  viewAllUnderCards: { products: showcase, title: "Denim", onPressViewAll: openCollection, viewAllPlacement: "underCards", viewAllBorderWidth: 0 },
  // The PM's own favourite icons, screen-reader words and colours.
  ownFavorites: {
    products: quickAddCards,
    favoriteIds: [products.onSale.id],
    showFavorites: true,
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    addFavoriteLabel: "Save to wishlist",
    removeFavoriteLabel: "Take off wishlist",
    favoriteColor: "#C2185B",
    favoriteBackgroundColor: "#FCE4EC",
  },
  // The PM's own badge words, colours and size.
  ownBadges: {
    products: [products.onSale, products.soldOut],
    showSoldOutBadge: true,
    showSaleBadge: true,
    saleBadgeLabel: "{amount} off",
    saleBadgeColor: "#2E7D32",
    saleBadgeTextColor: "#F1F8E9",
    soldOutBadgeColor: "#424242",
    soldOutBadgeTextColor: "#FAFAFA",
    badgeTypography: { fontSize: 14 },
  },
  // A product both sold out and on sale: one badge, sold out.
  soldOutBeatsSaving: { products: [products.soldOutOnSale], showSoldOutBadge: true, showSaleBadge: true },
  // The PM's own gap, card border and room inside the card (the badge and the favourite icon move with the photo).
  ownCardLook: {
    products: [products.wrapTop, products.onSale],
    gap: 20,
    cardBorderColor: "#D7CCC8",
    cardSpacing: { paddingTop: 6, paddingRight: 4, paddingLeft: 4 },
    showFavorites: true,
    showSaleBadge: true,
  },
  // The PM's room round the name and price, and the gap between them.
  ownTextSpacing: { products: collection, textSpacing: { paddingTop: 10, paddingBottom: 4 }, textGap: 6 },

  // The saving as a percent, and where the badge sits.
  savingAsPercent: { products: [products.onSale, products.tote], showSaleBadge: true, saleBadgeLabel: "Save {percent}" },
  badgeBottomRight: { products: [products.onSale, products.soldOut], showSaleBadge: true, showSoldOutBadge: true, badgePlacement: "photoBottomRight" },
  // At the photo's foot with a + there: the badge sits over the +.
  badgeBottomRightOverPlus: {
    products: [products.onSale],
    showSaleBadge: true,
    badgePlacement: "photoBottomRight",
    showQuickAdd: true,
    quickAddButton: "plusOnPhoto",
  },
  // With the photo beside the words: on that photo's foot.
  badgeBottomRightBesideWords: { products: [products.onSale], showSaleBadge: true, badgePlacement: "photoBottomRight", photoPlacement: "beside", besidePhotoWidth: 100 },
  badgeBesidePrice: { products: [products.onSale, products.soldOut], showSaleBadge: true, showSoldOutBadge: true, badgePlacement: "besidePrice" },
  // Beside the price with the price hidden: on the price's line, alone.
  badgeBesideHiddenPrice: { products: [products.onSale], showSaleBadge: true, badgePlacement: "besidePrice", showPrice: false },
  // Low in stock: 3 left of the threshold's 10; 50 aren't low; sold out isn't low.
  lowStock: { products: [products.lastFew, products.wrapTop, products.soldOut], showLowStockBadge: true },
  // The PM's words, colours and threshold: 50 or fewer is low.
  ownLowStock: {
    products: [products.lastFew, products.wrapTop],
    showLowStockBadge: true,
    lowStockLabel: "LOW STOCK",
    lowStockThreshold: 50,
    lowStockBadgeColor: "#FFFFFF",
    lowStockBadgeTextColor: "#F7B6C2",
  },
  // Low stock wins over the saving; sold out wins over both.
  lowStockBeatsSaving: { products: [products.lastFew, products.soldOutOnSale], showLowStockBadge: true, showSaleBadge: true, showSoldOutBadge: true },
  // The favourite beside Add to Cart, on a soft square: outlined, filled, and with the photo beside the words.
  heartBesideButton: {
    products: quickAddCards,
    favoriteIds: [products.wrapTop.id],
    showFavorites: true,
    favoritePlacement: "besideButton",
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    showQuickAdd: true,
  },
  heartBesideFilledButton: {
    products: quickAddCards,
    showFavorites: true,
    favoritePlacement: "besideButton",
    showQuickAdd: true,
    quickAddButton: "filled",
    cardSpacing: { paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 10 },
  },
  heartBesideButtonBesidePhoto: { products: quickAddCards, showFavorites: true, favoritePlacement: "besideButton", showQuickAdd: true, photoPlacement: "beside" },
  // With no Add to Cart at the card's foot (none, or a + on the photo): on the photo.
  heartBesideNoButton: { products: quickAddCards, showFavorites: true, favoritePlacement: "besideButton", showQuickAdd: false },
  heartBesidePlusOnPhoto: { products: quickAddCards, showFavorites: true, favoritePlacement: "besideButton", showQuickAdd: true, quickAddButton: "plusOnPhoto" },
  // Star ratings: off by default.
  ratingsOff: { products: reviewed },
  ratings: { products: reviewed, showRating: true },
  // The PM's words, screen-reader words and colours.
  ownRatings: {
    products: reviewed,
    showRating: true,
    ratingLabel: "{rating} | {count} Reviews",
    ratingAccessibilityLabel: "{rating} stars from {count} reviews",
    ratingColor: "#F5B301",
    ratingTextColor: "#212121",
    ratingTypography: { fontSize: 13 },
  },
  // Emptied words: the stars alone; centred cards: the stars centred.
  ratingsWithoutWords: { products: reviewed, showRating: true, ratingLabel: "", textAlign: "center" },
  // What a bad publish could send: words for the switch (off), and ratings the store wrote wrong.
  ratingsOnAsWords: { products: reviewed, showRating: "yes" as unknown as boolean },
  badRatings: {
    products: [
      product(30, "Odd Rating", { rating: { value: 9, scaleMax: 0, count: 3 } }),
      product(31, "Wordy Rating", { rating: { value: "four" as unknown as number, scaleMax: 5, count: 2 } }),
      product(32, "Too Many Stars", { rating: { value: 12, scaleMax: 5, count: -4 } }),
    ],
    showRating: true,
    ratingLabel: 42 as unknown as string,
    ratingAccessibilityLabel: "",
  },

  // Old catalog looks the new options draw (docs/design/product-tiles.md).
  // Product Carousel With Discount: a percent saving at the photo's foot, the heart beside a filled Add to Cart.
  discountCarousel: {
    collectionHandle: "most-popular",
    title: "Most Popular",
    products: showcase,
    favoriteIds: [products.onSale.id],
    showViewAll: false,
    onPressViewAll: openCollection,
    imageAspectRatio: "3:4",
    cardRadius: 12,
    showCardBorder: false,
    cardColor: "colors.background",
    showSaleBadge: true,
    saleBadgeLabel: "Save {percent}",
    saleBadgeColor: "colors.background",
    saleBadgeTextColor: "colors.onBackground",
    badgePlacement: "photoBottomRight",
    showFavorites: true,
    favoritePlacement: "besideButton",
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    favoriteColor: "#5D3427",
    showQuickAdd: true,
    quickAddButton: "filled",
    quickAddColor: "#5D3427",
  },
  // Smart Product Carousel 03: a red saving chip beside the price.
  savingBesidePriceRail: {
    collectionHandle: "trending",
    title: "TRENDING",
    products: railProducts,
    onPressViewAll: openCollection,
    layout: "bordered",
    cardWidthFraction: 0.56,
    textAlign: "center",
    cardRadius: 0,
    cardColor: "colors.background",
    cardSpacing: { paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 10 },
    textSpacing: { paddingTop: 4, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 },
    showSaleBadge: true,
    saleBadgeLabel: "Save {percent}",
    saleBadgeColor: "#D9534F",
    saleBadgeTextColor: "#FFFFFF",
    badgePlacement: "besidePrice",
    showQuickAdd: true,
    quickAddButton: "filled",
    quickAddColor: "colors.onBackground",
    soldOutLabel: "OUT OF STOCK",
  },
  // Smart Product Carousel with ratings: stars and a review count under the price.
  ratingsRail: {
    collectionHandle: "new-arrivals",
    title: "New Arrivals",
    products: [products.wellReviewed, products.onSale, products.tenPointScale],
    favoriteIds: [products.wellReviewed.id],
    onPressViewAll: openCollection,
    layout: "bordered",
    cardWidthFraction: 0.56,
    textAlign: "center",
    cardRadius: 0,
    cardColor: "colors.background",
    cardSpacing: { paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 10 },
    textSpacing: { paddingTop: 4, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 },
    showRating: true,
    ratingLabel: "{rating} | {count} Reviews",
    ratingColor: "#F5B301",
    ratingTextColor: "colors.onBackground",
    showFavorites: true,
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    showQuickAdd: true,
    quickAddButton: "filled",
    quickAddColor: "#D6457F",
  },

  // Looks drawn with values only, as ProductSection01's (docs/design/product-tiles.md).
  // A rail of borderless cards about 180 wide: 5:7 photos, "Save $X" and "Out of Stock" ribbons, accent
  // hearts, and no Add to Cart.
  ribbonRailLook: {
    collectionHandle: "just-in",
    products: railProducts,
    favoriteIds: [products.onSale.id],
    onPressViewAll: openCollection,
    title: "JUST IN",
    productCount: 6,
    cardWidthFraction: 0.46,
    imageAspectRatio: "5:7",
    imageFit: "cover",
    titleLines: "2",
    cardRadius: 0,
    showCardBorder: false,
    cardColor: "colors.background",
    textAlign: "center",
    textSpacing: { paddingTop: 4, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 },
    textGap: 4,
    gap: 14,
    spacing: { marginTop: 2, marginBottom: 22 },
    titleTypography: { fontSize: 18, fontWeight: "700", letterSpacing: 1 },
    productTitleTypography: { fontSize: 14, fontWeight: "700" },
    priceTypography: { fontSize: 14, fontWeight: "400" },
    viewAllBorderWidth: 0.75,
    viewAllTypography: { fontSize: 12, fontWeight: "400" },
    showFavorites: true,
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    favoriteColor: "colors.accent",
    favoriteBackgroundColor: "colors.background",
    showSaleBadge: true,
    saleBadgeColor: "colors.onBackground",
    saleBadgeTextColor: "colors.background",
    showSoldOutBadge: true,
    soldOutLabel: "Out of Stock",
    soldOutBadgeColor: "#00000014",
    soldOutBadgeTextColor: "colors.onBackground",
    badgeTypography: { fontSize: 12 },
    showQuickAdd: false,
  },

  // What a bad publish could send: words and values off the list in the numeric and enum fields.
  badLiveLayerValues: {
    products: collection,
    cardWidthFraction: "half" as unknown as TNumber,
    imageAspectRatio: "tall",
    titleLines: "nine" as "1",
    cardRadius: "round" as unknown as TNumber,
    spacing: { marginTop: "abc", paddingLeft: -4, marginBottom: "8" } as unknown as TSpacing,
  },
  // ...and numbers past each slider's end.
  badNumbersTooBig: { products: collection, cardWidthFraction: 2, cardRadius: 99, titleLines: "7" as "1" },
  // What a bad publish could send for the text spacing and the gap.
  badTextSpacing: {
    products: collection,
    textSpacing: { paddingTop: "abc", paddingLeft: -4, paddingBottom: "6" } as unknown as TSpacing,
    textGap: "wide" as unknown as TNumber,
  },
  // What a bad publish could send to the options that are on or off, and to the words.
  badNewOptions: {
    products: railProducts,
    showQuickAdd: true,
    textAlign: "right" as unknown as "left",
    titleAlign: "right" as unknown as "left",
    quickAddButton: "ghost" as unknown as "outlined",
    showSoldOutBadge: "yes" as unknown as boolean,
    showSaleBadge: true,
    saleBadgeLabel: "",
    showLowStockBadge: "yes" as unknown as boolean,
    badgePlacement: "middle" as unknown as "photoTopLeft",
    showFavorites: "yes" as unknown as boolean,
    onPressViewAll: openCollection,
    viewAllLabel: "",
    viewAllAccessibilityLabel: 42 as unknown as string,
    viewAllBorderWidth: "thick" as unknown as TNumber,
    viewAllCornerRadius: "round" as unknown as TNumber,
    gap: "wide" as unknown as TNumber,
    title: 7 as unknown as string,
  },
  // ...and the numbers past each slider's end, and under it.
  newNumbersTooBig: { products: collection, onPressViewAll: openCollection, gap: 99, viewAllBorderWidth: 9, viewAllCornerRadius: 99, textGap: 99 },
  newNumbersTooSmall: { products: collection, onPressViewAll: openCollection, gap: 0, viewAllBorderWidth: -1, viewAllCornerRadius: -4 },
  // A low-stock threshold that isn't a number, past its end, and under it.
  badLowStockThreshold: { products: [products.lastFew, products.wrapTop], showLowStockBadge: true, lowStockThreshold: "few" as unknown as TNumber },
  lowStockThresholdTooBig: { products: [products.lastFew, products.wrapTop], showLowStockBadge: true, lowStockThreshold: 999 },
  lowStockThresholdTooSmall: { products: [products.lastFew], showLowStockBadge: true, lowStockThreshold: -3 },

  // A row of thin cards: a small photo at the left, the name and price beside it.
  photoBesideWords: {
    collectionHandle: "bestsellers",
    products: showcase,
    title: "Bestsellers",
    onPressViewAll: openCollection,
    photoPlacement: "beside",
    besidePhotoWidth: 64,
    cardWidthFraction: 0.46,
    cardRadius: 0,
    cardBorderColor: "#E8E8E8",
    textAlign: "left",
  },
  // The photo beside the words, with a filled Add to Cart under the price.
  photoBesideWithAddToCart: {
    collectionHandle: "trending",
    products: showcase,
    title: "TRENDING",
    onPressViewAll: openCollection,
    photoPlacement: "beside",
    besidePhotoWidth: 88,
    cardWidthFraction: 0.6,
    cardRadius: 0,
    cardSpacing: { paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 },
    showQuickAdd: true,
    quickAddButton: "filled",
    quickAddColor: "colors.onBackground",
    addToCartLabel: "Add to cart",
  },
  // Round photos with only the name under them, centred, on no card.
  circlePhotos: {
    collectionHandle: "skincare",
    products: showcase,
    title: "TITLE",
    titleTypography: { fontSize: 18, fontWeight: "500", letterSpacing: 3 },
    showViewAll: false,
    onPressViewAll: openCollection,
    cardWidthFraction: 0.3,
    photoShape: "circle",
    showPrice: false,
    showCardBorder: false,
    cardColor: "colors.background",
    textAlign: "center",
    productTitleTypography: { fontSize: 14, fontWeight: "400" },
  },
  // Tall oval photos, the name and a bold price under each, and an Explore link.
  ovalPhotos: {
    collectionHandle: "dog-beds",
    products: showcase,
    title: "Dog Beddings",
    onPressViewAll: openCollection,
    viewAllLabel: "Explore",
    viewAllBorderWidth: 0,
    cardWidthFraction: 0.32,
    imageAspectRatio: "2:3",
    photoShape: "oval",
    showCardBorder: false,
    cardColor: "colors.background",
    titleLines: "1",
    priceTypography: { fontSize: 15, fontWeight: "700" },
  },
  // A row with a + on each photo (greyed on the sold-out one) and a heart.
  plusOnPhoto: {
    collectionHandle: "new-in",
    products: showcase,
    favoriteIds: [products.cardigan.id],
    title: "TITLE HERE",
    onPressViewAll: openCollection,
    viewAllCornerRadius: 8,
    imageAspectRatio: "4:5",
    cardRadius: 12,
    textAlign: "center",
    showFavorites: true,
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    favoriteColor: "colors.onBackground",
    favoriteBackgroundColor: "colors.background",
    showQuickAdd: true,
    quickAddButton: "plusOnPhoto",
    quickAddColor: "colors.onBackground",
  },
  // The heart in a circle at the right of each name, not on the photo.
  heartBesideName: {
    collectionHandle: "lighting",
    products: showcase,
    favoriteIds: [products.wrapTop.id],
    title: "Lighting",
    onPressViewAll: openCollection,
    viewAllBorderWidth: 0,
    cardWidthFraction: 0.56,
    imageAspectRatio: "4:5",
    cardRadius: 16,
    showCardBorder: false,
    cardColor: "colors.background",
    showFavorites: true,
    favoritePlacement: "besideName",
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    favoriteColor: "colors.onBackground",
    favoriteBackgroundColor: "#F1F1F1",
    showSaleBadge: true,
  },
  // The heading on a rounded patch of colour, a SALE tag.
  headingOnPill: {
    collectionHandle: "sale",
    products: showcase,
    title: "SALE",
    titleOnPill: true,
    titlePillColor: "#8D6E63",
    onPressViewAll: openCollection,
    viewAllBorderWidth: 0,
    showSaleBadge: true,
  },

  // The photo beside the words with the outlined Add to Cart, and with the favourite on the photo.
  photoBesideOutlinedAddToCart: { products: quickAddCards, photoPlacement: "beside", showQuickAdd: true, showFavorites: true },
  // The + while its product is being added, and with the photo beside the words.
  plusOnPhotoAdding: { products: quickAddCards, showQuickAdd: true, quickAddButton: "plusOnPhoto", addingProductIds: [products.wrapTop.id] },
  plusOnPhotoBesideWords: { products: quickAddCards, showQuickAdd: true, quickAddButton: "plusOnPhoto", photoPlacement: "beside", besidePhotoWidth: 100 },
  // The heart beside the name with the photo beside the words, and with an arrow.
  heartBesideNameBesidePhoto: { products: quickAddCards, showFavorites: true, favoritePlacement: "besideName", photoPlacement: "beside" },
  heartBesideNameWithArrow: { products: quickAddCards, showFavorites: true, favoritePlacement: "besideName", showArrow: true, imageAspectRatio: "4:5" },
  // The heading on a pill beside View All, and alone.
  headingOnPillAlone: { products: collection, title: "SALE", titleOnPill: true },
  // The picture while the products load: the spinner under it, not over it.
  pictureWhileLoading: { products: [], loading: true, layout: "overPicture", backgroundImageUrl: campaignPicture },
  // A picture left from Over a Picture, with another layout: no picture.
  pictureWithAnotherLayout: { products: collection, layout: "cards", backgroundImageUrl: campaignPicture },
  // A circle from a portrait Image Shape: still a circle.
  circleFromPortraitShape: { products: collection, photoShape: "circle", imageAspectRatio: "4:5" },
  // What a bad publish could send to the card's choices and the picture.
  badLayoutOptions: {
    products: quickAddCards,
    onPressViewAll: openCollection,
    showQuickAdd: true,
    layout: "masonry" as "cards",
    photoShape: "star" as "circle",
    photoPlacement: "left" as "beside",
    besidePhotoWidth: "wide" as unknown as TNumber,
    showPrice: "no" as unknown as boolean,
    showArrow: "yes" as unknown as boolean,
    arrowIcon: "pointy-arrow",
    showFavorites: true,
    favoritePlacement: "inside" as "besideName",
    viewAllPlacement: "bottom" as "underCards",
    titleOnPill: "yes" as unknown as boolean,
    backgroundImageUrl: 42 as unknown as string,
    backgroundImageHeight: "tall" as unknown as TNumber,
    cardsOverlap: "lots" as unknown as TNumber,
  },
  // ...and numbers past each slider's end, and under it.
  newSlidersTooBig: {
    products: collection,
    layout: "overPicture",
    photoPlacement: "beside",
    besidePhotoWidth: 999,
    backgroundImageUrl: campaignPicture,
    backgroundImageHeight: 9999,
    cardsOverlap: 9999,
  },
  newSlidersTooSmall: {
    products: collection,
    layout: "overPicture",
    photoPlacement: "beside",
    besidePhotoWidth: 1,
    backgroundImageUrl: campaignPicture,
    backgroundImageHeight: 10,
    cardsOverlap: -5,
  },
  // An arrow name the icon set doesn't have.
  unknownArrowIcon: { products: collection, showArrow: true, arrowIcon: "pointy-arrow" },

  // Every part that takes a colour: the heading, View All, a sale, a sold-out and a low-stock card, stars and favourites.
  everyColourPart: { ...everyColourPart },
  // The PM's colours as the theme's six, each where it differs from the tile's own.
  themeColours: {
    ...everyColourPart,
    titleColor: "colors.background",
    viewAllColor: "colors.background",
    viewAllBorderColor: "colors.onPrimary",
    cardColor: "colors.primary",
    cardBorderColor: "colors.accent",
    imageBackgroundColor: "colors.onBackground",
    productTitleColor: "colors.onPrimary",
    priceColor: "colors.onAccent",
    compareAtPriceColor: "colors.background",
    ratingColor: "colors.onPrimary",
    ratingTextColor: "colors.onPrimary",
    favoriteColor: "colors.onPrimary",
    favoriteBackgroundColor: "colors.accent",
    soldOutBadgeColor: "colors.primary",
    soldOutBadgeTextColor: "colors.onPrimary",
    saleBadgeColor: "colors.background",
    saleBadgeTextColor: "colors.onBackground",
    lowStockBadgeColor: "colors.accent",
    lowStockBadgeTextColor: "colors.onAccent",
    quickAddColor: "colors.background",
    quickAddTextColor: "colors.background",
    soldOutButtonColor: "colors.primary",
    soldOutButtonTextColor: "colors.onPrimary",
  },
  // What a bad publish could send to every colour: hexes cut short or of no colour, words, blanks, a number, a name cut short.
  badColours: {
    ...everyColourPart,
    titlePillColor: "#12",
    titleColor: "grey-ish",
    viewAllColor: "  ",
    viewAllBorderColor: 7 as unknown as string,
    imageBackgroundColor: "colors.",
    cardColor: "#GGGGGG",
    cardBorderColor: "",
    productTitleColor: "#12",
    priceColor: "grey-ish",
    compareAtPriceColor: "  ",
    ratingColor: 7 as unknown as string,
    ratingTextColor: "colors.",
    favoriteColor: "#GGGGGG",
    favoriteBackgroundColor: "",
    soldOutBadgeColor: "#12",
    soldOutBadgeTextColor: "grey-ish",
    saleBadgeColor: "  ",
    saleBadgeTextColor: 7 as unknown as string,
    lowStockBadgeColor: "colors.",
    lowStockBadgeTextColor: "#GGGGGG",
    quickAddColor: "",
    quickAddTextColor: "#12",
    soldOutButtonColor: "grey-ish",
    soldOutButtonTextColor: "  ",
  },
} satisfies Record<string, ProductCarousel01Props>;
