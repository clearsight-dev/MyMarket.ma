import type { TSpacing } from "@tiledev/types";
import type { ReplayNowCard01Props, ReplayNowProduct } from "./index";

const cardigan: ReplayNowProduct = {
  id: "gid://shopify/Product/8059433648443",
  title: "Brushed Knit Cardigan",
  price: "$58.00",
  imageUrl: "https://cdn.shopify.com/s/files/cardigan.jpg",
};

/** A link the host added (a web address, not a product of the store), on screen at this point. */
const hoops: ReplayNowProduct = { id: "88", title: "Gold Hoops", price: "$45.00", imageUrl: "https://cdn.example.com/hoops.jpg", isLink: true };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  showing: { product: cardigan },
  // A link on screen: Open on the strip, no star; share shares its address.
  link: { product: hoops },
  // A link the app can't open (not https): words, not a button, with no strip and no share.
  linkThatCantOpen: { product: { ...hoops, canOpen: false } },
  linkRelabelled: { product: hoops, openLabel: "Shop it" },
  favourite: { product: cardigan, favorite: true },
  noPhoto: { product: { ...cardigan, imageUrl: null } },
  // Nothing tagged at this point in the show (and nothing tagged at all): no card.
  nothingShown: { product: null },
  hidden: { visible: false, product: cardigan },
  extrasHidden: { product: cardigan, showBuyLabel: false, showFavorite: false, showShare: false },
  relabelled: {
    product: cardigan,
    buyLabel: "Shop",
    openAccessibilityLabel: "{title} at {price}: {buyLabel}",
    addFavoriteLabel: "Save",
    removeFavoriteLabel: "Unsave",
    shareLabel: "Send {title}",
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    product: cardigan,
    buyLabel: "",
    openLabel: "",
    openAccessibilityLabel: "",
    addFavoriteLabel: "",
    removeFavoriteLabel: "",
    shareLabel: "",
    favoriteSavedIcon: "",
    favoriteNotSavedIcon: "",
  },
  restyled: {
    product: cardigan,
    favorite: true,
    cardColor: "#00000099",
    textColor: "#FFF8E1",
    buyStripColor: "colors.primary",
    buyLabelColor: "colors.onPrimary",
    favoriteColor: "#F599B3",
    cardRadius: 4,
    spacing: { marginLeft: 20, marginBottom: 8 } as TSpacing,
  },
  // What a bad publish could send: words where numbers go, icons the app can't draw, a broken spacing.
  badLiveLayerValues: {
    product: cardigan,
    cardRadius: "round" as unknown as number,
    favoriteNotSavedIcon: "not-an-icon",
    cardColor: 5 as unknown as string,
    spacing: { paddingTop: "abc", marginLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  radiusOutOfRange: { product: cardigan, cardRadius: 99 },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    product: cardigan,
    favorite: true,
    cardColor: "#12",
    textColor: "white-ish",
    buyStripColor: "  ",
    buyLabelColor: 7 as unknown as string,
    favoriteColor: "colors.",
  },
} satisfies Record<string, ReplayNowCard01Props>;
