import type { Product } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { RepeatOrders01Props } from "./index";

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

const onSale = (price: string, compareAt: string): Partial<Product> => ({
  priceRange: { min: dollars(price), max: dollars(price) },
  compareAtPriceRange: { min: dollars(compareAt), max: dollars(compareAt) },
});

/** A product's sizes, as the store sends them; only what a card reads has a value. */
const sizes = (productId: number, ...titles: string[]): Partial<Product> => ({
  variants: titles.map((title, index) => ({
    id: `gid://shopify/ProductVariant/${productId}0${index + 1}`,
    title,
    sku: null,
    availableForSale: true,
    quantityAvailable: null,
    price: dollars("0.00"),
    compareAtPrice: null,
    selectedOptions: [],
    image: null,
  })),
});

export const products = {
  essence: product(31, "Vegan Blackberry Complex Cream Essence", "29.50", { ...onSale("29.50", "35.40"), ...sizes(31, "60ml", "140ml") }),
  cleanser: product(32, "Reviving Rose Infusion Cream Cleanser", "29.00", { ...onSale("29.00", "34.80"), ...sizes(32, "145g") }),
  // One variant without options: Shopify calls it "Default Title", which is no size to show.
  serum: product(33, "Tea Tree Pore Purifying Serum", "29.00", sizes(33, "Default Title")),
  toner: product(34, "Cica Houttuynia Calming Toner", "23.50", sizes(34, "150ml")),
  // Sold out: Buy Again still opens its page, where the shopper sees what's next.
  mist: product(35, "Green Tea Seed Hydrating Mist", "18.00", { availableForSale: false }),
  // No featured image: the card takes the product's first image.
  firstImageOnly: product(36, "Bamboo Face Cloth", "9.00", {
    featuredImage: null,
    images: [{ url: "https://cdn.shopify.com/s/files/1/cloth-front_660x.jpg", altText: null, width: 660, height: 660 }],
  }),
  noPhoto: product(37, "Mystery Gift Box", "42.99", { featuredImage: null }),
};

/** What the shopper ordered lately, newest first: two on sale, one sold out. */
const ordered = [products.essence, products.cleanser, products.serum, products.toner, products.mist];
/** More than the section ever shows. */
export const fourteenProducts = Array.from({ length: 14 }, (_, index) => product(100 + index, `Sheet Mask No. ${index + 1}`, "4.50"));

