import type { ProductMedia } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { MediaFrame, ProductGalleryWithLiveClip01Props } from "./index";

const CDN = "https://cdn.shopify.com/s/files/1/0640/5373/files";

/** The Linen Shirt Dress's gallery, as the SDK gives it: videos first, then the photos. */
export const media = {
  stylingVideo: {
    id: "gid://shopify/Video/31",
    kind: "video",
    alt: "Styling the Linen Shirt Dress",
    posterUrl: `${CDN}/dress-styling-poster_1080x.jpg`,
    width: 1080,
    height: 1080,
    videoUrl: "https://cdn.shopify.com/videos/c/o/v/dress-styling.mp4",
    embeddedUrl: null,
  },
  frontPhoto: {
    id: "gid://shopify/MediaImage/41",
    kind: "image",
    alt: "Linen Shirt Dress, front",
    posterUrl: `${CDN}/linen-dress-front_1080x.jpg`,
    width: 1240,
    height: 1240,
    videoUrl: null,
    embeddedUrl: null,
  },
  // No alt text, and no size: stored before sdk-shopify 0.10.
  backPhoto: {
    id: "gid://shopify/MediaImage/42",
    kind: "image",
    alt: null,
    posterUrl: `${CDN}/linen-dress-back_1080x.jpg`,
    width: null,
    height: null,
    videoUrl: null,
    embeddedUrl: null,
  },
  buttonsPhoto: {
    id: "gid://shopify/MediaImage/43",
    kind: "image",
    alt: "Mother-of-pearl buttons",
    posterUrl: `${CDN}/linen-dress-buttons_1080x.jpg`,
    width: 1240,
    height: 1240,
    videoUrl: null,
    embeddedUrl: null,
  },
  // A YouTube video: a poster and an embed link, no file to play.
  youTubeVideo: {
    id: "gid://shopify/ExternalVideo/51",
    kind: "external-video",
    alt: "Linen Shirt Dress on the runway",
    posterUrl: `${CDN}/dress-runway-poster_1080x.jpg`,
    width: 1080,
    height: 1080,
    videoUrl: null,
    embeddedUrl: "https://www.youtube.com/embed/x2Lw4dS9aQk",
  },
  // A tall photo, 248×407 like the Delilah Collar Necklace.
  sidePhoto: {
    id: "gid://shopify/MediaImage/44",
    kind: "image",
    alt: null,
    posterUrl: `${CDN}/linen-dress-side_1080x.jpg`,
    width: 248,
    height: 407,
    videoUrl: null,
    embeddedUrl: null,
  },
  hemPhoto: {
    id: "gid://shopify/MediaImage/45",
    kind: "image",
    alt: "Raw-edge hem",
    posterUrl: `${CDN}/linen-dress-hem_1080x.jpg`,
    width: 1240,
    height: 1240,
    videoUrl: null,
    embeddedUrl: null,
  },
  // A 3D model: Shopify gives its poster, which the page draws as a still; the full-screen gallery takes photos only.
  dressModel: {
    id: "gid://shopify/Model3d/61",
    kind: "model-3d",
    alt: null,
    posterUrl: `${CDN}/linen-dress-model-poster_1080x.jpg`,
    width: 1080,
    height: 1080,
    videoUrl: null,
    embeddedUrl: null,
  },
  // A photo Shopify has no file for.
  missingPhoto: {
    id: "gid://shopify/MediaImage/46",
    kind: "image",
    alt: null,
    posterUrl: null,
    width: null,
    height: null,
    videoUrl: null,
    embeddedUrl: null,
  },
  // A photo without a size in its name, as an uploaded file's.
  plainPhoto: {
    id: "gid://shopify/MediaImage/47",
    kind: "image",
    alt: "Linen Shirt Dress, folded",
    posterUrl: `${CDN}/linen-dress-folded.jpg?v=1712345678`,
    width: 1240,
    height: 1240,
    videoUrl: null,
    embeddedUrl: null,
  },
} satisfies Record<string, ProductMedia>;

/** The full-screen gallery's sharper copy of a still to zoom into: 2048 px. */
export const zoomUrl = (item: ProductMedia) => (item.posterUrl ?? "").replace("_1080x", "_2048x");
/** The full-screen gallery's thumbnail of a still: 240 px. */
export const thumbnailUrl = (item: ProductMedia) => (item.posterUrl ?? "").replace("_1080x", "_240x");

const photos = [media.frontPhoto, media.backPhoto, media.buttonsPhoto];
const videoAndPhotos = [media.stylingVideo, media.frontPhoto, media.backPhoto];
/** The Linen Shirt Dress's five photos, for the full-screen gallery's own states. */
const fivePhotos = [media.frontPhoto, media.backPhoto, media.buttonsPhoto, media.sidePhoto, media.hemPhoto];

