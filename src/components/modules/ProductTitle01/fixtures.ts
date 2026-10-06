import type { TSpacing } from "@tiledev/types";
import type { ProductTitle01Props } from "./index";

const PHOTO = "https://cdn.shopify.com/s/files/1/dress-ivory_288x.jpg";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  plain: { title: "Ivory Lace Midi Dress" },
  auctioned: { title: "Vintage Cameo Brooch", auctioned: true },
  lowStock: { title: "Sage Linen Wrap Top", lowStock: true },
  auctionedAndLowStock: { title: "Vintage Cameo Brooch", auctioned: true, lowStock: true },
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

  // The variant page's header (Freckled Poppy's product sheet): the chosen variant's photo and the star.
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
} satisfies Record<string, ProductTitle01Props>;
