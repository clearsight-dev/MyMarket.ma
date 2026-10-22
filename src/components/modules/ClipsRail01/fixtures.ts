import type { TSpacing } from "@tiledev/types";
import type { ClipsRail01Props, ClipsRailItem, ClipsRailProduct } from "./index";

/** Each clip's first product as the screen passes it: its price formatted. */
export const products = {
  dress: {
    id: "gid://shopify/Product/101",
    handle: "velvet-holiday-dress",
    title: "Velvet Holiday Dress",
    price: "$68.00",
    imageUrl: "https://cdn.example.com/products/velvet-holiday-dress.jpg",
  },
  // No photo: the name, price and button take its room.
  cardigan: {
    id: "gid://shopify/Product/102",
    handle: "cable-knit-cardigan",
    title: "Cable Knit Cardigan",
    price: "$54.00",
    imageUrl: null,
  },
  // A product that is a page on the web: Open, with an outward arrow. No price.
  giftGuide: {
    id: "gid://shopify/Product/103",
    handle: "holiday-gift-guide",
    title: "Holiday Gift Guide",
    price: null,
    imageUrl: "https://cdn.example.com/products/gift-guide.jpg",
    linkUrl: "https://shop.example.com/pages/gift-guide",
  },
  // Can't be bought: the button is off.
  hoops: {
    id: "gid://shopify/Product/104",
    handle: "gold-hoop-earrings",
    title: "Gold Hoop Earrings",
    price: "$28.00",
    imageUrl: "https://cdn.example.com/products/gold-hoops.jpg",
    soldOut: true,
  },
} satisfies Record<string, ClipsRailProduct>;

/** Clips as the screen passes them: each with its first product. */
export const clips = {
  dress: {
    id: "clip-201",
    title: "Velvet for the holidays",
    posterUrl: "https://cdn.example.com/clips/velvet-dress-poster.jpg",
    product: products.dress,
  },
  cardigan: {
    id: "clip-202",
    title: "Cardigan try-on",
    posterUrl: "https://cdn.example.com/clips/cardigan-poster.jpg",
    product: products.cardigan,
  },
  giftGuide: {
    id: "clip-203",
    title: "Gifts under $50",
    posterUrl: "https://cdn.example.com/clips/gift-guide-poster.jpg",
    product: products.giftGuide,
  },
  hoops: {
    id: "clip-204",
    title: "Gold hoops, three ways",
    posterUrl: "https://cdn.example.com/clips/hoops-poster.jpg",
    product: products.hoops,
  },
  // No title, no poster and no product: the poster alone, named by its place.
  storeTour: { id: "clip-205", title: "", posterUrl: null, product: null },
  // No title: named by its product.
  untitledDress: {
    id: "clip-206",
    title: null,
    posterUrl: "https://cdn.example.com/clips/dress-close-up.jpg",
    product: products.dress,
  },
  boots: {
    id: "clip-207",
    title: "Boots for the rain",
    posterUrl: "https://cdn.example.com/clips/boots-poster.jpg",
    product: products.cardigan,
  },
} satisfies Record<string, ClipsRailItem>;

