import type { TShopifyCollectionList, TSpacing, TTypography } from "@tiledev/types";
import type { SuggestionPills01Props } from "./index";

/** A collection the PM picked, as the dashboard's collection list keeps it: its handle, the item's words and picture. */
const pick = (handle: string, title: string, image: string | null = null) =>
  ({ type: "collection", id: `gid://shopify/Collection/${handle}`, handle, title, image }) as const;

const pills = [
  pick("tops", "Tops"),
  pick("t-shirts", "T-Shirts"),
  pick("shoes-accessories", "Shoes & Accessories"),
];

/** A product the PM picked, as the dashboard's list keeps it: its handle, the item's words and picture. */
const product = (handle: string, title: string) =>
  ({ type: "product", id: `gid://shopify/Product/${handle}`, handle, title, image: `https://cdn.example.com/products/${handle}.jpg` }) as const;

/**
 * Pills saved before products could be picked (the collection list, until 2026-10-18), as the Live Layer
 * holds them: typed as that list, so they still fit the list with both.
 */
const savedCollectionPills: TShopifyCollectionList = [
  {
    type: "collection",
    id: "gid://shopify/Collection/430453424443",
    handle: "tops",
    title: "Tops",
    image: "https://cdn.shopify.com/s/files/1/0689/7818/0411/collections/tops.jpg",
  },
  { type: "collection", id: "gid://shopify/Collection/430453457211", handle: "t-shirts", title: "T-Shirts", image: null },
];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // 20 pills, more than the 15 the tile draws (a PM's list is bounded, 2026-10-16).
  tooMany: { items: Array.from({ length: 20 }, (_, index) => pick(`collection-${index + 1}`, `Collection ${index + 1}`)) },
  byCategory: { title: "Shop by category", items: pills },
  noHeading: { items: pills },
  headingHidden: { title: "Shop by category", showTitle: false, items: pills },
  noIcon: { title: "Shop by category", items: pills, showIcon: false },
  otherIcon: { items: pills, icon: "pricetag-outline" },
  blankIcon: { items: pills, icon: "  " },
  // Pills that can't open anything, or have no words, are left out; spaces round a handle are trimmed.
  someUnusable: {
    items: [
      pick("  tops  ", "Tops"),
      pick("sale", ""),
      pick("", "Sale"),
    ],
  },
  noPills: { title: "Shop by category", items: [] },
  itemsNotAList: { title: "Shop by category", items: "tops" as unknown as SuggestionPills01Props["items"] },
  hidden: { title: "Shop by category", items: pills, hide: true },

  // The PM's look.
  restyled: {
    title: "Popular Searches",
    items: pills,
    titleColor: "#C2185B",
    titleTypography: { fontSize: 22, fontWeight: "700" },
    labelColor: "#1B5E20",
    labelTypography: { fontSize: 14 },
    iconColor: "#D4A373",
    spacing: { marginTop: 0, paddingBottom: 8 },
  },

  // What a bad publish could send.
  badLiveLayerValues: {
    title: "Shop by category",
    items: pills,
    titleTypography: { fontSize: "huge" } as unknown as TTypography,
    spacing: { marginTop: "lots" } as unknown as TSpacing,
  },

  // A collection's rail: rounded outlined pills a gap apart, the collection on screen filled.
  outlinedRail: {
    items: pills,
    showIcon: false,
    pillColor: "colors.background",
    pillBorderColor: "#E2E2E2",
    pillBorderWidth: "1",
    pillCornerRadius: 24,
    pillSpacing: { paddingRight: 12, paddingLeft: 12 },
    pillGap: 8,
    selectedPillColor: "colors.primary",
    selectedLabelColor: "colors.onPrimary",
    selectedHandle: "t-shirts",
  },
  hairlineOutline: { items: pills, pillBorderWidth: "hairline", pillBorderColor: "#9E9E9E" },
  // The chosen pill in its default colours, its handle with spaces round it.
  chosenByDefault: { items: pills, selectedHandle: "  tops  " },
  // A handle no pill has: none is chosen.
  chosenNotInList: { items: pills, selectedHandle: "sale" },
  // What a bad publish could send to the pills' look.
  // Product pills (2026-10-18): each opens its product. Outlined, rounded, no icon (the Outlined Pills
  // layout, the old Product Slider (Small) 01).
  productPills: {
    layout: "outlinedRow",
    title: "YOU MIGHT BE INTERESTED IN",
    titleTypography: { fontSize: 14, fontWeight: "500", letterSpacing: 1.5 },
    items: [product("long-sleeve-hooded-cardigan", "Long Sleeve Hooded Cardigan"), product("turtleneck-dress", "Turtleneck Dress"), product("pleated-midi-skirt", "Pleated Midi Skirt")],
    showIcon: false,
    labelTypography: { fontSize: 13 },
    pillBorderWidth: "1",
    pillBorderColor: "colors.onBackground",
    pillCornerRadius: 24,
    pillSpacing: { paddingTop: 8, paddingRight: 14, paddingBottom: 8, paddingLeft: 14 },
    pillGap: 8,
  },
  // Collections and products in one row; a product sharing the open collection's handle isn't chosen.
  mixedPills: {
    items: [pick("tops", "Tops"), product("turtleneck-dress", "Turtleneck Dress"), product("tops", "The Tops Bundle"), pick("sale", "Sale")],
    selectedHandle: "tops",
  },
  // Collection pills saved before products could be picked.
  savedCollectionPills: { title: "Shop by category", items: savedCollectionPills, selectedHandle: "t-shirts" },
  badPillLook: {
    items: pills,
    pillColor: "  ",
    pillBorderWidth: "thick" as unknown as "1",
    pillCornerRadius: "round" as unknown as number,
    pillSpacing: { paddingTop: "lots", paddingLeft: -4 } as unknown as TSpacing,
    pillGap: "wide" as unknown as number,
    selectedHandle: 42 as unknown as string,
  },

  // Columns (2026-10-18): text links with the trending icon, two to a line (the old Text Collection Grid).
  textLinksInColumns: {
    title: "Trending Now",
    items: [pick("skin-care", "Skin Care"), pick("hair-care", "Hair Care"), pick("lip-care", "Lip Care"), pick("bath-care", "Bath Care")],
    layout: "columns",
    pillGap: 16,
  },
  // Three to a line, outlined pills, the open collection's pill among them.
  outlinedPillsInColumns: {
    items: [pick("tops", "Tops"), pick("t-shirts", "T-Shirts"), pick("cardigans", "Cardigans"), pick("sweaters", "Sweaters"), pick("shoes-accessories", "Shoes & Accessories")],
    layout: "columns",
    columns: 3,
    showIcon: false,
    pillBorderWidth: "1",
    pillCornerRadius: 16,
    pillGap: 8,
    selectedHandle: "cardigans",
  },
  // A grey block behind the heading and the pills, inset from the screen's sides (2026-10-19): in two
  // columns (the old Text Collection Grid "Trending Now") and in a row (the old Thin Collection Carousel);
  // the layouts Columns on a Block and Row on a Block since 2026-10-20.
  trendingBlockInColumns: {
    title: "Trending Now",
    items: [pick("skin-care", "Skin Care"), pick("hair-care", "Hair Care"), pick("lip-care", "Lip Care"), pick("bath-care", "Bath Care")],
    layout: "blockColumns",
    pillGap: 12,
    backgroundColor: "#F1F1F1",
    titleTypography: { fontSize: 15 },
    labelTypography: { fontSize: 13 },
    spacing: { marginTop: 16, marginLeft: 16, marginRight: 16, paddingTop: 16, paddingBottom: 12 },
  },
  trendingBlockInRow: {
    title: "Trending Now",
    items: [pick("skin-care", "Skin Care"), pick("hair-care", "Hair Care"), pick("lip-care", "Lip Care"), pick("bath-care", "Bath Care")],
    layout: "blockRow",
    pillGap: 8,
    backgroundColor: "#F1F1F1",
    titleTypography: { fontSize: 15 },
    labelTypography: { fontSize: 13 },
    spacing: { marginTop: 16, marginLeft: 16, marginRight: 16, paddingTop: 16, paddingBottom: 12 },
  },
  sectionColourEmptied: { title: "Shop by category", items: pills, backgroundColor: "  " },
  // The PM's colours: the six theme colours, and colours written out; a chosen pill and outlines.
  ownColours: {
    title: "Shop by category",
    items: pills,
    selectedHandle: "tops",
    pillBorderWidth: "1",
    titleColor: "colors.primary",
    labelColor: "#37474F",
    iconColor: "colors.accent",
    backgroundColor: "colors.background",
    pillColor: "#FFF8E1",
    pillBorderColor: "rgba(0,0,0,0.3)",
    selectedPillColor: "colors.primary",
    selectedLabelColor: "colors.onPrimary",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    title: "Shop by category",
    items: pills,
    selectedHandle: "tops",
    pillBorderWidth: "1",
    titleColor: "#12",
    labelColor: "grey-ish",
    iconColor: "  ",
    backgroundColor: 7 as unknown as string,
    pillColor: "colors.",
    pillBorderColor: "#GGGGGG",
    selectedPillColor: "ink",
    selectedLabelColor: "paper",
  },
  // The count as words, out of range, and a layout off the list (the row).
  columnsInWords: { items: pills, layout: "columns", columns: "4" as unknown as number },
  columnsOutOfRange: { items: pills, layout: "columns", columns: 9 },
  badLayout: { items: pills, layout: "grid" as "row", columns: 3 },
} satisfies Record<string, SuggestionPills01Props>;
