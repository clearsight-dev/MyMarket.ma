import type { StoreHeader01Props } from "./index";

const storeName = "Example Store";
const logo = "https://cdn.shopify.com/s/files/1/store-wordmark.png";
// Measured shapes are kept by address for the app's run, so each test that measures has an address of its own.
const logoOf = (name: string) => `https://cdn.shopify.com/s/files/1/store-${name}.png`;

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // The logo, its shape given by the screen (the bundled wordmark's way).
  logo: { title: storeName, logo, logoAspectRatio: 4 },
  // The logo with no shape given: the tile measures the image.
  logoShapeNotGiven: { title: storeName, logo },
  // The Theme panel's logo, sized by its width.
  logoSizedByWidth: { title: storeName, logo, logoWidth: 120, logoAspectRatio: 4 },
  // A logo whose width would make it taller than the header allows.
  logoTooTall: { title: storeName, logo, logoWidth: 300, logoAspectRatio: 2 },
  logoTooTallWithHigherCap: { title: storeName, logo, logoWidth: 300, logoAspectRatio: 2, logoMaxHeight: 48 },
  // The PM's (or the screen's) logo height, for a logo not sized by its width; the cap holds only a logo
  // sized by its width.
  logoTaller: { title: storeName, logo, logoAspectRatio: 4, logoHeight: 38 },
  logoTallerAndSizedByWidth: { title: storeName, logo, logoAspectRatio: 4, logoHeight: 38, logoWidth: 120 },
  // No logo: the store's name in its place.
  storeName: { title: storeName },
  storeNameAndCount: { title: storeName, cartCount: 2 },
  // The PM's "Badge Color" recolours the badges only; "Store Name Color" the name.
  badgeRecoloured: { title: storeName, cartCount: 2, badgeColor: "#C2185B" },
  storeNameRecoloured: { title: storeName, cartCount: 2, titleColor: "#1B5E20", badgeColor: "#C2185B" },
  // The PM's colours as the theme's: the six names.
  themeColours: {
    title: storeName,
    unreadCount: 3,
    cartCount: 2,
    backgroundColor: "colors.primary",
    borderColor: "colors.accent",
    iconColor: "colors.onPrimary",
    buttonBorderColor: "colors.onPrimary",
    titleColor: "colors.onPrimary",
    badgeColor: "colors.accent",
    badgeTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    title: storeName,
    unreadCount: 3,
    cartCount: 2,
    backgroundColor: "#12",
    borderColor: "grey-ish",
    iconColor: "  ",
    buttonBorderColor: 7 as unknown as string,
    titleColor: "colors.",
    badgeColor: "#GGGGGG",
    badgeTextColor: "",
  },
  badDotColour: { title: storeName, unreadCount: 3, notificationBadge: "dot", dotColor: "rose-ish" },
  // The logo with the store's name cleared: screen readers hear the logo's label instead.
  logoWithoutStoreName: { title: "", logo, logoAspectRatio: 4 },
  logoWithoutStoreNameRelabelled: { title: "", logo, logoAspectRatio: 4, logoLabel: "Example Store wordmark" },
  logoWithoutStoreNameLabelCleared: { title: "", logo, logoAspectRatio: 4, logoLabel: "" },
  // Neither a logo nor a name: nothing in the middle to hear.
  nothingInTheMiddle: { title: "" },

  nothingWaiting: { title: storeName, unreadCount: 0, cartCount: 0 },
  counts: { title: storeName, unreadCount: 3, cartCount: 2 },
  bigCounts: { title: storeName, unreadCount: 100, cartCount: 120 },
  cartOnly: { title: storeName, showAccount: false, showNotifications: false, showSearch: false, cartCount: 1 },
  noRingsNoDivider: { title: storeName, showButtonRings: false, showDivider: false },
  // The PM's own cart icon (the app's Cart Icon setting, or this header's own).
  ownCartIcon: { title: storeName, cartCount: 2, cartIcon: "bag-handle-outline" },
  renamedButtons: {
    title: storeName,
    accountLabel: "My account",
    notificationsLabel: "Messages",
    searchLabel: "Find a gift",
    cartLabel: "Shopping bag",
    cartCount: 2,
  },

  // What a bad publish could send: words and out-of-range numbers in the numeric fields.
  // Every screen-reader label cleared by a PM: each button keeps its default name.
  labelsCleared: { title: storeName, unreadCount: 3, cartCount: 2, accountLabel: "", notificationsLabel: "", searchLabel: "", cartLabel: "" },
  badLiveLayerValues: {
    title: storeName,
    logo,
    logoWidth: 400,
    logoAspectRatio: 4,
    logoMaxHeight: 500,
    unreadCount: -2,
    cartCount: "two" as unknown as number,
  },
  badLogoCap: { title: storeName, logo, logoWidth: 400, logoAspectRatio: 4, logoMaxHeight: "tall" as unknown as number },
  // A logo height out of bounds (both ways), in words, and cleared.
  badLogoHeightTooTall: { title: storeName, logo, logoAspectRatio: 4, logoHeight: 500 },
  badLogoHeightTooShort: { title: storeName, logo, logoAspectRatio: 4, logoHeight: -10 },
  badLogoHeightInWords: { title: storeName, logo, logoAspectRatio: 4, logoHeight: "tall" as unknown as number },
  logoHeightCleared: { title: storeName, logo, logoAspectRatio: 4, logoHeight: "" as unknown as number },
  // A logo size in words (the Theme panel's), one below zero, and 0 (as if none were given).
  badLogoWidthInWords: { title: storeName, logo, logoWidth: "wide" as unknown as number, logoAspectRatio: 4 },
  badLogoWidthBelowZero: { title: storeName, logo, logoWidth: -120, logoAspectRatio: 4 },
  logoWidthOfZero: { title: storeName, logo, logoWidth: 0, logoAspectRatio: 4 },
  // A logo shape of 0, below zero, in words, and far too wide.
  badLogoShapeOfZero: { title: storeName, logo, logoWidth: 120, logoAspectRatio: 0 },
  badLogoShapeBelowZero: { title: storeName, logo, logoAspectRatio: -2 },
  badLogoShapeInWords: { title: storeName, logo: logoOf("shape-in-words"), logoAspectRatio: "wide" as unknown as number },
  // A logo whose shape is not known yet, sized by its width (the Theme panel's), by its height, and one
  // measured in an earlier mount (the same address), each at an address no other test measures.
  logoUnmeasuredSizedByWidth: { title: storeName, logo: logoOf("by-width"), logoWidth: 160 },
  logoUnmeasuredSizedByHeight: { title: storeName, logo: logoOf("by-height") },
  logoMeasuredBefore: { title: storeName, logo: logoOf("measured-before"), logoWidth: 160 },
  badLogoShapeTooWide: { title: storeName, logo, logoAspectRatio: 1000 },
  // A cart icon Ionicons doesn't have, and one cleared: the cart icon stands in.
  badCartIcon: { title: storeName, cartIcon: "shopping-trolley" },
  cartIconCleared: { title: storeName, cartIcon: "" },
  // Counts that aren't whole: a badge shows whole items.
  badCountFractions: { title: storeName, unreadCount: 2.5, cartCount: 1.9 },
  badCountsBelowOne: { title: storeName, unreadCount: 0.4, cartCount: 0.9 },
  // Menu first: menu and search left; notifications (a dot), Favorites and account right; no cart.
  menuFirst: {
    title: storeName,
    buttonLayout: "menuLeft",
    showMenu: true,
    showWishlist: true,
    showCart: false,
    notificationBadge: "dot",
    unreadCount: 4,
    wishlistCount: 3,
  },
  // The base layout with Favorites before the cart (the PM's own icon), and a menu first on the left.
  wishlistAndMenu: { title: storeName, showMenu: true, showWishlist: true, wishlistCount: 2, wishlistIcon: "bookmark-outline", menuLabel: "Open menu" },
  // What a bad publish could send: an unknown layout, words for the switches, an icon Ionicons doesn't have.
  badButtons: {
    title: storeName,
    buttonLayout: "sideways" as unknown as "menuLeft",
    showMenu: "yes" as unknown as boolean,
    showCart: "no" as unknown as boolean,
    showWishlist: true,
    wishlistIcon: "unicorn",
    wishlistLabel: "",
    notificationBadge: "glow" as unknown as "dot",
    unreadCount: 2,
  },

  // The PM's badge limit: counts up to 999 in full, then "999+".
  badgeLimit999: { title: storeName, maxBadgeCount: "999", unreadCount: 100, cartCount: 999, wishlistCount: 1000, showWishlist: true },
  // A limit sent as a number, and one the tile doesn't know: 999, and 99.
  badgeLimitAsNumber: { title: storeName, maxBadgeCount: 999 as unknown as "999", cartCount: 120 },
  badgeLimitUnknown: { title: storeName, maxBadgeCount: "9999" as unknown as "999", cartCount: 120 },
  // The PM hid the header: only the status bar's room, in the header's colour.
  hidden: { title: storeName, logo, logoAspectRatio: 4, hide: true, cartCount: 2, backgroundColor: "#101010" },
  // What a bad publish could send to the switch: words, which keep the header.
  badHide: { title: storeName, hide: "yes" as unknown as boolean, cartCount: 2 },
} satisfies Record<string, StoreHeader01Props>;
