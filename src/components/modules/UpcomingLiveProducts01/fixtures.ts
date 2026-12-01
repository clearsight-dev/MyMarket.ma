import type { Product } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { UpcomingLiveProducts01Props } from "./index";

const dollars = (amount: string) => ({ amount, currencyCode: "USD" });

/**
 * A product as `useProductsById` gives it; only what a card reads has a value. It has no star rating:
 * `rating` (sdk-shopify 0.20.0) is null, typed so the fixture builds on an sdk-shopify without it too.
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
    featuredImage: { url: `https://cdn.shopify.com/s/files/1/product-${id}_660x.jpg`, altText: null, width: 660, height: 660 },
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
  hoops: product(21, "Gold Hoop Earrings"),
  necklace: product(22, "Pearl Drop Necklace", { priceRange: { min: dollars("68.00"), max: dollars("68.00") } }),
  // No featured image: the card takes the product's first image.
  ring: product(23, "Emerald Cocktail Ring", {
    featuredImage: null,
    images: [{ url: "https://cdn.shopify.com/s/files/1/ring-front_660x.jpg", altText: null, width: 660, height: 660 }],
  }),
  // No picture at all: the card's plain photo.
  charm: product(24, "Mystery Charm", { featuredImage: null }),
  bracelet: product(25, "Tennis Bracelet"),
  anklet: product(26, "Chain Anklet"),
  brooch: product(27, "Vintage Brooch"),
};

const several = [products.hoops, products.necklace, products.ring];
const four = [...several, products.charm];
const seven = [...four, products.bracelet, products.anklet, products.brooch];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  several: { products: several },
  // With somewhere to go, and the shopper's favourites with their stars.
  everything: {
    products: several,
    favoriteIds: ["gid://shopify/Product/22"],
    onOpenProduct: () => undefined,
    onToggleFavorite: () => undefined,
  },
  // Four: all of them, no "more" card.
  four: { products: four },
  // Seven: three, then "+ 4 more on the show".
  moreThanFour: { products: seven },
  // The show keeps its prices for the live.
  hiddenPrices: { products: several, hidePrices: true },
  // The products are being read: placeholder cards under the heading.
  loading: { products: [], loading: true },
  // A read that already has products shows them, not placeholders.
  loadingWithProducts: { products: several, loading: true },
  // The show has no products: nothing at all.
  none: { products: [] },
  noData: {},
  hidden: { products: several, hide: true },

  // Everything the PM can turn off.
  extrasHidden: { products: several, hidePrices: true, onToggleFavorite: () => undefined, showTitle: false, showFavorites: false },
  // The PM's words.
  relabelled: {
    products: seven,
    hidePrices: true,
    favoriteIds: ["gid://shopify/Product/22"],
    onToggleFavorite: () => undefined,
    title: "In the show",
    hiddenPricesChipLabel: "Live prices",
    hiddenPriceLabel: "See it live",
    moreProductsLabel: "{count} more to see",
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    addFavoriteLabel: "Save",
    removeFavoriteLabel: "Unsave",
  },
  relabelledLoading: { products: [], loading: true, loadingLabel: "Reading the products" },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    products: seven,
    hidePrices: true,
    onToggleFavorite: () => undefined,
    title: "",
    hiddenPricesChipLabel: " ",
    hiddenPriceLabel: "",
    moreProductsLabel: "",
    addFavoriteLabel: "",
    removeFavoriteLabel: "",
  },
  restyled: {
    products: seven,
    hidePrices: true,
    onToggleFavorite: () => undefined,
    imageHeight: 160,
    imageRadius: 4,
    gap: 10,
    spacing: { paddingTop: 8, paddingLeft: 20 },
    titleColor: "#222222",
    chipColor: "#E8F5E9",
    chipTextColor: "#1B5E20",
    productTitleColor: "#333333",
    hiddenPriceColor: "#2E7D32",
    favoriteColor: "#E91E63",
    favoriteBackgroundColor: "#FAFAFA",
    moreProductsColor: "#EEEEEE",
    moreProductsTextColor: "#444444",
  },
  restyledPrices: { products: several, priceColor: "#555555" },

  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    products: seven,
    hidePrices: true,
    onToggleFavorite: () => undefined,
    titleColor: "#12",
    chipColor: "grey-ish",
    chipTextColor: "",
    productTitleColor: "  ",
    hiddenPriceColor: 7 as unknown as string,
    favoriteColor: "colors.",
    favoriteBackgroundColor: "muted",
    moreProductsColor: "gold-ish",
    moreProductsTextColor: "",
  },
  // What a bad publish could send: words where numbers and switches go, out-of-range numbers, broken
  // spacing, icons Ionicons doesn't have.
  badLiveLayerValues: {
    products: several,
    onToggleFavorite: () => undefined,
    imageHeight: "tall" as unknown as number,
    imageRadius: 99,
    gap: -3,
    hide: "yes" as unknown as boolean,
    showFavorites: "no" as unknown as boolean,
    favoriteNotSavedIcon: "constructor",
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  // What a bad screen value could send: products that aren't products, the same product twice, favourites
  // that aren't a list.
  badProducts: {
    products: [null, { id: "" }, { id: 5 }, products.hoops, products.hoops] as unknown as Product[],
    favoriteIds: "gid://shopify/Product/21" as unknown as string[],
    onToggleFavorite: () => undefined,
  },
  notAList: { products: "products" as unknown as Product[], loading: "yes" as unknown as boolean },
} satisfies Record<string, UpcomingLiveProducts01Props>;
