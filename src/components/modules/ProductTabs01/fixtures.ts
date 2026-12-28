import type { TNumber } from "@tiledev/types";
import type { ProductTabs01Props } from "./index";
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
};

/** Six products with photos, one on sale and one sold out: what the layouts are shown with. */
const showcase = [products.wrapTop, products.cardigan, products.onSale, products.tote, products.skirt, products.soldOut];
/** Four products with photos, all to buy. */
const fourToBuy = [products.wrapTop, products.cardigan, products.tote, products.skirt];

/** A collection the PM picked for a tab, as the dashboard's collection list keeps it (tabs draw no picture). */
const tab = (handle: string, title: string) =>
  ({ type: "collection", id: `gid://shopify/Collection/${handle}`, handle, title, image: null }) as const;
/** Four tabs, as a fashion store's home page shows them. */
const fourTabs = [tab("denim", "Denim"), tab("tops", "Tops"), tab("dresses", "Dresses"), tab("jewelry", "Jewelry")];

const openCollection = () => undefined;

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // What a dropped tile draws before the PM sets anything: the tabs the drop filled, the screen's data and callbacks.
  fieldsUnset: { tabCollections: fourTabs, products: fourToBuy, onPressViewAll: openCollection },

  // Each layout, drawn with values only (its layout's picture; the Store's picture is `row`).
  // Over a row of cards: the chosen tab filled pink, the others grey.
  row: {
    products: showcase,
    favoriteIds: [products.cardigan.id],
    title: "Our Favourites",
    showViewAll: false,
    onPressViewAll: openCollection,
    layout: "row",
    tabCollections: fourTabs,
    selectedTabHandle: "denim",
    selectedTabColor: "#D6457F",
    selectedTabTextColor: "#FFFFFF",
    tabColor: "#F2F2F2",
    tabTextColor: "#8A8A8A",
    imageAspectRatio: "4:5",
    showFavorites: true,
    favoriteColor: "#D6457F",
  },
  // Over a grid of two: the chosen tab in ink, the others outlined.
  grid: {
    products: fourToBuy,
    title: "New In",
    onPressViewAll: openCollection,
    layout: "grid",
    tabCollections: [tab("dresses", "Dresses"), tab("tops", "Tops"), tab("skirts", "Skirts")],
    selectedTabHandle: "dresses",
    selectedTabColor: "colors.onBackground",
    selectedTabTextColor: "colors.background",
    tabColor: "colors.background",
    tabBorderColor: "#E2E2E2",
    showCardBorder: false,
    cardColor: "colors.background",
  },
  // The old catalog's Multi-collection Product Carousel: square tabs, the saving at the photo's foot as a
  // percent, the heart in a square beside a filled Add to Cart.
  squareTabs: {
    products: showcase,
    favoriteIds: [products.onSale.id],
    title: "Most Popular",
    showViewAll: false,
    onPressViewAll: openCollection,
    layout: "squareTabs",
    tabCollections: [tab("skin-care", "Skin Care"), tab("aromatica", "Aromatica"), tab("kuoca", "Kuoca"), tab("hair-care", "Hair care")],
    selectedTabHandle: "skin-care",
    tabCornerRadius: 4,
    selectedTabColor: "#B87459",
    cardWidthFraction: 0.46,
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

  // None chosen yet (or a choice not in the list): the first tab.
  noneChosen: { products: fourToBuy, tabCollections: fourTabs },
  chosenNotInList: { products: fourToBuy, tabCollections: fourTabs, selectedTabHandle: "sale" },
  // No tabs yet: a placeholder on dev, nothing on prod.
  noTabs: { products: [], tabCollections: [] },
  // The chosen collection's products are being read, have failed, or are none.
  loading: { products: [], loading: true, tabCollections: fourTabs, selectedTabHandle: "tops" },
  error: { products: [], error: true, onRetry: () => undefined, tabCollections: fourTabs, selectedTabHandle: "tops" },
  emptyCollection: { products: [], tabCollections: fourTabs, selectedTabHandle: "jewelry", onPressViewAll: openCollection },
  emptyRelabelled: { products: [], tabCollections: fourTabs, emptyLabel: "Jewellery is coming soon" },
  emptyLabelCleared: { products: [], tabCollections: fourTabs, emptyLabel: " " },
  // Hidden, tabs and all.
  hidden: { products: fourToBuy, tabCollections: fourTabs, hide: true },
  // Tabs that can't be shown (no words, no collection) are left out.
  someUnusable: {
    products: fourToBuy,
    tabCollections: [tab("denim", "Denim"), tab("tops", "  "), tab("", "Dresses"), tab(42 as unknown as string, "Jewelry")],
  },
  // More than the 10 the section draws.
  tooMany: { products: fourToBuy, tabCollections: Array.from({ length: 12 }, (_, index) => tab(`edit-${index + 1}`, `Edit ${index + 1}`)) },
  // The grid of 3, and the row's card width.
  gridOfThree: { products: fourToBuy, tabCollections: fourTabs, layout: "grid", columns: "3" },
  ownCardWidth: { products: fourToBuy, tabCollections: fourTabs, cardWidthFraction: 0.5 },
  // What a bad publish could send to the tabs.
  tabsNotAList: { products: fourToBuy, tabCollections: "denim" as unknown as ProductTabs01Props["tabCollections"] },
  badCorners: { products: fourToBuy, tabCollections: fourTabs, tabCornerRadius: "round" as unknown as TNumber },
  cornersTooBig: { products: fourToBuy, tabCollections: fourTabs, tabCornerRadius: 99 },
  badLayout: { products: fourToBuy, tabCollections: fourTabs, layout: "masonry" as "row" },
  // The tabs' colours as the theme's six, each where it differs from the tile's own.
  tabsInThemeColours: {
    products: fourToBuy,
    tabCollections: fourTabs,
    selectedTabColor: "colors.background",
    selectedTabTextColor: "colors.onBackground",
    tabColor: "colors.primary",
    tabTextColor: "colors.onPrimary",
    tabBorderColor: "colors.accent",
  },
  // What a bad publish could send to the tabs' colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    products: fourToBuy,
    tabCollections: fourTabs,
    selectedTabColor: "#12",
    selectedTabTextColor: "grey-ish",
    tabColor: "  ",
    tabTextColor: 7 as unknown as string,
    tabBorderColor: "colors.",
  },
} satisfies Record<string, ProductTabs01Props>;
