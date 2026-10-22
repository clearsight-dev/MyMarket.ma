import type { TSpacing } from "@tiledev/types";
import type { MenuAccordion01Props, MenuAccordionItem } from "./index";

const picture = (name: string) => `https://cdn.example.com/collections/${name}.jpg`;
const page = (path: string) => `https://www.example.com/${path}`;

const POLICY_PAGES: MenuAccordionItem[] = [
  { title: "Shipping Policy", linkUrl: page("policies/shipping-policy") },
  { title: "Returns & Exchanges", linkUrl: page("pages/returns") },
  { title: "Privacy Policy", linkUrl: page("policies/privacy-policy") },
];

const COLLECTIONS: MenuAccordionItem[] = [
  { title: "Dresses", collectionHandle: "dresses", imageUrl: picture("dresses") },
  { title: "Tops", collectionHandle: "tops", imageUrl: picture("tops") },
  { title: "Shoes", collectionHandle: "shoes", imageUrl: picture("shoes") },
  { title: "Skirts", collectionHandle: "skirts", imageUrl: picture("skirts") },
  { title: "Bags", collectionHandle: "bags", imageUrl: picture("bags") },
];

/** Props for each state the tile can be in: what its tests render, and the Store's preview pictures (each look open). */
export const fixtures = {
  // Pages in an outlined, rounded box, open, a line under the heading and an arrow on each row (the
  // Outlined Links layout; the old Accordion With Links 01).
  linksOutlined: {
    layout: "linksOutlined",
    title: "Help & Policies",
    items: POLICY_PAGES,
    accordionStartsOpen: true,
    rowStyle: "outlined",
    rowCornerRadius: 8,
    spacing: { marginLeft: 16, marginRight: 16, marginTop: 8, marginBottom: 8 },
  },
  // Collections on a grey fill, open, the rows without arrows (the Filled Links layout; the old Dropdown
  // Collection List).
  linksFilled: {
    layout: "linksFilled",
    title: "Shop by Category",
    items: COLLECTIONS.slice(0, 3),
    accordionStartsOpen: true,
    showChevron: false,
    rowColor: "#F1F1F1",
    spacing: { marginLeft: 16, marginRight: 16, marginTop: 8, marginBottom: 8 },
  },
  // A sideways row of collection cards, each a small photo over its name, in an outlined box.
  cards: {
    title: "All Collections",
    items: COLLECTIONS,
    layout: "cards",
    accordionStartsOpen: true,
    rowStyle: "outlined",
    rowCornerRadius: 12,
    spacing: { marginLeft: 16, marginRight: 16, marginTop: 8, marginBottom: 8 },
  },
  // A picture for the heading, its words and arrow on a pill at its lower left, the rows on a fill under it.
  pictureHeading: {
    title: "New Arrivals",
    imageUrl: picture("new-arrivals"),
    items: [
      { title: "Skin Care", collectionHandle: "skin-care" },
      { title: "Hair Care", collectionHandle: "hair-care" },
      { title: "Bath & Body", collectionHandle: "bath-body" },
    ],
    accordionStartsOpen: true,
    rowColor: "#F1F1F1",
    rowSpacing: { paddingTop: 14, paddingBottom: 14, paddingLeft: 16, paddingRight: 16 },
    showDivider: false,
  },
  // The picture's pill in its middle.
  pictureHeadingCentred: {
    title: "Beauty",
    imageUrl: picture("beauty"),
    items: COLLECTIONS.slice(0, 3),
    wordsAlign: "center",
    aspectRatio: 2.5,
  },
  // The picture on its own above the plain heading row (an icon before its words), which opens and
  // closes the group; all in a rounded outline.
  pictureAboveHeading: {
    title: "Summer Edit",
    imageUrl: picture("summer-edit"),
    picturePlacement: "aboveHeading",
    aspectRatio: 2.5,
    showIcon: true,
    icon: "sunny-outline",
    items: COLLECTIONS.slice(0, 3),
    accordionStartsOpen: true,
    rowStyle: "outlined",
    rowCornerRadius: 12,
    spacing: { marginLeft: 16, marginRight: 16, marginTop: 8, marginBottom: 8 },
  },
  // The Account page's use: closed, an icon before the heading, as the menu rows around it.
  accountGroup: {
    title: "VIP Rewards",
    showIcon: true,
    icon: "diamond-outline",
    items: [
      { title: "How It Works", linkUrl: page("pages/vip-rewards") },
      { title: "Rewards Terms", linkUrl: page("pages/vip-terms") },
    ],
  },
  closed: { title: "Help & Policies", items: POLICY_PAGES },
  // Three collections, open, nothing coloured: the tile's own colours.
  openCollections: { title: "Shop by Category", items: COLLECTIONS.slice(0, 3), accordionStartsOpen: true },
  // The PM's colours: the six theme colours, and colours written out.
  ownColours: {
    title: "Shop by Category",
    items: COLLECTIONS.slice(0, 3),
    accordionStartsOpen: true,
    titleColor: "colors.primary",
    textColor: "#37474F",
    iconColor: "colors.accent",
    dividerColor: "rgba(0,0,0,0.3)",
    rowColor: "colors.background",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    title: "Shop by Category",
    items: COLLECTIONS.slice(0, 3),
    accordionStartsOpen: true,
    titleColor: "#12",
    textColor: "grey-ish",
    iconColor: "  ",
    dividerColor: 7 as unknown as string,
    rowColor: "colors.",
  },
  badCardColours: { title: "Shop by Category", items: COLLECTIONS.slice(0, 3), layout: "cards", accordionStartsOpen: true, imageBackgroundColor: "#GGGGGG" },
  badPillColour: { title: "New Arrivals", imageUrl: picture("new-arrivals"), items: POLICY_PAGES, titlePillColor: "beige-ish" },
  // A row with both a page and a collection: the page wins.
  pageAndCollection: { title: "Sale", items: [{ title: "Sale Terms", linkUrl: page("pages/sale-terms"), collectionHandle: "sale" }] },

  // Nothing to show: no heading, no items, or no item with words and somewhere to go.
  noTitle: { title: "", items: POLICY_PAGES },
  noItems: { title: "Help & Policies", items: [] },
  itemsGoNowhere: { title: "Help & Policies", items: [{ title: "Returns" }, { linkUrl: page("pages/returns") }] },

  // What a bad publish could send: items that aren't items, a page that isn't https, an item without
  // words, a card without a picture; more items than the group draws; words where numbers go.
  badItems: {
    title: "Help & Policies",
    layout: "cards",
    accordionStartsOpen: true,
    items: [
      "not an item" as unknown as MenuAccordionItem,
      { title: "Insecure", linkUrl: "http://www.example.com/pages/insecure" },
      { title: "  ", collectionHandle: "blank" },
      { title: "Kept", linkUrl: "http://www.example.com/pages/insecure", collectionHandle: "kept" },
      { title: "No Picture", collectionHandle: "no-picture", imageUrl: "ftp://cdn.example.com/x.jpg" },
    ],
  },
  tooManyItems: {
    title: "Everything",
    accordionStartsOpen: true,
    items: Array.from({ length: 18 }, (_, n) => ({ title: `Collection ${n + 1}`, collectionHandle: `collection-${n + 1}` })),
  },
  badLiveLayerValues: {
    title: "Help & Policies",
    items: POLICY_PAGES,
    imageUrl: picture("help"),
    picturePlacement: "below" as unknown as "aboveHeading",
    accordionStartsOpen: "yes" as unknown as boolean,
    layout: "carousel" as unknown as "cards",
    rowStyle: "boxed" as unknown as "outlined",
    aspectRatio: "wide" as unknown as number,
    rowCornerRadius: 40,
    cardWidthFraction: "big" as unknown as number,
    icon: "envelope",
    spacing: { marginTop: "lots", marginLeft: -14, paddingBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, MenuAccordion01Props>;
