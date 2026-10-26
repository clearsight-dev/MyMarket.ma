import type { SettingsHeader01Props } from "./index";

/** Somewhere to go back to, as every pushed page's screen gives (a tab gives none, and has no back). */
const goesBack = () => undefined;

/** Props for each state the tile can be in: what its tests render. Each goes back, as a pushed page does. */
const states = {
  myAccount: { title: "My Account", cartCount: 2 },
  emptyCart: { title: "My Account", cartCount: 0 },
  fullCart: { title: "My Account", cartCount: 150 },
  cartHidden: { title: "Order History", showCart: false, cartCount: 2 },
  withDivider: { title: "Store Credit", cartCount: 2, showDivider: true },
  pmScreenReaderLabels: { title: "My Account", cartCount: 3, backLabel: "Back to the shop", cartLabel: "Shopping bag" },
  noTitle: { title: "", cartCount: 2 },
  // The PM's own cart icon (the app's Cart Icon setting, or this header's own).
  ownCartIcon: { title: "My Account", cartCount: 2, cartIcon: "bag-handle-outline" },
  // A cart icon Ionicons doesn't have, and one cleared: the cart icon stands in.
  badCartIcon: { title: "My Account", cartIcon: "shopping-trolley" },
  cartIconCleared: { title: "My Account", cartIcon: "" },
  // The PM cleared both screen-reader labels: the defaults stand in.
  labelsCleared: { title: "My Account", cartCount: 2, backLabel: "", cartLabel: "" },
  labelsClearedEmptyCart: { title: "My Account", cartCount: 0, backLabel: "", cartLabel: "" },
  // What a bad publish could send for the count: a word, a number below zero, a fraction.
  badCartCount: { title: "My Account", cartCount: "three" as unknown as number },
  badCartCountBelowZero: { title: "My Account", cartCount: -4 },
  badCartCountFraction: { title: "My Account", cartCount: 2.6 },
  // The cart's header: the title from the left beside back, as production's "Your Cart (3)", and no cart button.
  titleOnLeft: { title: "Your Cart (3)", titleAlign: "left", showCart: false },
  titleOnLeftWithCart: { title: "Order #1042", titleAlign: "left", cartCount: 2 },
  titleCentred: { title: "My Account", titleAlign: "center", cartCount: 2 },
  // What a bad publish could send for the alignment: a choice that doesn't exist.
  badTitleAlign: { title: "My Account", titleAlign: "right" as "left", cartCount: 2 },
  // Checkout's header, as production's: a cross that closes, the title from the left, and the padlock
  // badge where the cart would be.
  checkout: {
    title: "Checkout",
    titleAlign: "left",
    backIcon: "close",
    backLabel: "Close checkout",
    showCart: false,
    showSecureBadge: true,
  },
  checkoutCentred: { title: "Checkout", backIcon: "close", showCart: false, showSecureBadge: true },
  // The badge is asked for while the cart shows: the cart keeps its place, and the badge stays out.
  secureBadgeWithCart: { title: "Checkout", showSecureBadge: true, cartCount: 2 },
  // The PM's own words, icon and colour for the badge.
  pmSecureBadge: {
    title: "Checkout",
    showCart: false,
    showSecureBadge: true,
    secureBadgeLabel: "Safe & encrypted",
    secureBadgeIcon: "shield-checkmark-outline",
    secureBadgeColor: "#2E7D32",
  },
  // The cross with no label of its own: it is called Close, not Go back.
  closeWithoutLabel: { title: "Checkout", backIcon: "close", showCart: false },
  // The PM cleared the badge's words and its icon, and the cross's label: the defaults stand in.
  secureBadgeCleared: {
    title: "Checkout",
    backIcon: "close",
    backLabel: "",
    showCart: false,
    showSecureBadge: true,
    secureBadgeLabel: "",
    secureBadgeIcon: "",
  },
  // What a bad publish could send: a back icon that isn't a choice, a word for the switch, a number for
  // the badge's words and an icon Ionicons doesn't have.
  badSecureBadge: {
    title: "Checkout",
    backIcon: "arrow-left" as "close",
    showCart: false,
    showSecureBadge: "yes" as unknown as boolean,
    secureBadgeLabel: 7 as unknown as string,
    secureBadgeIcon: "padlock",
  },
  badSecureBadgeTurnedOn: {
    title: "Checkout",
    showCart: false,
    showSecureBadge: true,
    secureBadgeLabel: 7 as unknown as string,
    secureBadgeIcon: "padlock",
  },

  // The favourites button beside the cart, with the saved count.
  withFavorites: { title: "Tops", cartCount: 2, showFavorites: true, favoritesCount: 5 },
  favoritesNothingSaved: { title: "Tops", showFavorites: true, favoritesCount: 0 },
  favoritesWithoutCart: { title: "Tops", showCart: false, showFavorites: true, favoritesCount: 120 },
  favoritesRestyled: { title: "Tops", showFavorites: true, favoritesCount: 1, favoritesIcon: "bookmark-outline", favoritesLabel: "Saved items" },
  favoritesBadValues: { title: "Tops", showFavorites: true, favoritesCount: "lots" as unknown as number, favoritesIcon: "not-an-icon", favoritesLabel: "" },

  // The PM's colours as the theme's: the six names, on every part.
  themeColours: {
    title: "Tops",
    cartCount: 2,
    showDivider: true,
    showSearch: true,
    showFavorites: true,
    favoritesCount: 5,
    backgroundColor: "colors.primary",
    titleColor: "colors.onPrimary",
    iconColor: "colors.onPrimary",
    buttonBorderColor: "colors.onPrimary",
    borderColor: "colors.accent",
    badgeColor: "colors.accent",
    badgeTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    title: "Tops",
    cartCount: 2,
    showDivider: true,
    showSearch: true,
    showFavorites: true,
    favoritesCount: 5,
    backgroundColor: "#12",
    titleColor: "grey-ish",
    iconColor: "  ",
    buttonBorderColor: 7 as unknown as string,
    borderColor: "colors.",
    badgeColor: "#GGGGGG",
    badgeTextColor: "",
  },
  badSecureBadgeColour: { title: "Checkout", showCart: false, showSecureBadge: true, secureBadgeColor: "green-ish" },

  // A listing's header: back, the title, and only a search button on the right.
  searchOnly: { title: "Tops", showCart: false, showSearch: true },
  // Every button on the right, in its order: search, favourites, the cart.
  searchFavoritesCart: { title: "Tops", cartCount: 2, showSearch: true, showFavorites: true, favoritesCount: 5 },
  searchTitleOnLeft: { title: "Tops", titleAlign: "left", cartCount: 2, showSearch: true },
  searchRestyled: { title: "Tops", showCart: false, showSearch: true, searchIcon: "search", searchLabel: "Find products" },
  // What a bad publish could send: a word for the switch; and, turned on, an icon Ionicons doesn't have and a cleared label.
  searchSwitchAsWord: { title: "Tops", showSearch: "yes" as unknown as boolean },
  searchBadValues: { title: "Tops", showCart: false, showSearch: true, searchIcon: "magnifier", searchLabel: "" },
} satisfies Record<string, SettingsHeader01Props>;

export const fixtures = Object.fromEntries(Object.entries(states).map(([name, props]) => [name, { onBack: goesBack, ...props }])) as {
  [Name in keyof typeof states]: (typeof states)[Name] & { onBack?: () => void };
};
