import type { Product } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { ProductRecommendations01Props } from "./index";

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
    rating: null,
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
};

const recommended = [products.wrapTop, products.onSale, products.firstImageOnly, products.noPhoto];
/** Two that can be bought and one sold out. */
const quickAddCards = [products.wrapTop, products.soldOut, products.onSale];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  recommendations: { products: recommended },
  headingHidden: { products: recommended, showTitle: false },
  compareAtHidden: { products: recommended, showCompareAtPrice: false },
  ownHeading: { products: recommended, title: "Complete the Look" },
  // The PM's other card settings, each inside its range.
  ownCardShape: {
    products: recommended,
    imageAspectRatio: "4:5",
    titleLines: "1",
    cardWidthFraction: 0.5,
    cardRadius: 12,
    showCardBorder: false,
  },
  sectionHidden: { products: recommended, hide: true },
  // A product with no related products, or before they have arrived.
  noRecommendations: { products: [] },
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
  // What a bad publish could send: words and values off the list in the numeric and enum fields.
  badLiveLayerValues: {
    products: recommended,
    cardWidthFraction: "half" as unknown as TNumber,
    imageAspectRatio: "16:9" as "1:1",
    titleLines: "nine" as "1",
    cardRadius: "round" as unknown as TNumber,
    spacing: { marginTop: "abc", paddingLeft: -4, marginBottom: "8" } as unknown as TSpacing,
  },
  // The PM's room round the name and price, and the gap between them (ProductGrid01's fields).
  ownTextSpacing: { products: recommended, textSpacing: { paddingTop: 10, paddingBottom: 4 }, textGap: 6 },
  // What a bad publish could send for them: text and negatives in the spacing, a word for the gap.
  badTextSpacing: {
    products: recommended,
    textSpacing: { paddingTop: "abc", paddingLeft: -4, paddingBottom: "6" } as unknown as TSpacing,
    textGap: "wide" as unknown as TNumber,
  },
  textGapTooWide: { products: recommended, textGap: 99 },
  // ...and numbers past each slider's end.
  badNumbersTooBig: { products: recommended, cardWidthFraction: 2, cardRadius: 99, titleLines: "7" as "1" },
} satisfies Record<string, ProductRecommendations01Props>;
