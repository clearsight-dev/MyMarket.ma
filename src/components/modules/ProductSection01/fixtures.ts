import type { Product } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { ProductSection01Props } from "./index";

const dollars = (amount: string) => ({ amount, currencyCode: "USD" });

/** A product as the store sends it; only what a card reads has a value. */
function product(id: number, title: string, overrides: Partial<Product> = {}): Product {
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
    featuredImage: { url: `https://cdn.shopify.com/s/files/1/product-${id}_660x.jpg`, altText: null, width: 660, height: 660 },
    onlineStoreUrl: null,
    mediaContentTypes: [],
    hasVideo: false,
    media: [],
    metafields: {},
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
  soldOut: product(15, "Velvet Hair Bow", { availableForSale: false }),
  // On sale and sold out: the sold-out badge wins.
  soldOutOnSale: product(16, "Silk Square Scarf", {
    availableForSale: false,
    priceRange: { min: dollars("20.00"), max: dollars("20.00") },
    compareAtPriceRange: { min: dollars("30.00"), max: dollars("30.00") },
  }),
  cardigan: product(17, "Ribbed Knit Cardigan", { priceRange: { min: dollars("58.00"), max: dollars("58.00") } }),
  tote: product(18, "Woven Straw Tote", {
    priceRange: { min: dollars("39.00"), max: dollars("39.00") },
    compareAtPriceRange: { min: dollars("52.00"), max: dollars("52.00") },
  }),
  skirt: product(19, "Pleated Midi Skirt", { priceRange: { min: dollars("64.50"), max: dollars("64.50") } }),
};

/** Six products with photos, one on sale and one sold out: what the new layouts are shown with. */
const showcase = [products.wrapTop, products.cardigan, products.onSale, products.tote, products.skirt, products.soldOut];
/** Four products with photos, all to buy. */
const fourToBuy = [products.wrapTop, products.cardigan, products.tote, products.skirt];
/** A summer campaign photo behind the cards. */
const campaignPicture = "https://cdn.shopify.com/s/files/1/files/summer-campaign_1200x.jpg";

/** A collection the PM picked for a tab, as the dashboard's collection list keeps it (tabs draw no picture). */
const tab = (handle: string, title: string) =>
  ({ type: "collection", id: `gid://shopify/Collection/${handle}`, handle, title, image: null }) as const;
/** Four tabs, as a fashion store's home page shows them. */
const fourTabs = [tab("denim", "Denim"), tab("tops", "Tops"), tab("dresses", "Dresses"), tab("jewelry", "Jewelry")];

/** Four products from a collection: one on sale, one with only a first image, one with no photo. */
const collection = [products.wrapTop, products.onSale, products.firstImageOnly, products.noPhoto];
/** Two that can be bought and one sold out. */
const quickAddCards = [products.wrapTop, products.soldOut, products.onSale];
/** A collection's first page as the screen could pass it: more than the section ever shows. */
export const fourteenProducts = Array.from({ length: 14 }, (_, index) => product(100 + index, `Cotton Tee No. ${index + 1}`));
/** A rail's products: one to buy, one on sale, one sold out. */
const railProducts = [products.wrapTop, products.onSale, products.soldOut];