const rail = [clips.dress, clips.cardigan, clips.giftGuide];
const fiveClips = [clips.dress, clips.cardigan, clips.giftGuide, clips.hoops, clips.boots];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  rail: { clips: rail },
  soldOut: { clips: [clips.hoops] },
  // The dress is on its way to the cart.
  adding: { clips: [clips.dress, clips.cardigan], addingProductIds: [products.dress.id] },
  withoutTitleOrProduct: { clips: [clips.storeTour, clips.untitledDress] },
  fewerClips: { clips: fiveClips, maxClips: 3 },
  clipCountBelowRange: { clips: fiveClips, maxClips: -2 },
  productCardHidden: { clips: rail, showProductCard: false },
  headingHidden: { clips: rail, showTitle: false },

  // The clips are being read: the heading and placeholder cards.
  loading: { loading: true },
  loadingWithoutHeading: { loading: true, showTitle: false },
  // A read again with clips already on screen: they stay.
  reloading: { clips: rail, loading: true },

  // Nothing to show, and hidden.
  nothingToShow: { clips: [] },
  empty: {},
  hidden: { hide: true, clips: rail },
  hiddenWhileLoading: { hide: true, loading: true },

  // The PM's words.
  relabelled: {
    clips: [clips.dress, clips.giftGuide, clips.hoops],
    title: "Watch and Shop",
    addToCartLabel: "Add to Bag",
    openLinkLabel: "Visit",
    soldOutLabel: "All gone",
  },
  screenReaderRelabelled: {
    clips: [clips.dress, clips.storeTour],
    posterAccessibilityLabel: "Watch {title}",
    untitledClipLabel: "Video {number}",
    buttonAccessibilityLabel: "{title}: {button}",
  },
  loadingRelabelled: { loading: true, loadingLabel: "Finding videos" },
  addingRelabelled: { clips: [clips.dress], addingProductIds: [products.dress.id], addingLabel: "Putting it in your bag" },

  // The PM's look: card size and shape, and the product card's colours.
  shaped: { clips: rail, cardWidthFraction: 0.5, posterAspectRatio: "9:16", cardRadius: 4 },
  coloured: {
    clips: rail,
    titleColor: "#5D4037",
    productCardColor: "#00000080",
    productCardTextColor: "#FAFAFA",
    productCardBorderColor: "#00000000",
    productCardRadius: 15,
    buttonColor: "#FFFFFF",
    buttonTextColor: "#000000",
    buttonRadius: 12,
    productTitleLines: 1,
  },
  // The PM's colours as the theme's.
  themeColours: {
    clips: rail,
    titleColor: "colors.primary",
    productCardColor: "colors.background",
    productCardTextColor: "colors.onBackground",
    productCardBorderColor: "colors.primary",
    buttonColor: "colors.accent",
    buttonTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    clips: rail,
    titleColor: "#12",
    productCardColor: "grey-ish",
    productCardTextColor: "  ",
    productCardBorderColor: "",
    buttonColor: 7 as unknown as string,
    buttonTextColor: "colors.",
  },

  // The PM's spacing: the heading's, the row's (its ends scroll with the cards) and the gap between cards.
  spaced: {
    clips: rail,
    headingSpacing: { paddingTop: 20, paddingRight: 12, paddingBottom: 12, paddingLeft: 12 },
    cardRowSpacing: { paddingLeft: 8, paddingRight: 8, marginBottom: 10 },
    gap: 16,
  },
  // What a bad publish could send: words and negatives in the spacing.
  badSpacing: {
    clips: rail,
    headingSpacing: { paddingTop: "lots", paddingLeft: -2, marginTop: "6" } as unknown as TSpacing,
    cardRowSpacing: { paddingLeft: "wide", paddingRight: -8, marginBottom: "10" } as unknown as TSpacing,
  },

  // What a bad publish could send: words and out-of-range numbers in the numeric and choice fields.
  badLiveLayerValues: {
    clips: fiveClips,
    maxClips: "all" as unknown as number,
    cardWidthFraction: 5,
    posterAspectRatio: "wide" as unknown as "3:5",
    cardRadius: "round" as unknown as number,
    gap: 90,
    productCardRadius: -3,
    productTitleLines: 9,
    buttonRadius: "pill" as unknown as number,
  },
  gapTooSmall: { clips: rail, gap: 1 },

  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    clips: [clips.dress, clips.giftGuide, clips.hoops, clips.storeTour],
    title: "",
    addToCartLabel: " ",
    openLinkLabel: "",
    soldOutLabel: "",
    posterAccessibilityLabel: "",
    untitledClipLabel: " ",
    buttonAccessibilityLabel: "",
  },
  loadingWordsCleared: { loading: true, loadingLabel: "" },
  addingWordsCleared: { clips: [clips.dress], addingProductIds: [products.dress.id], addingLabel: " " },
  // What a bad publish could send in the word fields: none of it is words.
  badWords: {
    clips: [clips.dress, clips.giftGuide],
    title: 7 as unknown as string,
    addToCartLabel: {} as unknown as string,
    openLinkLabel: false as unknown as string,
    posterAccessibilityLabel: 42 as unknown as string,
    buttonAccessibilityLabel: null as unknown as string,
  },

  // What a bad feed could send: clips that aren't clips or have no id, and a clip and a product whose
  // words, posters, prices and links aren't the right shape.
  badFeedValues: {
    clips: [
      null,
      { ...clips.cardigan, id: undefined },
      "clip-999",
      {
        id: "clip-301",
        title: 42,
        posterUrl: {},
        product: { id: "gid://shopify/Product/301", handle: "scarf", title: "Wool Scarf", price: 18, imageUrl: 7, linkUrl: 9 },
      },
      { id: "clip-302", title: "Not a product", posterUrl: null, product: "gid://shopify/Product/302" },
      { id: "clip-303", title: "A product with no name", posterUrl: null, product: { ...products.cardigan, title: "" } },
      clips.dress,
    ] as unknown as ClipsRailItem[],
    addingProductIds: "gid://shopify/Product/101" as unknown as string[],
  },
} satisfies Record<string, ClipsRail01Props>;
