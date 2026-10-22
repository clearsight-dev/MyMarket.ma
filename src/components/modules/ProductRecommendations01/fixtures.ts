import type { Product } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { ProductRecommendations01Props } from "./index";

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
};

const recommended = [products.wrapTop, products.onSale, products.firstImageOnly, products.noPhoto];
/** Two that can be bought and one sold out. */
const quickAddCards = [products.wrapTop, products.soldOut, products.onSale];

/** Props for each state the tile can be in: what its tests render. */
/** Every part of the section that takes a colour: View All, a sale and a sold-out card, the favourites and both badges. */
const everyColourPart = {
  products: [products.wrapTop, products.onSale, products.soldOut],
  showViewAll: true,
  onPressViewAll: () => undefined,
  showFavorites: true,
  showSoldOutBadge: true,
  showSaleBadge: true,
} satisfies ProductRecommendations01Props;

export const fixtures = {
  recommendations: { products: recommended },
  headingHidden: { products: recommended, showTitle: false },
  compareAtHidden: { products: recommended, showCompareAtPrice: false },
  // The struck-through price in the PM's own colour (§6.2 rule 17), spread over another state's props.
  ownTextColors: { compareAtPriceColor: "#101010" },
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
    imageAspectRatio: "tall",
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
  // A row of centred cards with the favourite icon, both badges, and View All beside the heading.
  listingLook: {
    products: [products.wrapTop, products.onSale, products.soldOut],
    favoriteIds: [products.onSale.id],
    showFavorites: true,
    showSoldOutBadge: true,
    showSaleBadge: true,
    textAlign: "center",
    showViewAll: true,
    onPressViewAll: () => undefined,
  },
  // The PM's own View All: words, colours, a thicker border and round corners.
  ownViewAll: {
    products: recommended,
    showViewAll: true,
    onPressViewAll: () => undefined,
    viewAllLabel: "Shop All",
    viewAllAccessibilityLabel: "See every product in {title}",
    viewAllColor: "#2B4C7E",
    viewAllBorderColor: "#9AB3D5",
    viewAllBorderWidth: 2,
    viewAllCornerRadius: 12,
    viewAllTypography: { fontSize: 14 },
  },
  // View All with the heading hidden: the button alone, at the right.
  viewAllWithoutHeading: { products: recommended, showTitle: false, showViewAll: true, onPressViewAll: () => undefined },
  // Turned on, but the screen gives it nowhere to go.
  viewAllWithNoAction: { products: recommended, showViewAll: true },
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
  // The filled Add to Cart, with one product being added.
  filledQuickAdd: { products: quickAddCards, showQuickAdd: true, quickAddButton: "filled", addingProductIds: [products.onSale.id] },
  // The PM's own Add to Cart colours, outlined.
  ownQuickAddColors: {
    products: quickAddCards,
    showQuickAdd: true,
    quickAddColor: "#3E2723",
    quickAddTextColor: "#5D4037",
    soldOutButtonColor: "#BDBDBD",
    soldOutButtonTextColor: "#9E9E9E",
  },
  // The PM's own gap, card border and room inside the card (the badge and the favourite icon move with the photo).
  ownCardLook: {
    products: [products.wrapTop, products.onSale],
    gap: 20,
    cardBorderColor: "#D7CCC8",
    cardSpacing: { paddingTop: 6, paddingRight: 4, paddingLeft: 4 },
    showFavorites: true,
    showSaleBadge: true,
  },
  fewerCards: { products: recommended, maxProducts: 2 },
  // What a bad publish could send to the new options.
  badNewOptions: {
    products: [products.wrapTop, products.onSale, products.soldOut],
    showQuickAdd: true,
    textAlign: "right" as unknown as "left",
    quickAddButton: "ghost" as unknown as "outlined",
    showSoldOutBadge: "yes" as unknown as boolean,
    showSaleBadge: true,
    saleBadgeLabel: "",
    showFavorites: "yes" as unknown as boolean,
    showViewAll: true,
    onPressViewAll: () => undefined,
    viewAllLabel: "",
    viewAllAccessibilityLabel: 42 as unknown as string,
    viewAllBorderWidth: "thick" as unknown as TNumber,
    viewAllCornerRadius: "round" as unknown as TNumber,
    gap: "wide" as unknown as TNumber,
    maxProducts: "all" as unknown as TNumber,
  },
  // ...and the new numbers past each slider's end, and under it.
  newNumbersTooBig: { products: recommended, showViewAll: true, onPressViewAll: () => undefined, gap: 99, maxProducts: 99, viewAllBorderWidth: 9, viewAllCornerRadius: 99 },
  newNumbersTooSmall: { products: recommended, gap: 0, showViewAll: true, onPressViewAll: () => undefined, viewAllBorderWidth: -1, viewAllCornerRadius: -4 },
  noCardsAsked: { products: recommended, maxProducts: 0 },

  // Every part that takes a colour: the heading, View All, a sale and a sold-out card, the favourites, Add to Cart.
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
    favoriteColor: "colors.onPrimary",
    favoriteBackgroundColor: "colors.accent",
    soldOutBadgeColor: "colors.primary",
    soldOutBadgeTextColor: "colors.onPrimary",
    saleBadgeColor: "colors.background",
    saleBadgeTextColor: "colors.onBackground",
    quickAddColor: "colors.background",
    quickAddTextColor: "colors.background",
    soldOutButtonColor: "colors.primary",
    soldOutButtonTextColor: "colors.onPrimary",
  },
  // What a bad publish could send to every colour: hexes cut short or of no colour, words, blanks, a number, a name cut short.
  badColours: {
    ...everyColourPart,
    titleColor: "#12",
    viewAllColor: "grey-ish",
    viewAllBorderColor: "  ",
    cardColor: 7 as unknown as string,
    cardBorderColor: "colors.",
    imageBackgroundColor: "#GGGGGG",
    productTitleColor: "",
    priceColor: "#12",
    compareAtPriceColor: "grey-ish",
    favoriteColor: "  ",
    favoriteBackgroundColor: 7 as unknown as string,
    soldOutBadgeColor: "colors.",
    soldOutBadgeTextColor: "#GGGGGG",
    saleBadgeColor: "",
    saleBadgeTextColor: "#12",
    quickAddColor: "grey-ish",
    quickAddTextColor: "  ",
    soldOutButtonColor: 7 as unknown as string,
    soldOutButtonTextColor: "colors.",
  },
} satisfies Record<string, ProductRecommendations01Props>;