/** An iPhone 15's status bar and home indicator. */
const insets = { topInset: 47, bottomInset: 34 };

/** What the product page passes: the product's media, and the phone's safe area for the full-screen gallery's controls. */
const withInsets = (items: ProductMedia[]) => ({ media: items, ...insets });

/** The page's square gallery at the top of an iPhone 15: the box a tapped photo grows out of. */
export const pageGalleryBox: MediaFrame = { x: 0, y: 0, width: 390, height: 390 };
/** The same gallery in portrait, 3:4. */
export const portraitGalleryBox: MediaFrame = { x: 0, y: 0, width: 390, height: 520 };

/** The grid card's own image, already in memory when the page opens. */
export const cardImageUrl = `${CDN}/linen-dress-front_660x.jpg`;

/** The page opened on the back photo, the second of five: the full-screen gallery's states start here. */
const fivePhotosOpeningOnBack = { ...withInsets(fivePhotos), initialIndex: 1 };

/** Every part that takes a colour: a photo of a gallery with a video (Play Videos, zoom, the dots), the share button and the badge. */
const colourParts = { media: videoAndPhotos, initialIndex: 1, ...insets, showShareButton: true, showBadge: true, badgeVisible: true, badgeLabel: "Early Access" };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  photos: withInsets(photos),
  // A 3D model's poster alone: no still for the full-screen gallery, so nothing offers a zoom.
  onlyA3dModel: withInsets([media.dressModel]),
  photosOpeningOnSecond: { media: photos, initialIndex: 1, ...insets },
  onePhoto: { media: [media.frontPhoto], ...insets },
  // The SDK opens on the first photo, or on the first video when the card's play badge was tapped.
  videoOpeningOnPhoto: { media: videoAndPhotos, initialIndex: 1, ...insets },
  videoOpeningOnVideo: { media: videoAndPhotos, initialIndex: 0, ...insets },
  // The page hasn't finished opening: video players and the full-screen gallery wait.
  videosNotStartedYet: { media: videoAndPhotos, initialIndex: 0, playVideos: false, zoomEnabled: false, ...insets },
  youTubeVideo: { media: [media.youTubeVideo, media.frontPhoto], initialIndex: 0, ...insets },
  // The product's only video is on YouTube: nothing the app can play.
  onlyYouTubeVideoOpeningOnPhoto: {
    media: [media.youTubeVideo, media.frontPhoto, media.backPhoto],
    initialIndex: 1,
    ...insets,
  },
  // A YouTube video first, then one the app can play.
  youTubeThenVideoOpeningOnPhoto: {
    media: [media.youTubeVideo, media.stylingVideo, media.frontPhoto],
    initialIndex: 2,
    ...insets,
  },
  // The card's image under the opening photo, until the photo's own arrives.
  cardImageUnderOpeningPhoto: { media: photos, placeholderUrl: cardImageUrl, ...insets },
  // The product's media hasn't arrived yet.
  cardImageBeforeMedia: { media: [], placeholderUrl: cardImageUrl, ...insets },
  nothingYet: { media: [] },
  photoControlsHidden: {
    media: videoAndPhotos,
    initialIndex: 1,
    showPlayVideosPill: false,
    showZoomButton: false,
    showDots: false,
    ...insets,
  },
  videoControlsHidden: {
    media: videoAndPhotos,
    initialIndex: 0,
    showVideoCaption: false,
    showVideoControls: false,
    showDivider: false,
    ...insets,
  },
  // The PM's own caption and button labels.
  ownLabelsOnVideo: {
    media: videoAndPhotos,
    initialIndex: 0,
    videoCaption: "As seen on Example Store Live",
    unmuteLabel: "Sound on",
    muteLabel: "Sound off",
    pauseLabel: "Stop video",
    playLabel: "Start video",
    fullscreenLabel: "Full screen",
    ...insets,
  },
  ownLabelsOnPhoto: { media: videoAndPhotos, initialIndex: 1, playVideosLabel: "Watch", zoomLabel: "Enlarge photo", ...insets },
  // The PM's own screen-reader labels for a photo that zooms and for the dots.
  ownZoomAndDotLabels: {
    media: photos,
    tapToZoomLabel: "Zoom in",
    tapToZoomWithAltTextLabel: "Zoom in on {altText}",
    goToMediaLabel: "Show item {number}",
    ...insets,
  },
  // The caption's own colour, over the video.
  captionOwnColor: { media: videoAndPhotos, initialIndex: 0, videoCaptionColor: "#FAC3E0", ...insets },
  // The caption below the video, on the page: on the video, on a photo (the PM's grey), before the
  // players start, and a gallery without a video the app can play.
  captionBelowOnVideo: { media: videoAndPhotos, initialIndex: 0, videoCaptionPlacement: "below", ...insets },
  captionBelowOnPhoto: { media: videoAndPhotos, initialIndex: 1, videoCaptionPlacement: "below", videoCaptionColor: "#63696B", ...insets },
  captionBelowNotStartedYet: { media: videoAndPhotos, initialIndex: 0, videoCaptionPlacement: "below", playVideos: false, zoomEnabled: false, ...insets },
  captionBelowWithoutVideo: { media: photos, videoCaptionPlacement: "below", ...insets },
  captionBelowHidden: { media: videoAndPhotos, initialIndex: 0, videoCaptionPlacement: "below", showVideoCaption: false, ...insets },
  // The PM's own caption line below the video, and room between the photos and the rule.
  captionBelowOwnSpacing: {
    media: videoAndPhotos,
    initialIndex: 0,
    videoCaptionPlacement: "below",
    videoCaptionSpacing: { paddingTop: 0, paddingBottom: 2 },
    ...insets,
  },
  roomUnderPhotos: { media: photos, spacing: { paddingBottom: 30 }, ...insets },
  roomUnderLoadingPhotos: { media: [], placeholderUrl: cardImageUrl, spacing: { paddingBottom: 30 }, ...insets },
  // What a bad publish could send: text and negatives in the spacing.
  badSpacing: {
    media: videoAndPhotos,
    initialIndex: 0,
    videoCaptionPlacement: "below",
    spacing: { paddingBottom: "abc", marginTop: -4, paddingTop: "6" } as unknown as TSpacing,
    videoCaptionSpacing: { paddingTop: "wide", paddingLeft: -1 } as unknown as TSpacing,
    ...insets,
  },
  // Play Videos on a photo without the zoom button: it keeps the corner.
  zoomButtonHidden: { media: videoAndPhotos, initialIndex: 1, showZoomButton: false, ...insets },
  // What a bad publish could send: a word for the opening slide, and a number past the end.
  badOpeningWord: { media: videoAndPhotos, initialIndex: "second" as unknown as TNumber, ...insets },
  badOpeningPastTheEnd: { media: videoAndPhotos, initialIndex: 99, ...insets },
  // ...and a caption placement the tile doesn't have.
  badCaptionPlacement: { media: videoAndPhotos, initialIndex: 0, videoCaptionPlacement: "beside" as "overlay", ...insets },

  // The full-screen photo gallery.
  fivePhotosOpeningOnBack,
  // A photo tapped before the page has finished opening.
  zoomNotEnabledYet: { ...fivePhotosOpeningOnBack, zoomEnabled: false },
  // The page shows a still the gallery isn't given: a 3D model's poster.
  photoMissingFromZoom: { ...withInsets([media.frontPhoto, media.dressModel, media.buttonsPhoto]), initialIndex: 1 },
  // A still Shopify has no photo for: on the page as an empty square, and not in the gallery.
  stillWithoutPhoto: withInsets([media.frontPhoto, media.missingPhoto, media.buttonsPhoto]),
  // A photo without a size in its name.
  plainPhoto: withInsets([media.plainPhoto]),
  zoomCounterAndThumbnailsHidden: { ...fivePhotosOpeningOnBack, showZoomCounter: false, showZoomThumbnails: false },
  // The PM's own screen-reader labels.
  zoomOwnLabels: { ...fivePhotosOpeningOnBack, zoomCloseLabel: "Done", zoomPhotoLabel: "Image" },
  // The PM's own wording around a photo's number, here in German.
  zoomOwnPhotoNumberLabel: { ...fivePhotosOpeningOnBack, zoomPhotoLabel: "Foto", zoomPhotoNumberLabel: "{photo} {number} von {count}" },
  zoomOwnColors: { ...fivePhotosOpeningOnBack, zoomBackgroundColor: "#1A1A1A", zoomActiveThumbnailColor: "#B5838D" },
  // What a bad publish could send: words for the numbers...
  zoomBadLiveLayerValues: {
    ...fivePhotosOpeningOnBack,
    zoomThumbnailSize: "large" as unknown as TNumber,
    maxZoom: "lots" as unknown as TNumber,
  },
  // ...and numbers past each slider's end.
  zoomBadNumbersOutOfRange: { ...fivePhotosOpeningOnBack, zoomThumbnailSize: 10, maxZoom: 99 },

  // Portrait photos (3:4), and the 4:5 box the card's image sits in while the product's media loads.
  portraitPhotos: { ...withInsets(photos), aspectRatio: "3:4" },
  portraitWhileLoading: { media: [], placeholderUrl: cardImageUrl, aspectRatio: "4:5", ...insets },
  portraitWithNothingYet: { media: [], aspectRatio: "3:4" },
  // Plain dots: no pill behind them, the ones not on screen in a see-through black.
  plainDots: { ...withInsets(photos), dotsStyle: "plain", activeDotColor: "colors.onBackground", inactiveDotColor: "#00000066" },
  // Share and favourite buttons on the photo; the screen passes what they do.
  shareAndFavorite: { ...withInsets(photos), showShareButton: true, showFavoriteButton: true },
  // ...in the PM's own look: a pale circle, accent hearts, a smaller button and their own words.
  shareAndFavoriteOwnLook: {
    ...withInsets(photos),
    showShareButton: true,
    showFavoriteButton: true,
    actionButtonColor: "#F9F9F9",
    actionIconColor: "colors.accent",
    actionButtonSize: 40,
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    shareLabel: "Share this product",
    addFavoriteLabel: "Add to wishlist",
    removeFavoriteLabel: "Remove from wishlist",
  },
  // A badge the page shows on this product: a pill, and the same words over a picture with the PM's icon.
  badge: { ...withInsets(photos), showBadge: true, badgeVisible: true, badgeLabel: "Early Access" },
  badgeOnPicture: {
    ...withInsets(photos),
    showBadge: true,
    badgeVisible: true,
    badgeLabel: "Early Access",
    badgeImage: "https://cdn.shopify.com/s/files/1/0640/5373/files/early-access-ribbon.png",
    badgeTextColor: "#F9F9F9",
    badgeIcon: "lock-closed-outline",
  },
  // The badge is on, but the page doesn't mark this product.
  badgeNotForThisProduct: { ...withInsets(photos), showBadge: true, badgeVisible: false, badgeLabel: "Early Access" },
  // The badge and the buttons while the product's media loads, so they don't jump in when it arrives.
  badgeAndButtonsWhileLoading: {
    media: [],
    placeholderUrl: cardImageUrl,
    showShareButton: true,
    showFavoriteButton: true,
    showBadge: true,
    badgeVisible: true,
    badgeLabel: "Early Access",
    ...insets,
  },
  // What a bad publish could send to the new options.
  badLookOptions: {
    ...withInsets(photos),
    aspectRatio: "tall",
    dotsStyle: "dashes" as "pill",
    showShareButton: "yes" as unknown as boolean,
    showFavoriteButton: true,
    actionButtonSize: "big" as unknown as TNumber,
    favoriteNotSavedIcon: "love-heart",
    addFavoriteLabel: "",
    showBadge: true,
    badgeVisible: true,
    badgeLabel: 42 as unknown as string,
    badgeImage: "ftp://example.com/badge.png",
    badgeIcon: "sparkle-badge",
  },
  actionButtonTooBig: { ...withInsets(photos), showFavoriteButton: true, actionButtonSize: 99 },

  // The PM's colours as the theme's, on a photo of a gallery with a video, the share button and the badge on.
  themeColours: {
    ...colourParts,
    dividerColor: "colors.primary",
    imageBackgroundColor: "colors.primary",
    activeDotColor: "colors.onPrimary",
    inactiveDotColor: "colors.accent",
    controlBackgroundColor: "colors.primary",
    controlBorderColor: "colors.accent",
    controlIconColor: "colors.onPrimary",
    accentColor: "colors.onPrimary",
    actionButtonColor: "colors.primary",
    actionIconColor: "colors.onPrimary",
    badgeColor: "colors.background",
    badgeTextColor: "colors.onBackground",
  },
  // What a bad publish could send to the colours: hexes cut short or too long, words, blanks, a number, a name cut short.
  badColours: {
    ...colourParts,
    videoCaptionColor: "#12",
    dividerColor: "grey-ish",
    imageBackgroundColor: "  ",
    videoBackgroundColor: 7 as unknown as string,
    activeDotColor: "colors.",
    inactiveDotColor: "#GGGGGG",
    controlBackgroundColor: "",
    controlBorderColor: "red-ish",
    controlIconColor: "#1234567",
    accentColor: "bright",
    actionButtonColor: "#12",
    actionIconColor: "grey-ish",
    badgeColor: "  ",
    badgeTextColor: "colors.",
    zoomBackgroundColor: "#GG0000",
    zoomActiveThumbnailColor: "dark",
  },
} satisfies Record<string, ProductGalleryWithLiveClip01Props>;