/** Props for each state the tile can be in: what its tests render, and the Store's preview pictures. */
export const fixtures = {
  // The old Repeat Orders tile: YOUR TRUSTED PICKS centred over two bordered cards, a square photo, the
  // name, the price with the compare-at price, and an ink Buy Again across each card's foot.
  default: {
    products: ordered,
    titleTypography: { textTransform: "uppercase" },
    buyAgainColor: "colors.onBackground",
    buyAgainTextColor: "colors.onPrimary",
  },
  // The size bought under each name (the old Repeat Orders tile's "140ml" line): the essence bought in
  // 140ml, the cleanser in its one size; the serum's one variant has no size, the toner's bought size is
  // gone from the store, and the mist's is unknown.
  variantBought: {
    products: ordered,
    boughtVariantIds: ["gid://shopify/ProductVariant/3102", "gid://shopify/ProductVariant/3201", "gid://shopify/ProductVariant/3301", "gid://shopify/ProductVariant/3499", null],
    showVariantTitle: true,
    titleTypography: { textTransform: "uppercase" },
    buyAgainColor: "colors.onBackground",
    buyAgainTextColor: "colors.onPrimary",
  },
  // The sizes passed, but the PM left the line off (the default).
  variantBoughtOff: { products: ordered, boughtVariantIds: ["gid://shopify/ProductVariant/3102"] },
  // The PM's colour and type for the size.
  variantBoughtOwnLook: {
    products: ordered,
    boughtVariantIds: ["gid://shopify/ProductVariant/3102"],
    showVariantTitle: true,
    variantTitleColor: "#6D4C41",
    variantTitleTypography: { fontSize: 12, fontWeight: "600" },
  },
  // What a bad publish or an older wiring could send: no list of sizes, or one that isn't a list.
  variantBoughtWithoutIds: { products: ordered, showVariantTitle: true },
  variantBoughtNotAList: { products: ordered, showVariantTitle: true, boughtVariantIds: "140ml" as unknown as string[] },
  // A look: smaller borderless cards on a grey ground, the heading at the left, a round outlined Buy Again.
  outlinedButton: {
    products: ordered,
    title: "Order Again",
    titleAlign: "left",
    cardWidthFraction: 0.42,
    gap: 12,
    imageAspectRatio: "4:5",
    showCardBorder: false,
    cardRadius: 12,
    cardColor: "#F1F1F1",
    imageBackgroundColor: "colors.background",
    buyAgainButton: "outlined",
    buyAgainCornerRadius: 20,
  },

  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    products: ordered,
    boughtVariantIds: ["gid://shopify/ProductVariant/3102"],
    showVariantTitle: true,
    titleColor: "#12",
    imageBackgroundColor: "grey-ish",
    variantTitleColor: "  ",
    cardColor: 7 as unknown as string,
    cardBorderColor: "colors.",
    productTitleColor: "#GGGGGG",
    priceColor: "",
    compareAtPriceColor: "struck",
    buyAgainColor: "brand",
    buyAgainTextColor: "#1",
  },
  badColoursOutlined: { products: ordered, buyAgainButton: "outlined", buyAgainColor: "brand", buyAgainTextColor: "#1" },

  // The products are being read and none are known yet.
  loading: { products: [], loading: true },
  loadingRelabelled: { products: [], loading: true, loadingLabel: "Finding your favourites" },
  loadingLabelCleared: { products: [], loading: true, loadingLabel: "" },
  // A refresh with the cards already on screen: they stay.
  loadingWithProducts: { products: ordered, loading: true },
  // Signed out, or no orders yet: the screen passes none.
  noPastOrders: { products: [] },
  hidden: { products: ordered, hide: true },
  hiddenWhileLoading: { products: [], loading: true, hide: true },
  headingHidden: { products: ordered, showTitle: false },
  ownHeading: { products: ordered, title: "Running Low?" },
  // The PM emptied the heading: no heading, never an empty one.
  headingCleared: { products: ordered, title: "  " },
  headingAtLeft: { products: ordered, titleAlign: "left", titleColor: "#2E7D32", titleTypography: { fontSize: 20 } },
  // A product with only a first image, and one with no photo at all.
  photoFallbacks: { products: [products.firstImageOnly, products.noPhoto] },
  compareAtHidden: { products: ordered, showCompareAtPrice: false },
  // The struck-through price in the PM's own colour (§6.2 rule 17), spread over another state's props.
  ownTextColors: { compareAtPriceColor: "#101010" },
  priceHidden: { products: ordered, showPrice: false },
  // How many show: 8 by default, the PM's number, held to 2–12.
  manyProducts: { products: fourteenProducts },
  fewerProducts: { products: fourteenProducts, productCount: 3 },
  mostProducts: { products: fourteenProducts, productCount: 12 },
  productCountTooBig: { products: fourteenProducts, productCount: 40 },
  productCountTooSmall: { products: fourteenProducts, productCount: 1 },
  badProductCount: { products: fourteenProducts, productCount: "all" as unknown as TNumber },

  // The PM's words for the button and its screen-reader name.
  buyAgainRelabelled: { products: ordered, buyAgainLabel: "Reorder", buyAgainAccessibilityLabel: "Order {title} again" },
  // Both emptied by the PM.
  buyAgainLabelsCleared: { products: ordered, buyAgainLabel: " ", buyAgainAccessibilityLabel: "" },
  // The PM's own button: colours, corners and type.
  ownButtonLook: {
    products: ordered,
    buyAgainColor: "#2E7D32",
    buyAgainTextColor: "#F1F8E9",
    buyAgainCornerRadius: 12,
    buyAgainTypography: { fontSize: 16, fontWeight: "700" },
  },
  // Outlined in the PM's colour: the words keep their own default until the PM sets them too.
  outlinedInOwnColor: { products: ordered, buyAgainButton: "outlined", buyAgainColor: "#2E7D32" },
  outlinedInOwnColors: { products: ordered, buyAgainButton: "outlined", buyAgainColor: "#2E7D32", buyAgainTextColor: "#1B5E20" },

  // The PM's own card: the photo shown whole, no border, square corners, its own colours, room and type.
  ownCardLook: {
    products: ordered,
    cardWidthFraction: 0.4,
    gap: 8,
    imageAspectRatio: "3:4",
    imageFit: "contain",
    imageBackgroundColor: "#FAFAFA",
    titleLines: "1",
    cardRadius: 0,
    showCardBorder: false,
    cardColor: "#FFF8F0",
    cardBorderColor: "#D7CCC8",
    cardSpacing: { paddingTop: 4, paddingRight: 6, paddingBottom: 8, paddingLeft: 6 },
    textSpacing: { paddingTop: 12, paddingBottom: 6 },
    textGap: 8,
    textAlign: "center",
    productTitleColor: "#3E2723",
    productTitleTypography: { fontSize: 16, fontWeight: "600" },
    priceColor: "#6D4C41",
    priceTypography: { fontSize: 14 },
  },
  // Round photos: a circle from a portrait Image Shape is still a circle; an oval keeps the shape.
  circlePhotos: { products: ordered, photoShape: "circle", imageAspectRatio: "4:5" },
  ovalPhotos: { products: ordered, photoShape: "oval", imageAspectRatio: "2:3" },

  // What a bad publish could send: words and values off the list in the numeric and enum fields.
  badLiveLayerValues: {
    products: ordered,
    cardWidthFraction: "half" as unknown as TNumber,
    gap: "wide" as unknown as TNumber,
    imageAspectRatio: "tall",
    titleLines: "nine" as "1",
    cardRadius: "round" as unknown as TNumber,
    textGap: "loose" as unknown as TNumber,
    buyAgainCornerRadius: "pill" as unknown as TNumber,
    spacing: { marginTop: "abc", paddingLeft: -4, marginBottom: "8" } as unknown as TSpacing,
    cardSpacing: { paddingTop: "abc", paddingLeft: -4, paddingBottom: "6" } as unknown as TSpacing,
  },
  // ...and numbers past each slider's end, and under it.
  numbersTooBig: { products: ordered, cardWidthFraction: 2, gap: 99, cardRadius: 99, textGap: 99, buyAgainCornerRadius: 99, titleLines: "7" as "1" },
  numbersTooSmall: { products: ordered, cardWidthFraction: 0.1, gap: 0, cardRadius: -4, textGap: -2, buyAgainCornerRadius: -1 },
  // ...and the choices and switches.
  badOptions: {
    products: ordered,
    buyAgainButton: "ghost" as unknown as "filled",
    titleAlign: "right" as unknown as "left",
    textAlign: "right" as unknown as "left",
    imageFit: "stretch" as unknown as "cover",
    photoShape: "star" as unknown as "circle",
    showPrice: "no" as unknown as boolean,
    showCardBorder: "no" as unknown as boolean,
    buyAgainLabel: 42 as unknown as string,
    title: 7 as unknown as string,
  },
} satisfies Record<string, RepeatOrders01Props>;
