import type { Product } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { RecentlyViewed01Props } from "./index";

const dollars = (amount: string) => ({ amount, currencyCode: "USD" });

/**
 * A product as the store sends it; only what a card reads has a value. It has no star rating: `rating`
 * (sdk-shopify 0.20.0) is null, typed so the fixture builds on an sdk-shopify without it too.
 */
function product(id: number, title: string, price: string, overrides: Partial<Product> = {}): Product & { rating: null } {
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
    priceRange: { min: dollars(price), max: dollars(price) },
    compareAtPriceRange: null,
    options: [],
    variants: [],
    images: [],
    featuredImage: { url: `https://cdn.shopify.com/s/files/1/product-${id}_660x.jpg`, altText: null, width: 660, height: 924 },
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
  wrapDress: product(21, "Satin Wrap Midi Dress", "100.00"),
  slipDress: product(22, "Red Mini Slip Dress", "100.00", {
    priceRange: { min: dollars("80.00"), max: dollars("80.00") },
    compareAtPriceRange: { min: dollars("100.00"), max: dollars("100.00") },
  }),
  bubbleDress: product(23, "Ruched Bubble Mini Dress", "100.00"),
  shirtDress: product(24, "Blue Poplin Shirt Dress", "100.00", { availableForSale: false }),
  shiftDress: product(25, "Linen Shift Dress", "100.00"),
  // No featured image: the card takes the product's first image.
  firstImageOnly: product(26, "Pleated Midi Skirt", "64.50", {
    featuredImage: null,
    images: [{ url: "https://cdn.shopify.com/s/files/1/skirt-front_660x.jpg", altText: null, width: 660, height: 924 }],
  }),
  noPhoto: product(27, "Mystery Gift Box", "42.99", { featuredImage: null }),
};

/** What this phone viewed, newest first: one on sale, one sold out. */
const viewed = [products.wrapDress, products.slipDress, products.bubbleDress, products.shirtDress, products.shiftDress];
/** Two that can be bought and one sold out. */
const quickAddCards = [products.wrapDress, products.shirtDress, products.slipDress];
/** More than the section ever shows. */
export const fourteenProducts = Array.from({ length: 14 }, (_, index) => product(100 + index, `Cotton Tee No. ${index + 1}`, "42.99"));

/** Every part of the section that takes a colour: a card outlined, an old price, the favourites, an outlined Add to Cart and Sold out. */
const everyColourPart = {
  products: [products.wrapDress, products.slipDress, products.shirtDress],
  showCardBorder: true,
  showFavorites: true,
  showQuickAdd: true,
  quickAddButton: "outlined",
} satisfies RecentlyViewed01Props;

