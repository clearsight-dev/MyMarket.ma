import type { TNumber, TSpacing, TText } from "@tiledev/types";
import type { PdpOverlayControls01Props } from "./index";

/** Under an iPhone 15's status bar, as the product page places it. */
const underStatusBar = { top: 47 };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  notFavorite: { ...underStatusBar, isFavorite: false, cartCount: 2 },
  favorite: { ...underStatusBar, isFavorite: true, cartCount: 2 },
  emptyCart: { ...underStatusBar, cartCount: 0 },
  oneInCart: { ...underStatusBar, cartCount: 1 },
  ninetyNineInCart: { ...underStatusBar, cartCount: 99 },
  overNinetyNineInCart: { ...underStatusBar, cartCount: 140 },
  favoriteHidden: { ...underStatusBar, showFavorite: false, cartCount: 2 },
  cartHidden: { ...underStatusBar, showCart: false, cartCount: 2 },
  // The PM's own icons and screen-reader labels.
  ownIconsAndLabels: {
    ...underStatusBar,
    cartCount: 1,
    backIcon: "arrow-back",
    cartIcon: "bag-handle-outline",
    backLabel: "Back to the shop",
    cartLabel: "Shopping bag, {count} pieces",
    cartLabelOne: "Shopping bag, 1 piece",
    emptyCartLabel: "Shopping bag",
    addFavoriteLabel: "Save to wishlist",
    removeFavoriteLabel: "Remove from wishlist",
  },
  // The PM's own favourite icons (the app's Wishlist Icon settings, or this tile's own).
  ownFavoriteIcons: { ...underStatusBar, cartCount: 2, favoriteSavedIcon: "bookmark", favoriteNotSavedIcon: "bookmark-outline" },
  // Favourite icons Ionicons doesn't have, and ones cleared: the stars stand in.
  badFavoriteIcons: { ...underStatusBar, cartCount: 2, favoriteSavedIcon: "love-heart", favoriteNotSavedIcon: "love-heart-outline" },
  favoriteIconsCleared: { ...underStatusBar, cartCount: 2, favoriteSavedIcon: "", favoriteNotSavedIcon: "" },
  // What a bad publish could send: a word for the button size, and icon names Ionicons doesn't have.
  badLiveLayerValues: {
    ...underStatusBar,
    cartCount: 2,
    buttonSize: "huge" as unknown as TNumber,
    backIcon: "left-arrow" as TText,
    cartIcon: "",
  },
  // ...and a button size past the slider's end.
  badButtonTooBig: { ...underStatusBar, cartCount: 2, buttonSize: 200 },
  // The PM's colours: the theme's six, and colours written out.
  ownColours: {
    ...underStatusBar,
    isFavorite: true,
    cartCount: 2,
    scrimColor: "colors.background",
    iconColor: "colors.onBackground",
    favoriteColor: "#C2185B",
    badgeColor: "#6C5444",
    badgeTextColor: "colors.onAccent",
  },
  // The icons the PM's colour, the badge's count left to its own: the count keeps the colour that reads on the badge.
  ownIconColour: { ...underStatusBar, cartCount: 2, iconColor: "colors.onBackground" },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number.
  badColours: {
    ...underStatusBar,
    isFavorite: true,
    cartCount: 2,
    scrimColor: "#12",
    iconColor: "grey-ish",
    favoriteColor: "  ",
    badgeColor: 7 as unknown as string,
    badgeTextColor: "colors.",
  },
  // The PM's spacing: the buttons 20 below the photo's top and 16 in from the sides.
  ownSpacing: { ...underStatusBar, cartCount: 2, spacing: { paddingTop: 20, paddingRight: 16, paddingLeft: 16 } },
  // Flush with the photo's top, as before 2026-10-22: 0 above, the sides left to the tile.
  flushSpacing: { ...underStatusBar, cartCount: 2, spacing: { paddingTop: 0 } },
  // What a bad publish could send to the spacing: words, a number below 0.
  badSpacing: { ...underStatusBar, cartCount: 2, spacing: { paddingTop: "lots" as unknown as number, paddingLeft: -4 } as TSpacing },
} satisfies Record<string, PdpOverlayControls01Props>;
