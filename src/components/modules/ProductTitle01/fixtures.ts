import type { TSpacing } from "@tiledev/types";
import type { ProductTitle01Props } from "./index";

const PHOTO = "https://cdn.shopify.com/s/files/1/dress-ivory_288x.jpg";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  plain: { title: "Ivory Lace Midi Dress" },
  auctioned: { title: "Vintage Cameo Brooch", auctioned: true },
  lowStock: { title: "Sage Linen Wrap Top", lowStock: true },
  auctionedAndLowStock: { title: "Vintage Cameo Brooch", auctioned: true, lowStock: true },
  // The PM turned the auction badge off: none, even on a product being auctioned.
  auctionBadgeHidden: { title: "Vintage Cameo Brooch", auctioned: true, showAuctionBadge: false },
  lowStockHidden: { title: "Sage Linen Wrap Top", lowStock: true, showLowStock: false },
  shareHidden: { title: "Ivory Lace Midi Dress", showShare: false },
  // The PM's own wording for the badge, the low-stock line and the share button's screen-reader label.
  ownWording: {
    title: "Vintage Cameo Brooch",
    auctioned: true,
    lowStock: true,
    auctionLabel: "Live auction now",
    lowStockMessage: "Only 2 left!",
    shareLabel: "Share this brooch",
  },
  // The page opened before the product's name arrived.
  nameNotLoadedYet: {},
  // What a bad publish could send: text and negatives where the spacing takes numbers.
  badSpacing: {
    title: "Ivory Lace Midi Dress",
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "8" } as unknown as TSpacing,
  },

  // The variant page's header (the product sheet): the chosen variant's photo and the star.
  sheetHeader: { title: "Ivory Lace Midi Dress", imageUrl: PHOTO },
  sheetHeaderFavorite: { title: "Ivory Lace Midi Dress", imageUrl: PHOTO, isFavorite: true },
  photoHidden: { title: "Ivory Lace Midi Dress", imageUrl: PHOTO, showImage: false },
  favoriteHidden: { title: "Ivory Lace Midi Dress", showFavorite: false },
  // The PM's own star: words for a screen reader, icons and colour.
  ownStar: {
    title: "Ivory Lace Midi Dress",
    addFavoriteLabel: "Save this dress",
    removeFavoriteLabel: "Unsave this dress",
    favoriteNotSavedIcon: "heart-outline",
    favoriteSavedIcon: "heart",
    favoriteColor: "#A94D62",
  },
  ownStarSaved: { title: "Ivory Lace Midi Dress", isFavorite: true, removeFavoriteLabel: "Unsave this dress", favoriteSavedIcon: "heart" },
  // A PM who cleared the screen-reader words: the tile's own come back.
  clearedLabels: { title: "Ivory Lace Midi Dress", addFavoriteLabel: "", shareLabel: "" },
  clearedSavedLabel: { title: "Ivory Lace Midi Dress", isFavorite: true, removeFavoriteLabel: "" },
  // The PM's own photo: square, sharper corners.
  squarePhoto: { title: "Ivory Lace Midi Dress", imageUrl: PHOTO, imageAspectRatio: "1:1", imageRadius: 4 },
  // What a bad publish could send for the photo and the star: an unknown shape, words and
  // out-of-range numbers where numbers go, icons the app can't draw.
  badPhotoAndStar: {
    title: "Ivory Lace Midi Dress",
    imageUrl: PHOTO,
    imageAspectRatio: "round" as "1:1",
    imageRadius: "soft" as unknown as number,
    favoriteSavedIcon: "not-an-icon",
    favoriteNotSavedIcon: 42 as unknown as string,
  },
  photoTooRound: { title: "Ivory Lace Midi Dress", imageUrl: PHOTO, imageRadius: 99 },

  // The chosen variant after the title, when the PM turns it on.
  selectedVariant: { title: "Lauren Leopard Dress - Olive", selectedVariantLabel: "Small", showSelectedVariant: true },
  // The screen gives the variant, but the PM hasn't turned it on (the default).
  selectedVariantOff: { title: "Lauren Leopard Dress - Olive", selectedVariantLabel: "Small" },
  // Turned on, before the product's name arrived: no heading of the variant alone.
  selectedVariantNameNotLoadedYet: { selectedVariantLabel: "Small", showSelectedVariant: true },
  // Turned on, for a product with nothing to choose (an empty label).
  selectedVariantEmpty: { title: "Hand-Poured Candle", selectedVariantLabel: "", showSelectedVariant: true },
  // A smaller share button with a light ring and icon.
  smallShare: { title: "Ivory Lace Midi Dress", shareButtonSize: 38, shareIconSize: 18, shareBorderColor: "#E8E8E8" },
  // What a bad publish could send: words for the switch and the sizes, sizes past the sliders' ends.
  badVariantSwitch: { title: "Lauren Leopard Dress - Olive", selectedVariantLabel: "Small", showSelectedVariant: "yes" as unknown as boolean },
  badShareSizes: { title: "Ivory Lace Midi Dress", shareButtonSize: "big" as unknown as number, shareIconSize: "small" as unknown as number },
  shareSizesTooBig: { title: "Ivory Lace Midi Dress", shareButtonSize: 99, shareIconSize: 99 },
  shareSizesTooSmall: { title: "Ivory Lace Midi Dress", shareButtonSize: 4, shareIconSize: 4 },
  // What a bad publish could send to the badge's switch: words, which keep the badge.
  badAuctionBadgeSwitch: { title: "Vintage Cameo Brooch", auctioned: true, showAuctionBadge: "no" as unknown as boolean },

  // The PM's colours as the theme's six.
  themeColours: {
    title: "Vintage Cameo Brooch",
    imageUrl: PHOTO,
    auctioned: true,
    lowStock: true,
    titleColor: "colors.primary",
    badgeColor: "colors.background",
    badgeTextColor: "colors.onBackground",
    lowStockColor: "colors.accent",
    shareIconColor: "colors.onPrimary",
    shareBorderColor: "colors.onAccent",
    favoriteColor: "colors.onPrimary",
    imageBackgroundColor: "colors.primary",
  },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    title: "Vintage Cameo Brooch",
    imageUrl: PHOTO,
    auctioned: true,
    lowStock: true,
    titleColor: "#12",
    badgeColor: "grey-ish",
    badgeTextColor: "  ",
    lowStockColor: 7 as unknown as string,
    shareIconColor: "colors.",
    shareBorderColor: "",
    favoriteColor: "#GGGGGG",
    imageBackgroundColor: "red-ish",
  },
} satisfies Record<string, ProductTitle01Props>;
