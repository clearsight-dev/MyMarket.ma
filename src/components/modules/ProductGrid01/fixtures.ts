import type { Product } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { ProductGrid01Props } from "./index";

const dollars = (amount: string) => ({ amount, currencyCode: "USD" });

/** A product as the store sends it; only what a card reads has a value. */
function product(id: number, title: string, overrides: Partial<Product> = {}): Product {
  return {
    id: `gid://shopify/Product/${id}`,
    handle: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    title,
    description: "",
    descriptionHtml: "",
    vendor: "Amber Marie and Company",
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
};

const cards = [products.santa, products.onSale, products.withVideo, products.inAuction];
/** One that can be bought, one sold out, one in an auction, and one more that can be bought. */
const quickAddCards = [products.santa, products.soldOut, products.inAuction, products.onSale];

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
    cartIcon: "bag-outline",
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
  },
  // Names the icon set doesn't have.
  unknownIcons: {
    products: cards,
    favoriteIds: [products.onSale.id],
    showQuickAdd: true,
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
  photosBadFit: { products: [products.santa], imageFit: "stretch" as unknown as "cover" },
} satisfies Record<string, ProductGrid01Props>;