const openCollection = () => undefined;

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // What a dropped tile draws before the PM sets anything: only the screen's data and callbacks.
  fieldsUnset: { products: collection, onPressViewAll: openCollection },
  row: { collectionHandle: "summer", layout: "row", products: collection, onPressViewAll: openCollection },
  gridOfTwo: { collectionHandle: "summer", layout: "grid", columns: "2", products: collection, onPressViewAll: openCollection },
  gridOfThree: { collectionHandle: "summer", layout: "grid", columns: "3", products: collection, onPressViewAll: openCollection },
  // The grid with Add to Cart: each card is its line's height, so the buttons line up.
  gridWithQuickAdd: { layout: "grid", products: quickAddCards, showQuickAdd: true },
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
  mostProductsInAGrid: { products: fourteenProducts, layout: "grid", columns: "3", productCount: 12 },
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

  // Three looks drawn with values only.
  // A rail of bordered cards about 220 wide: square photos, centred name and price, an ink heart, View
  // All, and an ink Add to Cart bar that turns grey with "Out of Stock".
  borderedRailLook: {
    collectionHandle: "new-arrivals",
    products: railProducts,
    favoriteIds: [products.onSale.id],
    onPressViewAll: openCollection,
    title: "New Arrivals",
    productCount: 6,
    layout: "row",
    cardWidthFraction: 0.56,
    imageAspectRatio: "1:1",
    imageFit: "cover",
    titleLines: "2",
    cardRadius: 0,
    showCardBorder: true,
    cardBorderColor: "#D6D4D4",
    cardColor: "colors.background",
    cardSpacing: { paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 10 },
    textAlign: "center",
    textSpacing: { paddingTop: 4, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 },
    textGap: 4,
    gap: 14,
    spacing: { marginTop: 2, marginBottom: 22 },
    titleColor: "colors.text",
    titleTypography: { fontSize: 18, fontWeight: "700", letterSpacing: 1 },
    productTitleColor: "colors.text",
    productTitleTypography: { fontSize: 14, fontWeight: "400" },
    priceColor: "colors.text",
    priceTypography: { fontSize: 14, fontWeight: "400" },
    showViewAll: true,
    viewAllLabel: "View All",
    viewAllColor: "colors.text",
    viewAllBorderColor: "colors.text",
    viewAllBorderWidth: 1,
    viewAllCornerRadius: 0,
    viewAllTypography: { fontSize: 14, fontWeight: "400" },
    showFavorites: true,
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    favoriteColor: "colors.text",
    favoriteBackgroundColor: "colors.background",
    showSaleBadge: false,
    showSoldOutBadge: false,
    showQuickAdd: true,
    quickAddButton: "filled",
    addToCartLabel: "Add to Cart",
    soldOutLabel: "Out of Stock",
    quickAddColor: "colors.text",
    quickAddTextColor: "colors.onPrimary",
    soldOutButtonColor: "#D6D4D4",
    soldOutButtonTextColor: "colors.text",
  },
  // A rail of borderless cards about 180 wide: 5:7 photos, "Save $X" and "Out of Stock" ribbons, accent
  // hearts, and no Add to Cart.
  ribbonRailLook: {
    collectionHandle: "just-in",
    products: railProducts,
    favoriteIds: [products.onSale.id],
    onPressViewAll: openCollection,
    title: "JUST IN",
    productCount: 6,
    layout: "row",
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
    titleColor: "colors.text",
    titleTypography: { fontSize: 18, fontWeight: "700", letterSpacing: 1 },
    productTitleColor: "colors.text",
    productTitleTypography: { fontSize: 14, fontWeight: "700" },
    priceColor: "colors.text",
    priceTypography: { fontSize: 14, fontWeight: "400" },
    showViewAll: true,
    viewAllLabel: "View All",
    viewAllColor: "colors.text",
    viewAllBorderColor: "colors.text",
    viewAllBorderWidth: 0.75,
    viewAllCornerRadius: 0,
    viewAllTypography: { fontSize: 12, fontWeight: "400" },
    showFavorites: true,
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    favoriteColor: "colors.accent",
    favoriteBackgroundColor: "colors.background",
    showSaleBadge: true,
    saleBadgeLabel: "Save {amount}",
    saleBadgeColor: "colors.text",
    saleBadgeTextColor: "colors.background",
    showSoldOutBadge: true,
    soldOutLabel: "Out of Stock",
    soldOutBadgeColor: "#00000014",
    soldOutBadgeTextColor: "colors.text",
    badgeTypography: { fontSize: 12 },
    showQuickAdd: false,
  },
  // A sale rail of cards about 180 wide: square photos, both ribbons, accent hearts, an ink Add to Cart
  // bar across the card, and "SHOP ALL" for View All.
  saleRailLook: {
    collectionHandle: "weekend-sale",
    products: railProducts,
    onPressViewAll: openCollection,
    title: "WEEKEND SALE",
    productCount: 6,
    layout: "row",
    cardWidthFraction: 0.46,
    imageAspectRatio: "1:1",
    imageFit: "cover",
    titleLines: "2",
    cardRadius: 0,
    showCardBorder: false,
    cardColor: "colors.background",
    textAlign: "center",
    textSpacing: { paddingTop: 4, paddingRight: 0, paddingBottom: 8, paddingLeft: 0 },
    textGap: 4,
    gap: 14,
    spacing: { marginTop: 2, marginBottom: 22 },
    titleColor: "colors.text",
    titleTypography: { fontSize: 18, fontWeight: "700", letterSpacing: 1 },
    productTitleTypography: { fontSize: 14, fontWeight: "700" },
    priceTypography: { fontSize: 14, fontWeight: "400" },
    showViewAll: true,
    viewAllLabel: "SHOP ALL",
    viewAllBorderWidth: 0.75,
    viewAllCornerRadius: 0,
    viewAllTypography: { fontSize: 12, fontWeight: "400" },
    showFavorites: true,
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    favoriteColor: "colors.accent",
    favoriteBackgroundColor: "colors.background",
    showSaleBadge: true,
    saleBadgeColor: "colors.text",
    saleBadgeTextColor: "colors.background",
    showSoldOutBadge: true,
    soldOutBadgeColor: "#00000014",
    soldOutBadgeTextColor: "colors.text",
    badgeTypography: { fontSize: 12 },
    showQuickAdd: true,
    quickAddButton: "filled",
    soldOutLabel: "Out of Stock",
    quickAddColor: "colors.text",
    quickAddTextColor: "colors.onPrimary",
    soldOutButtonColor: "#D6D4D4",
    soldOutButtonTextColor: "colors.text",
  },

  // What a bad publish could send: words and values off the list in the numeric and enum fields.
  badLiveLayerValues: {
    products: collection,
    cardWidthFraction: "half" as unknown as TNumber,
    imageAspectRatio: "16:9" as "1:1",
    titleLines: "nine" as "1",
    cardRadius: "round" as unknown as TNumber,
    spacing: { marginTop: "abc", paddingLeft: -4, marginBottom: "8" } as unknown as TSpacing,
  },
  // ...and numbers past each slider's end.
  badNumbersTooBig: { products: collection, cardWidthFraction: 2, cardRadius: 99, titleLines: "7" as "1" },
  // A layout and a column count off the list.
  badLayout: { products: collection, layout: "carousel" as "row", columns: "4" as "2" },
  badColumns: { products: collection, layout: "grid", columns: "many" as "2" },
  // A publish that sends the column count as a number.
  columnsAsNumber: { products: collection, layout: "grid", columns: 3 as unknown as "3" },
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
    quickAddButton: "ghost" as unknown as "outlined",
    showSoldOutBadge: "yes" as unknown as boolean,
    showSaleBadge: true,
    saleBadgeLabel: "",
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

  // Layouts and card options added 2026-10-18, one look each (the Store's pictures are drawn from these).
  // A list: one product per line, its photo at the left, the name in spaced capitals and an arrow at
  // the right; no price.
  listLayout: {
    collectionHandle: "summer",
    products: fourToBuy,
    title: "SUMMER COLLECTION",
    titleTypography: { fontSize: 16, fontWeight: "600", letterSpacing: 1.5 },
    showViewAll: false,
    onPressViewAll: openCollection,
    layout: "list",
    photoPlacement: "beside",
    besidePhotoWidth: 104,
    showArrow: true,
    showPrice: false,
    cardRadius: 0,
    cardBorderColor: "#E8E8E8",
    titleLines: "2",
    productTitleTypography: { fontSize: 13, fontWeight: "500", letterSpacing: 1.2, textTransform: "uppercase" },
    textSpacing: { paddingTop: 8, paddingRight: 12, paddingBottom: 8, paddingLeft: 16 },
  },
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
  // The photo beside the words, with an Add to Cart under the price.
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
    quickAddColor: "colors.text",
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
  // Two columns of cards of different heights, each with a + on its photo.
  staggeredGrid: {
    collectionHandle: "active-set",
    products: showcase,
    title: "Active Set",
    onPressViewAll: openCollection,
    layout: "staggered",
    showCardBorder: false,
    cardColor: "colors.background",
    textSpacing: { paddingTop: 6, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 },
    showQuickAdd: true,
    quickAddButton: "plusOnPhoto",
    quickAddColor: "colors.text",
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
    favoriteColor: "colors.text",
    favoriteBackgroundColor: "colors.background",
    showQuickAdd: true,
    quickAddButton: "plusOnPhoto",
    quickAddColor: "colors.text",
  },
  // A grid of two with View All under the cards, in the middle.
  viewAllUnderCards: {
    collectionHandle: "denim",
    products: fourToBuy,
    showTitle: false,
    onPressViewAll: openCollection,
    layout: "grid",
    viewAllPlacement: "underCards",
    viewAllBorderWidth: 0,
    showFavorites: true,
  },
  // A large picture, the cards (photo beside the words, with Add to Cart) over its lower part.
  pictureBehindCards: {
    collectionHandle: "skincare",
    products: showcase,
    showTitle: false,
    showViewAll: false,
    onPressViewAll: openCollection,
    backgroundImageUrl: campaignPicture,
    backgroundImageHeight: 300,
    cardsOverlap: 110,
    photoPlacement: "beside",
    besidePhotoWidth: 88,
    cardWidthFraction: 0.6,
    cardRadius: 0,
    cardSpacing: { paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 },
    showQuickAdd: true,
    quickAddButton: "filled",
    quickAddColor: "colors.text",
    addToCartLabel: "ADD TO CART",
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
    favoriteColor: "colors.text",
    favoriteBackgroundColor: "colors.surface",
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

  // States of the new options the tests check.
  // A list with the photo above the words: full-width cards, one per line.
  listOfPhotoAboveCards: { products: fourToBuy, layout: "list" },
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
  pictureWhileLoading: { products: [], loading: true, backgroundImageUrl: campaignPicture },
  // A circle from a portrait Image Shape: still a circle.
  circleFromPortraitShape: { products: collection, photoShape: "circle", imageAspectRatio: "4:5" },
  // What a bad publish could send to the options added 2026-10-18.
  badLayoutOptions: {
    products: quickAddCards,
    onPressViewAll: openCollection,
    showQuickAdd: true,
    layout: "masonry" as "row",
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
  // ...and numbers past each new slider's end, and under it.
  newSlidersTooBig: {
    products: collection,
    photoPlacement: "beside",
    besidePhotoWidth: 999,
    backgroundImageUrl: campaignPicture,
    backgroundImageHeight: 9999,
    cardsOverlap: 9999,
  },
  newSlidersTooSmall: {
    products: collection,
    photoPlacement: "beside",
    besidePhotoWidth: 1,
    backgroundImageUrl: campaignPicture,
    backgroundImageHeight: 10,
    cardsOverlap: -5,
  },
  // An arrow name the icon set doesn't have.
  unknownArrowIcon: { products: collection, showArrow: true, arrowIcon: "pointy-arrow" },

  // Collection tabs (2026-10-18): pills under the heading, the chosen collection's products below.
  // Over a row of cards: the chosen tab filled pink, the others grey.
  tabsOverRow: {
    collectionHandle: "denim",
    products: showcase,
    favoriteIds: [products.cardigan.id],
    title: "Our Favourites",
    showViewAll: false,
    onPressViewAll: openCollection,
    showTabs: true,
    tabCollections: fourTabs,
    selectedTabHandle: "denim",
    selectedTabColor: "#D6457F",
    selectedTabTextColor: "#FFFFFF",
    tabColor: "#F2F2F2",
    tabTextColor: "#8A8A8A",
    tabCornerRadius: 4,
    imageAspectRatio: "4:5",
    showFavorites: true,
    favoriteColor: "#D6457F",
  },
  // Over a grid of two: the chosen tab in ink, the others outlined.
  tabsOverGrid: {
    collectionHandle: "dresses",
    products: fourToBuy,
    title: "New In",
    onPressViewAll: openCollection,
    layout: "grid",
    showTabs: true,
    tabCollections: [tab("dresses", "Dresses"), tab("tops", "Tops"), tab("skirts", "Skirts")],
    selectedTabHandle: "dresses",
    selectedTabColor: "colors.text",
    selectedTabTextColor: "colors.background",
    tabColor: "colors.background",
    tabBorderColor: "colors.border",
    showCardBorder: false,
    cardColor: "colors.background",
  },
  // States of the tabs the tests check.
  // None chosen yet (or a choice not in the list): the first tab.
  tabsNoneChosen: { products: fourToBuy, showTabs: true, tabCollections: fourTabs },
  tabsChosenNotInList: { products: fourToBuy, showTabs: true, tabCollections: fourTabs, selectedTabHandle: "sale" },
  // A list but the switch off, and the switch on with no tabs: the section as without tabs.
  tabsSwitchedOff: { products: fourToBuy, tabCollections: fourTabs, selectedTabHandle: "tops" },
  tabsOnWithNoTabs: { products: fourToBuy, showTabs: true, tabCollections: [] },
  // The chosen collection's products are being read, have failed, or are none.
  tabsLoading: { products: [], loading: true, showTabs: true, tabCollections: fourTabs, selectedTabHandle: "tops" },
  tabsError: { products: [], error: true, onRetry: () => undefined, showTabs: true, tabCollections: fourTabs, selectedTabHandle: "tops" },
  tabsEmptyCollection: { products: [], showTabs: true, tabCollections: fourTabs, selectedTabHandle: "jewelry", onPressViewAll: openCollection },
  tabsEmptyRelabelled: { products: [], showTabs: true, tabCollections: fourTabs, emptyLabel: "Jewellery is coming soon" },
  tabsEmptyLabelCleared: { products: [], showTabs: true, tabCollections: fourTabs, emptyLabel: " " },
  // Hidden, tabs and all.
  tabsHidden: { products: fourToBuy, showTabs: true, tabCollections: fourTabs, hide: true },
  // Tabs that can't be shown (no words, no collection) are left out.
  tabsSomeUnusable: {
    products: fourToBuy,
    showTabs: true,
    tabCollections: [tab("denim", "Denim"), tab("tops", "  "), tab("", "Dresses"), tab(42 as unknown as string, "Jewelry")],
  },
  // More than the 10 the section draws.
  tabsTooMany: {
    products: fourToBuy,
    showTabs: true,
    tabCollections: Array.from({ length: 12 }, (_, index) => tab(`edit-${index + 1}`, `Edit ${index + 1}`)),
  },
  // What a bad publish could send to the tabs.
  tabsBadValues: {
    products: fourToBuy,
    showTabs: "yes" as unknown as boolean,
    tabCollections: fourTabs,
  },
  tabsBadLook: {
    products: fourToBuy,
    showTabs: true,
    tabCollections: "denim" as unknown as ProductSection01Props["tabCollections"],
  },
  tabsBadCorners: { products: fourToBuy, showTabs: true, tabCollections: fourTabs, tabCornerRadius: "round" as unknown as TNumber },
  tabsCornersTooBig: { products: fourToBuy, showTabs: true, tabCollections: fourTabs, tabCornerRadius: 99 },
} satisfies Record<string, ProductSection01Props>;
