import type { TSpacing, TTypography } from "@tiledev/types";
import type { CollectionsGrid01Props } from "./index";

/** A collection the PM picked, as the dashboard's collection list keeps it: its handle, the item's words and picture. */
const pick = (handle: string, title: string, image: string | null = null) =>
  ({ type: "collection", id: `gid://shopify/Collection/${handle}`, handle, title, image }) as const;

const cards = {
  dresses: pick("dresses", "Dresses", "https://cdn.example.com/collections/dresses.jpg"),
  tops: pick("tops", "Tops", "https://cdn.example.com/collections/tops.jpg"),
  shoes: pick("shoes-accessories", "Shoes + Accessories", "https://cdn.example.com/collections/shoes.jpg"),
  sale: pick("sale", "Sale", "https://cdn.example.com/collections/sale.jpg"),
  cardigans: pick("cardigans", "Cardigans", "https://cdn.example.com/collections/cardigans.jpg"),
  sets: pick("matching-sets", "Matching Sets", "https://cdn.example.com/collections/matching-sets.jpg"),
  layers: pick("layers", "Layers", "https://cdn.example.com/collections/layers.jpg"),
  neutrals: pick("neutrals", "Neutrals", "https://cdn.example.com/collections/neutrals.jpg"),
  activeBottoms: pick("active-bottoms", "Active Bottoms", "https://cdn.example.com/collections/active-bottoms.jpg"),
};

/** A beauty store's departments, as the old circle and pill tiles showed them. */
const beauty = {
  skin: pick("skin-care", "Skin Care", "https://cdn.example.com/collections/skin-care.jpg"),
  hair: pick("hair-care", "Hair Care", "https://cdn.example.com/collections/hair-care.jpg"),
  face: pick("face-care", "Face Care", "https://cdn.example.com/collections/face-care.jpg"),
  lip: pick("lip-care", "Lip Care", "https://cdn.example.com/collections/lip-care.jpg"),
  aromatica: pick("aromatica", "Aromatica", "https://cdn.example.com/collections/aromatica.jpg"),
  bath: pick("bath-care", "Bath Care", "https://cdn.example.com/collections/bath-care.jpg"),
  herbal: pick("herbal", "Herbal", "https://cdn.example.com/collections/herbal.jpg"),
  trending: pick("trending", "Trending", "https://cdn.example.com/collections/trending.jpg"),
};
/** A pet store's, for the arches. */
const pets = [
  pick("pet-beds", "Pets Bed & Mat", "https://cdn.example.com/collections/pet-beds.jpg"),
  pick("pet-toys", "Pets Toys", "https://cdn.example.com/collections/pet-toys.jpg"),
  pick("pet-bowls", "Pets Food Bowl", "https://cdn.example.com/collections/pet-bowls.jpg"),
  pick("pet-accessories", "Pets Accessories", "https://cdn.example.com/collections/pet-accessories.jpg"),
];
/** A home store's rooms, for the large peeking cards. */
const rooms = [
  pick("furniture", "Furniture", "https://cdn.example.com/collections/furniture.jpg"),
  pick("bed-room", "Bed Room", "https://cdn.example.com/collections/bed-room.jpg"),
  pick("dining", "Dining", "https://cdn.example.com/collections/dining.jpg"),
];