/** Props for each state the tile can be in: what its tests render, and the Store's preview pictures. */
export const fixtures = {
  // The old Recently Viewed Items tile: five small cards across, a tall photo on a grey ground, the name
  // and the price under it. What a dropped tile draws before the PM sets anything (only the screen's data).
  default: { products: viewed },
  // A look: wider bordered cards with rounded corners, an outlined Add to Cart and a heart.
  borderedCards: {
    products: viewed,
    favoriteIds: [products.slipDress.id],
    title: "You Recently Viewed",
    cardWidthFraction: 0.4,
    gap: 12,
    imageAspectRatio: "3:4",
    cardRadius: 8,
    showCardBorder: true,
    cardSpacing: { paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 },
    showFavorites: true,
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    showQuickAdd: true,
    quickAddButton: "outlined",
  },
  // A look: round photos with the name centred under them, no price.
  roundPhotos: {
    products: viewed,
    titleAlign: "center",
    cardWidthFraction: 0.24,
    gap: 12,
    photoShape: "circle",
    showPrice: false,
    textAlign: "center",
  },

  // The products are being read and none are known yet.
  loading: { products: [], loading: true },
  loadingRelabelled: { products: [], loading: true, loadingLabel: "Fetching what you viewed" },
  loadingLabelCleared: { products: [], loading: true, loadingLabel: "" },
  // A refresh with the cards already on screen: they stay.
  loadingWithProducts: { products: viewed, loading: true },
  // Nothing viewed on this phone yet.
  nothingViewed: { products: [] },
  hidden: { products: viewed, hide: true },
  hiddenWhileLoading: { products: [], loading: true, hide: true },
  headingHidden: { products: viewed, showTitle: false },
  ownHeading: { products: viewed, title: "Still Thinking It Over?" },
  // The PM emptied the heading: no heading, never an empty one.
  headingCleared: { products: viewed, title: "  " },
  headingCentred: { products: viewed, titleAlign: "center", titleColor: "#5D4037", titleTypography: { fontSize: 18 } },
  // A product with only a first image, and one with no photo at all.
  photoFallbacks: { products: [products.firstImageOnly, products.noPhoto] },
  compareAtHidden: { products: viewed, showCompareAtPrice: false },
  // The struck-through price in the PM's own colour (§6.2 rule 17), spread over another state's props.
  ownTextColors: { compareAtPriceColor: "#101010" },
  priceHidden: { products: viewed, showPrice: false },
  // How many show: 8 by default, the PM's number, held to 2–12.
  manyProducts: { products: fourteenProducts },
  fewerProducts: { products: fourteenProducts, productCount: 3 },
  mostProducts: { products: fourteenProducts, productCount: 12 },
  productCountTooBig: { products: fourteenProducts, productCount: 40 },
  productCountTooSmall: { products: fourteenProducts, productCount: 1 },
  badProductCount: { products: fourteenProducts, productCount: "all" as unknown as TNumber },

  // Quick Add: the + on the photo by default.
  quickAdd: { products: quickAddCards, showQuickAdd: true },
  // The screen is adding the Satin Wrap Midi Dress.
  quickAddAdding: { products: quickAddCards, showQuickAdd: true, addingProductIds: [products.wrapDress.id] },
  quickAddOutlined: { products: quickAddCards, showQuickAdd: true, quickAddButton: "outlined", cardWidthFraction: 0.42 },
  quickAddOutlinedAdding: { products: quickAddCards, showQuickAdd: true, quickAddButton: "outlined", addingProductIds: [products.wrapDress.id] },
  // The filled Add to Cart, with one product being added.
  quickAddFilled: { products: quickAddCards, showQuickAdd: true, quickAddButton: "filled", cardWidthFraction: 0.42, addingProductIds: [products.slipDress.id] },
  // Filled, inside the card's spacing: the plate lines up with the photo.
  quickAddFilledInsideCardSpacing: {
    products: quickAddCards,
    showQuickAdd: true,
    quickAddButton: "filled",
    cardSpacing: { paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 10 },
  },
  quickAddRelabelled: {
    products: quickAddCards,
    showQuickAdd: true,
    addingProductIds: [products.slipDress.id],
    addToCartLabel: "Grab It",
    soldOutLabel: "All Gone",
    addToCartAccessibilityLabel: "{title}: {addToCartLabel}",
    addingLabel: "Putting it in your bag",
  },
  // Every label emptied by the PM.
  quickAddLabelsCleared: {
    products: quickAddCards,
    showQuickAdd: true,
    addingProductIds: [products.slipDress.id],
    addToCartLabel: "",
    soldOutLabel: "",
    addToCartAccessibilityLabel: "",
    addingLabel: "",
  },
  ownCartIcon: { products: quickAddCards, showQuickAdd: true, quickAddButton: "outlined", cartIcon: "bag-outline" },
  // A name the icon set doesn't have.
  unknownCartIcon: { products: quickAddCards, showQuickAdd: true, quickAddButton: "outlined", cartIcon: "trolley" },
  ownQuickAddColors: {
    products: quickAddCards,
    showQuickAdd: true,
    quickAddButton: "outlined",
    quickAddColor: "#3E2723",
    quickAddTextColor: "#5D4037",
    soldOutButtonColor: "#BDBDBD",
    soldOutButtonTextColor: "#9E9E9E",
  },

  // The favourite icon on each photo, one product saved.
  favorites: { products: quickAddCards, favoriteIds: [products.slipDress.id], showFavorites: true },
  ownFavorites: {
    products: quickAddCards,
    favoriteIds: [products.slipDress.id],
    showFavorites: true,
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    addFavoriteLabel: "Save to wishlist",
    removeFavoriteLabel: "Take off wishlist",
    favoriteColor: "#C2185B",
    favoriteBackgroundColor: "#FCE4EC",
  },

  // The PM's own card: wider, square photos shown whole, a border, round corners, its own colours and room.
  ownCardLook: {
    products: viewed,
    cardWidthFraction: 0.3,
    gap: 16,
    imageAspectRatio: "1:1",
    imageFit: "contain",
    imageBackgroundColor: "#FAFAFA",
    titleLines: "1",
    cardRadius: 12,
    showCardBorder: true,
    cardColor: "#FFF8F0",
    cardBorderColor: "#D7CCC8",
    cardSpacing: { paddingTop: 6, paddingRight: 4, paddingLeft: 4 },
    textSpacing: { paddingTop: 10, paddingLeft: 6, paddingBottom: 6 },
    textGap: 6,
    textAlign: "center",
    productTitleColor: "#3E2723",
    productTitleTypography: { fontSize: 14, fontWeight: "700" },
    priceColor: "#6D4C41",
    priceTypography: { fontSize: 13 },
    showFavorites: true,
  },
  // An oval: the Image Shape with round ends.
  ovalPhotos: { products: viewed, photoShape: "oval", imageAspectRatio: "2:3" },
  // A circle from a portrait Image Shape: still a circle.
  circleFromPortraitShape: { products: viewed, photoShape: "circle", imageAspectRatio: "4:5" },

  // What a bad publish could send: words and values off the list in the numeric and enum fields.
  badLiveLayerValues: {
    products: viewed,
    cardWidthFraction: "half" as unknown as TNumber,
    gap: "wide" as unknown as TNumber,
    imageAspectRatio: "tall",
    titleLines: "nine" as "1",
    cardRadius: "round" as unknown as TNumber,
    textGap: "loose" as unknown as TNumber,
    spacing: { marginTop: "abc", paddingLeft: -4, marginBottom: "8" } as unknown as TSpacing,
    textSpacing: { paddingTop: "abc", paddingLeft: -4, paddingBottom: "6" } as unknown as TSpacing,
  },
  // ...and numbers past each slider's end, and under it.
  numbersTooBig: { products: viewed, cardWidthFraction: 2, gap: 99, cardRadius: 99, textGap: 99, titleLines: "7" as "1" },
  numbersTooSmall: { products: viewed, cardWidthFraction: 0.01, gap: 0, cardRadius: -4, textGap: -2 },
  // ...and the choices and switches.
  badOptions: {
    products: quickAddCards,
    showQuickAdd: true,
    quickAddButton: "ghost" as unknown as "outlined",
    titleAlign: "right" as unknown as "left",
    textAlign: "right" as unknown as "left",
    imageFit: "stretch" as unknown as "cover",
    photoShape: "star" as unknown as "circle",
    showPrice: "no" as unknown as boolean,
    showCardBorder: "yes" as unknown as boolean,
    showFavorites: "yes" as unknown as boolean,
    title: 7 as unknown as string,
  },

  // Every part that takes a colour: the heading, the card's outline, an old price, the favourites, Add to Cart and Sold out.
  everyColourPart: { ...everyColourPart },
  // The PM's colours as the theme's six, each where it differs from the tile's own.
  themeColours: {
    ...everyColourPart,
    titleColor: "colors.background",
    cardColor: "colors.primary",
    cardBorderColor: "colors.accent",
    imageBackgroundColor: "colors.onBackground",
    productTitleColor: "colors.onPrimary",
    priceColor: "colors.onAccent",
    compareAtPriceColor: "colors.background",
    favoriteColor: "colors.onPrimary",
    favoriteBackgroundColor: "colors.accent",
    quickAddColor: "colors.background",
    quickAddTextColor: "colors.background",
    soldOutButtonColor: "colors.primary",
    soldOutButtonTextColor: "colors.onPrimary",
  },
  // What a bad publish could send to every colour: hexes cut short or of no colour, words, blanks, a number, a name cut short.
  badColours: {
    ...everyColourPart,
    titleColor: "#12",
    cardColor: "grey-ish",
    cardBorderColor: "  ",
    imageBackgroundColor: 7 as unknown as string,
    productTitleColor: "colors.",
    priceColor: "#GGGGGG",
    compareAtPriceColor: "",
    favoriteColor: "#12",
    favoriteBackgroundColor: "grey-ish",
    quickAddColor: "  ",
    quickAddTextColor: 7 as unknown as string,
    soldOutButtonColor: "colors.",
    soldOutButtonTextColor: "#GGGGGG",
  },
} satisfies Record<string, RecentlyViewed01Props>;
