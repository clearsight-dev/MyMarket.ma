import type { TNumber } from "@tiledev/types";
import type { ProductGridSection01Props } from "./index";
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
  soldOut: product(15, "Velvet Hair Bow", { availableForSale: false, totalInventory: 0 }),
  cardigan: product(17, "Ribbed Knit Cardigan", { priceRange: { min: dollars("58.00"), max: dollars("58.00") } }),
  tote: product(18, "Woven Straw Tote", {
    priceRange: { min: dollars("39.00"), max: dollars("39.00") },
    compareAtPriceRange: { min: dollars("52.00"), max: dollars("52.00") },
  }),
  skirt: product(19, "Pleated Midi Skirt", { priceRange: { min: dollars("64.50"), max: dollars("64.50") } }),
  // Three left: low in stock, and on sale.
  lastFew: product(20, "Cloud Burst Quarter Zip", {
    totalInventory: 3,
    priceRange: { min: dollars("26.50"), max: dollars("26.50") },
    compareAtPriceRange: { min: dollars("52.99"), max: dollars("52.99") },
  }),
  alsoLastFew: product(23, "Patchwork Overalls", { totalInventory: 2, priceRange: { min: dollars("119.99"), max: dollars("119.99") } }),
};

/** Six products with photos, one on sale and one sold out: what the layouts are shown with. */
const showcase = [products.wrapTop, products.cardigan, products.onSale, products.tote, products.skirt, products.soldOut];
/** Four products with photos, all to buy. */
const fourToBuy = [products.wrapTop, products.cardigan, products.tote, products.skirt];
/** Two that can be bought and one sold out. */
const quickAddCards = [products.wrapTop, products.soldOut, products.onSale];
/** A collection's first page as the screen could pass it: more than the grid ever shows. */
const fourteenProducts = Array.from({ length: 14 }, (_, index) => product(100 + index, `Cotton Tee No. ${index + 1}`));

const openCollection = () => undefined;

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // What a dropped tile draws before the PM sets anything: only the screen's data and callbacks.
  fieldsUnset: { products: fourToBuy, onPressViewAll: openCollection },

  // Each layout, drawn with values only (its layout's picture; the Store's picture is `threeAcross`).
  grid: { collectionHandle: "new-in", title: "New In", products: showcase, onPressViewAll: openCollection, layout: "grid" },
  // Square bordered cards with room inside, centred words and a filled Add to Cart.
  bordered: {
    collectionHandle: "new-in",
    title: "New In",
    products: showcase,
    onPressViewAll: openCollection,
    layout: "bordered",
    textAlign: "center",
    cardRadius: 0,
    cardColor: "colors.background",
    cardSpacing: { paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 10 },
    textSpacing: { paddingTop: 4, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 },
    showQuickAdd: true,
    quickAddButton: "filled",
  },
  // A list: one product per line, its photo at the left, the name in spaced capitals and an arrow at the right; no price.
  list: {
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
    productTitleTypography: { fontSize: 13, fontWeight: "500", letterSpacing: 1.2, textTransform: "uppercase" },
    textSpacing: { paddingTop: 8, paddingRight: 12, paddingBottom: 8, paddingLeft: 16 },
  },
  // Two columns of cards of different heights, each with a + on its photo.
  staggered: {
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
  },

  // Six products three across, in two rows (the Store's picture).
  threeAcross: { collectionHandle: "new-in", title: "New In", products: showcase, onPressViewAll: openCollection, layout: "grid", columns: "3" },
  gridOfTwo: { collectionHandle: "summer", layout: "grid", columns: "2", products: fourToBuy, onPressViewAll: openCollection },
  gridOfThree: { collectionHandle: "summer", layout: "grid", columns: "3", products: fourToBuy, onPressViewAll: openCollection },
  // A publish that sends the column count as a number, or words.
  columnsAsNumber: { products: fourToBuy, layout: "grid", columns: 3 as unknown as "3" },
  badColumns: { products: fourToBuy, layout: "grid", columns: "many" as "2" },
  // A layout off the list: the grid.
  badLayout: { products: fourToBuy, layout: "carousel" as "grid" },
  // Bordered takes the grid's columns.
  borderedOfThree: { products: fourToBuy, layout: "bordered", columns: "3" },
  // The grid with Add to Cart: each card is its line's height, so the buttons line up.
  gridWithQuickAdd: { layout: "grid", products: quickAddCards, showQuickAdd: true },
  mostProductsInAGrid: { products: fourteenProducts, layout: "grid", columns: "3", productCount: 12 },
  // A list with the photo above the words: full-width cards, one per line.
  listOfPhotoAboveCards: { products: fourToBuy, layout: "list" },
  // View All under the grid, in the middle, the heading hidden.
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

  // The products are being read, couldn't be, or there are none.
  loading: { collectionHandle: "summer", products: [], loading: true, onPressViewAll: openCollection },
  error: { collectionHandle: "summer", products: [], error: true, onRetry: () => undefined, onPressViewAll: openCollection },
  errorWithProducts: { collectionHandle: "summer", products: fourToBuy, error: true, onRetry: () => undefined },
  emptyCollection: { collectionHandle: "summer", products: [] },
  sectionHidden: { products: fourToBuy, hide: true },
  badProductCount: { products: fourteenProducts, productCount: "all" as unknown as TNumber },
  gapTooBig: { products: fourToBuy, gap: 99 },

  // Old catalog looks the grid draws (docs/design/product-tiles.md).
  // Product Grid 01: a centred heading over square bordered cards with centred names, no price.
  centredHeadingGrid: {
    collectionHandle: "new-in",
    title: "Featured Products",
    titleAlign: "center",
    products: fourToBuy,
    showViewAll: false,
    onPressViewAll: openCollection,
    layout: "bordered",
    showPrice: false,
    textAlign: "center",
    cardRadius: 0,
    cardColor: "colors.background",
    cardSpacing: { paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 10 },
    textSpacing: { paddingTop: 4, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 },
  },
  // Product Grid 01- CS: rounded bordered cards, a star on a disc, LOW STOCK at the photo's foot.
  lowStockGrid: {
    collectionHandle: "new-arrivals",
    title: "New Arrivals",
    products: [products.lastFew, products.alsoLastFew, products.wrapTop, products.cardigan],
    showViewAll: false,
    onPressViewAll: openCollection,
    imageAspectRatio: "4:5",
    cardRadius: 12,
    showCompareAtPrice: true,
    showFavorites: true,
    favoriteColor: "#F7B6C2",
    // The disc is the design's: since 2026-10-22 a card's star is plain unless the PM gives it a colour.
    favoriteBackgroundColor: "#FFFFFF",
    showLowStockBadge: true,
    lowStockLabel: "LOW STOCK",
    lowStockBadgeTextColor: "#F7B6C2",
    badgePlacement: "photoBottomRight",
  },

  // What a bad publish could send to the colours round the cards and on them: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    title: "New In",
    products: quickAddCards,
    onPressViewAll: openCollection,
    titleColor: "#12",
    viewAllColor: "grey-ish",
    viewAllBorderColor: "  ",
    cardColor: 7 as unknown as string,
    cardBorderColor: "colors.",
    imageBackgroundColor: "#GGGGGG",
    productTitleColor: "",
    quickAddColor: "red-ish",
    soldOutButtonColor: "#12",
  },
} satisfies Record<string, ProductGridSection01Props>;