const fourCards = [cards.dresses, cards.tops, cards.shoes, cards.sale];
/** Four of a fashion store's departments, as old Home pages showed them. */
const departments = [cards.tops, cards.dresses, cards.sets, cards.layers];
/** Six, for the staggered grid and two bento blocks. */
const sixCards = [cards.tops, cards.cardigans, cards.dresses, cards.sets, cards.layers, cards.sale];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // 20 cards, more than the 15 the tile draws (a PM's list is bounded, 2026-10-16).
  tooMany: { items: Array.from({ length: 20 }, (_, index) => pick(`collection-${index + 1}`, `Collection ${index + 1}`)) },
  shopAll: { title: "SHOP ALL:", items: fourCards },
  noHeading: { items: fourCards },
  headingHidden: { title: "SHOP ALL:", showTitle: false, items: fourCards },
  threePerRow: { title: "Departments", items: fourCards, columns: 3 },
  threePerRowInWords: { items: fourCards, columns: "3" as unknown as number },
  onePerRow: { items: fourCards, columns: 1 },
  // A card with no photo still shows its name, over a plain square.
  noPhoto: { items: [pick("new-arrivals", "New Arrivals"), cards.tops] },
  // Cards that can't open anything, or have no words, are left out; spaces round a handle are trimmed.
  someUnusable: {
    items: [
      pick("  dresses  ", "Dresses", cards.dresses.image),
      pick("tops", ""),
      pick("", "Shoes"),
      pick(42 as unknown as string, "Sale"),
    ],
  },
  noCards: { title: "SHOP ALL:", items: [] },
  onlyUnusableCards: { title: "SHOP ALL:", items: [pick("", "")] },
  itemsNotAList: { title: "SHOP ALL:", items: "dresses" as unknown as CollectionsGrid01Props["items"] },

  // The PM's look.
  restyled: {
    title: "Shop the Edit",
    items: fourCards,
    titleColor: "#C2185B",
    titleTypography: { fontSize: 20, fontWeight: "700" },
    labelColor: "#1B5E20",
    labelTypography: { fontSize: 14, letterSpacing: 0, textTransform: "none" },
    borderColor: "#D4A373",
    spacing: { marginTop: 0, paddingBottom: 24 },
  },
  themeColours: { title: "SHOP ALL:", items: fourCards, titleColor: "colors.primary", borderColor: "#E2E2E2" },

  // What a bad publish could send.
  badLiveLayerValues: {
    title: "SHOP ALL:",
    items: fourCards,
    columns: "lots" as unknown as number,
    titleTypography: { fontSize: "huge" } as unknown as TTypography,
    spacing: { marginTop: "lots", paddingBottom: -4 } as unknown as TSpacing,
  },
  columnsOutOfRange: { items: fourCards, columns: 7 },

  // The PM hid the grid: neither the heading nor the cards.
  hidden: { title: "SHOP ALL:", items: fourCards, hide: true },
  // What a bad publish could send to the switch: words, which keep the grid.
  badHide: { title: "SHOP ALL:", items: fourCards, hide: "yes" as unknown as boolean },

  // Layouts and options added 2026-10-18, one look each (the Store's pictures are drawn from these).
  // A sideways row of round photos, each name in a see-through pill: CollectionsCarousel01's look.
  rowOfCircles: { title: "Shop by Collections", items: sixCards, layout: "row" },
  // Two columns of cards of different heights.
  staggered: { title: "TRENDING", items: [cards.tops, cards.cardigans, cards.dresses, cards.layers], layout: "staggered" },
  // A tall card beside two short ones, under a heading and a line.
  bento: {
    title: "Radiance Rituals",
    subtitle: "Discover skin-loving formulas and cult favourites that deliver results",
    items: [cards.tops, cards.dresses, cards.layers],
    layout: "bento",
    borderColor: "#E2E2E2",
  },
  // Each name on a coloured bar across its photo's foot.
  nameOnBar: { items: departments, nameOnBar: true, borderColor: "#E2E2E2" },
  // The names at the cards' left, under whole photos on a light grey ground with no corners (the old
  // Collection/Product Grid as collections).
  namesAtLeft: { items: fourCards, labelAlign: "left", cardColor: "#F5F5F5", borderColor: "#E2E2E2" },
  // Bento blocks, each name at the left over its photo's foot (the old Products & Collections Bento Boxes).
  bentoNamesAtLeft: { title: "Shop by Category", items: sixCards, layout: "bento", namePlacement: "overPhoto", labelAlign: "left", borderColor: "#E2E2E2" },
  // What a bad publish could send: an alignment off the list is centred.
  badLabelAlign: { items: fourCards, labelAlign: "right" as unknown as "left" },
  // A line under the heading: three to a row.
  subtitle: {
    title: "Beauty, Your Way",
    subtitle: "Discover handpicked products for every skin, style, and self-care ritual",
    items: sixCards,
    columns: 3,
    borderColor: "#E2E2E2",
  },

  // States of the new options the tests check.
  // The row restyled: CollectionsCarousel01's fields, on this tile.
  rowRestyled: {
    title: "Our Edits",
    items: [cards.dresses, cards.tops],
    layout: "row",
    circleSize: 100,
    titleColor: "#C2185B",
    titleTypography: { fontSize: 22, fontWeight: "700" },
    labelColor: "#FFF8E1",
    labelTypography: { fontSize: 14 },
    pillColor: "#1B5E20",
    spacing: { paddingTop: 4, paddingLeft: 24 },
  },
  // The row with a line under its heading, a bar asked for (the circles keep their pill), and a card with no photo.
  rowWithSubtitleAndBar: {
    title: "Shop by Collections",
    subtitle: "Fresh picks every week",
    items: [cards.dresses, pick("new-arrivals", "New Arrivals")],
    layout: "row",
    nameOnBar: true,
  },
  // Bento with six (two blocks, the tall card at the right, then the left), five (one block and two side
  // by side) and four (one block and one wide card).
  bentoSix: { items: sixCards, layout: "bento" },
  bentoFive: { items: sixCards.slice(0, 5), layout: "bento" },
  bentoFour: { items: sixCards.slice(0, 4), layout: "bento" },
  // The bar in its default colours on a bento block, and the bar's colour set by the PM.
  bentoOnBars: { items: [cards.tops, cards.dresses, cards.layers], layout: "bento", nameOnBar: true },
  ownBar: { items: departments, nameOnBar: true, nameBarColor: "#D81B60", labelColor: "#FFFFFF" },
  // A line under no heading, and a line the PM emptied.
  subtitleWithoutHeading: { subtitle: "Shop the edit", items: fourCards },
  subtitleCleared: { title: "SHOP ALL:", subtitle: "   ", items: fourCards },
  // The PM's own line look.
  ownSubtitleLook: { title: "SHOP ALL:", subtitle: "Shop the edit", subtitleColor: "#6D4C41", subtitleTypography: { fontSize: 15 }, items: fourCards },
  // What a bad publish could send to the options added 2026-10-18.
  badLayoutOptions: {
    title: "SHOP ALL:",
    items: fourCards,
    layout: "carousel" as "grid",
    nameOnBar: "yes" as unknown as boolean,
    subtitle: 42 as unknown as string,
    circleSize: "big" as unknown as number,
  },
  rowCircleSizeInWords: { items: fourCards, layout: "row", circleSize: "140" as unknown as number },
  rowCircleTooSmall: { items: fourCards, layout: "row", circleSize: 10 },
  rowCircleTooBig: { items: fourCards, layout: "row", circleSize: 900 },

  // More looks added 2026-10-18 (the old catalog's collection tiles), one each (the Store's pictures).
  // A list, a line per collection: its photo, its name and an arrow (the old Smart Collections List 01).
  list: {
    title: "SHOP BY COLLECTION",
    items: [cards.tops, cards.dresses, cards.cardigans, cards.neutrals],
    layout: "list",
    borderColor: "#E2E2E2",
    titleTypography: { fontSize: 18, fontWeight: "700", letterSpacing: 2 },
  },
  // The list in plain words (the old Nested Collection).
  listInPlainWords: {
    title: "Collections",
    items: [cards.cardigans, pick("new-arrivals", "New Arrivals", "https://cdn.example.com/collections/new-arrivals.jpg"), pick("best-sellers", "Best Seller", "https://cdn.example.com/collections/best-sellers.jpg")],
    layout: "list",
    borderColor: "#E2E2E2",
    labelTypography: { fontSize: 15, fontWeight: "400", letterSpacing: 0, textTransform: "none" },
  },
  // A row of rounded square cards, the names under them (the old Collections Carousel 03).
  rowOfSquares: {
    title: "Shop By Collections",
    items: [cards.dresses, cards.tops, cards.sets, cards.layers],
    layout: "row",
    rowPhotoShape: "square",
    rowNamePlacement: "under",
    cardRadius: 12,
  },
  // A row of landscape cards, each name over its foot on a light strip (the old Landscape Collection Slider).
  rowOfLandscapeCards: {
    title: "Shop By Collections",
    items: [cards.sets, cards.layers, cards.tops],
    layout: "row",
    rowPhotoShape: "landscape",
    rowNamePlacement: "overPhoto",
    cardRadius: 12,
  },
  // A row of portrait cards, the names over their foot (the old Portrait Banner Carousel).
  rowOfPortraitCards: {
    title: "New Season",
    items: [cards.dresses, cards.tops, cards.cardigans, cards.layers],
    layout: "row",
    rowPhotoShape: "portrait",
    rowNamePlacement: "overPhoto",
  },
  // Portrait cards on a dark section (the old Collections Carousel 06).
  rowOnDark: {
    title: "Showcase",
    items: [cards.cardigans, cards.tops, cards.dresses, cards.layers],
    layout: "row",
    rowPhotoShape: "portrait",
    rowNamePlacement: "under",
    cardRadius: 8,
    backgroundColor: "#121212",
    titleColor: "#FFFFFF",
    labelColor: "#E0E0E0",
  },
  // Portrait cards on a dark section with no names, the heading at the left (the old Collections Carousel 06
  // exactly; `rowOnDark` is it with names). Added 2026-10-19.
  rowOnDarkNoNames: {
    title: "Showcase",
    items: [cards.cardigans, cards.tops, cards.dresses, cards.layers],
    layout: "row",
    rowPhotoShape: "portrait",
    hideNames: true,
    cardRadius: 8,
    backgroundColor: "colors.onBackground",
    titleColor: "colors.background",
  },
  // Large landscape cards, the next one peeking in, under a heading on a pill (the old Collections Slideshow 01).
  rowOfLargeCards: {
    title: "SHOP BY CATEGORY",
    items: rooms,
    layout: "row",
    rowPhotoShape: "landscape",
    rowNamePlacement: "under",
    cardWidthFraction: 0.85,
    cardRadius: 20,
    titleOnPill: true,
    titlePillColor: "#8D7461",
    labelTypography: { fontSize: 18 },
  },
  // Round photos, three to a row, each name on a pill (the old Collections Grid 02).
  gridOfCirclesOnPills: {
    title: "SHOP BY DEPARTMENT",
    items: [beauty.bath, beauty.skin, beauty.herbal, beauty.face, beauty.aromatica, beauty.hair],
    columns: 3,
    photoShape: "circle",
    namePlacement: "onPill",
  },
  // Round photos, four to a row, the names under them (the old Collections Grid 05).
  gridOfCircles: {
    title: "SHOP COLLECTIONS",
    items: [beauty.skin, beauty.hair, beauty.face, beauty.lip, beauty.aromatica, beauty.bath, beauty.herbal, beauty.trending],
    columns: 4,
    photoShape: "circle",
    labelTypography: { fontSize: 13, letterSpacing: 0, textTransform: "none" },
  },
  // Arches on a cream card, outlined in yellow (the old Smart Collection Grid 02).
  gridOfArches: {
    title: "Collections",
    items: pets,
    photoShape: "arch",
    cardColor: "#FFFBEA",
    borderColor: "#F2D16B",
    cardRadius: 24,
    labelTypography: { fontSize: 15, letterSpacing: 0, textTransform: "none" },
  },
  // A card colour behind each name, on a grey section (the old Smart Collections Grid 01).
  gridOnGrey: {
    title: "SHOP BY COLLECTION",
    items: [cards.tops, cards.cardigans, cards.dresses, cards.activeBottoms],
    cardColor: "#F7F7F7",
    borderColor: "#DDDDDD",
    backgroundColor: "#F2F2F2",
  },
  // Rounded cards, three to a row, each name over its foot on a light strip (the old Rectangular Collection/Product Grid).
  gridNamesOverPhotos: {
    title: "Beauty, Your Way",
    subtitle: "Discover handpicked products for every skin, style, and self-care ritual",
    items: [beauty.skin, beauty.hair, beauty.face, beauty.lip, beauty.aromatica, beauty.bath],
    columns: 3,
    namePlacement: "overPhoto",
    cardRadius: 14,
    borderColor: "#E2E2E2",
  },
  // A dark section, the cards without a visible outline (the old Smart Collections Grid 03).
  gridOnDark: {
    title: "Bestsellers",
    items: [pick("t-shirts", "T-Shirts", "https://cdn.example.com/collections/t-shirts.jpg"), cards.dresses, cards.shoes, pick("active-tops", "Active Tops", "https://cdn.example.com/collections/active-tops.jpg")],
    backgroundColor: "#121212",
    borderColor: "#121212",
    titleColor: "#FFFFFF",
    labelColor: "#BDBDBD",
    labelTypography: { fontSize: 14, letterSpacing: 0, textTransform: "none" },
  },

  // States of these options the tests check.
  // The list without its arrow, with the PM's arrow and photo width, a card colour and corners, and a card with no photo.
  listWithoutArrow: { items: [cards.tops, cards.dresses], layout: "list", showArrow: false },
  // A list where no collection has a photo (a store whose collections have none).
  listWithoutPhotos: {
    items: [pick("new-arrivals", "New Arrivals"), pick("kids", "Kids")],
    layout: "list",
  },
  listRestyled: {
    items: [cards.tops, pick("new-arrivals", "New Arrivals")],
    layout: "list",
    arrowIcon: "chevron-forward",
    besidePhotoWidth: 80,
    cardColor: "#FAFAFA",
    cardRadius: 8,
    labelColor: "#6D4C41",
  },
  // What a bad publish could send to the list: an icon the set doesn't have, words for the photo's width, a corner too round.
  listBadValues: {
    items: [cards.tops],
    layout: "list",
    arrowIcon: "not-an-icon",
    besidePhotoWidth: "wide" as unknown as number,
    cardRadius: 99,
    showArrow: "no" as unknown as boolean,
  },
  listPhotoTooWide: { items: [cards.tops], layout: "list", besidePhotoWidth: 400 },
  // Four to a row, as a number or as words.
  fourPerRow: { items: fourCards, columns: 4 },
  fourPerRowInWords: { items: fourCards, columns: "4" as unknown as number },
  // The row's circles with the names under them, and over their foot (the old Collections Carousel 01).
  rowCirclesNamesUnder: { items: [cards.dresses, pick("new-arrivals", "New Arrivals")], layout: "row", rowNamePlacement: "under" },
  rowCirclesNamesOver: { items: [cards.dresses], layout: "row", rowNamePlacement: "overPhoto", circleSize: 100 },
  // Square cards in the row with their names on pills (the row's own default place), a card colour, and a card with no photo.
  rowSquaresOnPills: { items: [cards.dresses, pick("new-arrivals", "New Arrivals")], layout: "row", rowPhotoShape: "square" },
  rowSquaresOnCards: { items: [cards.dresses], layout: "row", rowPhotoShape: "square", rowNamePlacement: "under", cardColor: "#F5F5F5", cardRadius: 10 },
  // A card's width in the row: words, too narrow and too wide.
  rowCardWidthInWords: { items: [cards.dresses], layout: "row", rowPhotoShape: "portrait", cardWidthFraction: "0.6" as unknown as number },
  rowCardWidthTooSmall: { items: [cards.dresses], layout: "row", rowPhotoShape: "portrait", cardWidthFraction: 0.1 },
  rowCardWidthTooBig: { items: [cards.dresses], layout: "row", rowPhotoShape: "portrait", cardWidthFraction: 2 },
  // The grid's circles with the names over their foot or on a bar (each clipped to the circle).
  gridCirclesOnBars: { items: fourCards, photoShape: "circle", namePlacement: "onBar" },
  // Names on pills in the staggered grid and the bento, over the photo's foot in the bento.
  staggeredOnPills: { items: [cards.tops, cards.cardigans, cards.dresses, cards.layers], layout: "staggered", namePlacement: "onPill" },
  bentoNamesOverPhotos: { items: [cards.tops, cards.dresses, cards.layers], layout: "bento", namePlacement: "overPhoto", cardRadius: 12 },
  // The older bar switch: with a name placed under the photo it is the bar; another place wins over it; the list and the row ignore it.
  oldBarSwitchUnder: { items: departments, nameOnBar: true, namePlacement: "under" },
  oldBarSwitchWithPill: { items: departments, nameOnBar: true, namePlacement: "onPill" },
  oldBarSwitchInList: { items: departments, nameOnBar: true, layout: "list" },
  oldBarSwitchInRow: { items: departments, nameOnBar: true, layout: "row", rowPhotoShape: "square", rowNamePlacement: "under" },
  // The heading on a pill: centred in the grid, with a line under it, in the PM's colours.
  headingOnPill: { title: "SHOP ALL:", subtitle: "Shop the edit", titleOnPill: true, items: fourCards },
  headingOnOwnPill: { title: "SALE", titleOnPill: true, titlePillColor: "#C62828", titleColor: "#FFF8E1", items: fourCards },
  // A photo shape that's the grid's in the staggered grid: the staggered grid keeps its own.
  arch: { items: fourCards, photoShape: "arch" },
  archInStaggered: { items: [cards.tops, cards.cardigans], layout: "staggered", photoShape: "arch" },
  archWithSideSpacing: { items: fourCards, photoShape: "arch", spacing: { paddingLeft: 20, paddingRight: 20 } },
  // Colours the PM emptied: none.
  coloursEmptied: { title: "SHOP ALL:", items: fourCards, backgroundColor: " ", cardColor: "" },
  // What a bad publish could send to these options: shapes and places off their lists, and words for a corner.
  badShapesAndPlaces: {
    title: "SHOP ALL:",
    items: fourCards,
    photoShape: "hexagon" as "square",
    namePlacement: "beside" as "under",
    cardRadius: "round" as unknown as number,
    titleOnPill: "yes" as unknown as boolean,
  },
  // No names in the other layouts (each card still has its screen-reader name), and a bad switch that keeps them.
  gridNoNames: { items: fourCards, hideNames: true, namePlacement: "onBar", labelColor: "#FF0000" },
  rowCirclesNoNames: { items: [cards.dresses, cards.tops], layout: "row", hideNames: true },
  rowSquaresNoNames: { items: [cards.dresses], layout: "row", rowPhotoShape: "square", rowNamePlacement: "under", hideNames: true },
  staggeredNoNames: { items: [cards.tops, cards.cardigans, cards.dresses], layout: "staggered", namePlacement: "onPill", hideNames: true },
  bentoNoNames: { items: [cards.tops, cards.dresses, cards.layers], layout: "bento", hideNames: true },
  listNoNames: { items: [cards.tops, cards.dresses], layout: "list", hideNames: true },
  badHideNames: { items: fourCards, hideNames: "yes" as unknown as boolean },
  badRowShapeAndPlace: { items: fourCards, layout: "row", rowPhotoShape: "star" as "circle", rowNamePlacement: "onBar" as "onPill" },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    title: "SHOP ALL:",
    subtitle: "Shop the edit",
    items: fourCards,
    titleColor: "#12",
    subtitleColor: "grey-ish",
    labelColor: "  ",
    borderColor: 7 as unknown as string,
    cardColor: "colors.",
    backgroundColor: "#GGGGGG",
  },
  // The same on a heading pill and name bars: the theme's primary behind, its onPrimary on it.
  badColoursOnPillAndBar: {
    title: "SHOP ALL:",
    titleOnPill: true,
    items: departments,
    nameOnBar: true,
    titleColor: "ink",
    titlePillColor: "brand",
    nameBarColor: "#1234567",
    labelColor: "white-ish",
  },
  // The same on name pills: the theme's onBackground at 29%, its background on it.
  badColoursOnNamePills: { items: fourCards, namePlacement: "onPill", pillColor: "smoke", labelColor: "#12" },
} satisfies Record<string, CollectionsGrid01Props>;
