import type { Product } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { ReplayShopBar01Props, ReplayShopLink } from "./index";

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
};

const tagged = [products.cardigan, products.tee, products.soldOut, products.inAuction];

/** Links the host added (lots that are web addresses, not products of the store), as the screen hands them over. */
export const links = {
  hoops: { kind: "link", id: "88", title: "Gold Hoops", price: "$45.00", imageUrl: "https://cdn.example.com/hoops.jpg", url: "https://go.example-affiliate.com/r?id=12" },
  // One the app can't open (not https): shown, but not a button.
  oldPage: { kind: "link", id: "89", title: "Old Page", price: "", imageUrl: null, url: null },
} satisfies Record<string, ReplayShopLink>;

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  tagged: { products: tagged, onScreenProductId: products.tee.id, favoriteIds: [products.cardigan.id] },
  // Links the host added sit among the products in the host's order (2026-10-19); the hoops are on screen.
  withLinks: { products: [products.cardigan, links.hoops, products.tee, links.oldPage], onScreenProductId: links.hoops.id, showQuickAdd: true },
  // Nothing tagged on the show: no bar.
  nothingTagged: { products: [] },
  hidden: { visible: false, products: tagged },
  noPhoto: { products: [products.noPhoto] },
  quickAdd: {
    products: tagged,
    showQuickAdd: true,
    auctionProductIds: [products.inAuction.id],
  },
  adding: { products: tagged, showQuickAdd: true, addingProductIds: [products.cardigan.id] },
  // The sold-out button's words in the PM's own colour (§6.2 rule 17), spread over another state's props.
  ownTextColors: { soldOutButtonTextColor: "#101010" },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    products: tagged,
    onScreenProductId: products.tee.id,
    favoriteIds: [products.cardigan.id],
    showQuickAdd: true,
    barColor: "#12",
    barTextColor: "white-ish",
    sheetColor: "",
    sheetTitleColor: "  ",
    badgeColor: 7 as unknown as string,
    badgeTextColor: "colors.",
    productTitleColor: "#12",
    priceColor: "grey-ish",
    accentColor: "",
    soldOutButtonTextColor: "  ",
  },
  noFavorites: { products: tagged, showFavorites: false },
  relabelled: {
    products: tagged,
    onScreenProductId: products.tee.id,
    showQuickAdd: true,
    auctionProductIds: [products.inAuction.id],
    barLabel: "Shop the live",
    sheetTitle: "Featured",
    onScreenLabel: "NOW",
    closeLabel: "Done",
    addFavoriteLabel: "Save",
    removeFavoriteLabel: "Unsave",
    addToCartLabel: "Add to Bag",
    addToCartAccessibilityLabel: "{addToCartLabel} {title}",
    soldOutLabel: "Gone",
    auctionLabel: "On auction",
    cartIcon: "bag-outline",
    barIcon: "pricetags-outline",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    products: tagged,
    onScreenProductId: products.tee.id,
    showQuickAdd: true,
    auctionProductIds: [products.inAuction.id],
    barLabel: "",
    sheetTitle: "",
    onScreenLabel: "",
    closeLabel: "",
    addFavoriteLabel: "",
    removeFavoriteLabel: "",
    addToCartLabel: "",
    addToCartAccessibilityLabel: "",
    soldOutLabel: "",
    auctionLabel: "",
    cartIcon: "",
    barIcon: "",
  },
  restyled: {
    products: tagged,
    onScreenProductId: products.tee.id,
    barColor: "colors.primary",
    barTextColor: "colors.onPrimary",
    badgeColor: "#F599B3",
    badgeTextColor: "#1C1714",
    sheetHeightPercent: 70,
    spacing: { paddingLeft: 20, marginBottom: 4 } as TSpacing,
  },
  // What a bad publish could send: words where numbers go, icons the app can't draw, a broken spacing.
  badLiveLayerValues: {
    products: tagged,
    sheetHeightPercent: "half" as unknown as number,
    barIcon: "not-an-icon",
    barColor: 4 as unknown as string,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  sheetTooTall: { products: tagged, sheetHeightPercent: 120 },
} satisfies Record<string, ReplayShopBar01Props>;
