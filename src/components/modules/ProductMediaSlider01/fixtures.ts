import type { ProductMedia } from "@tiledev/sdk-shopify";
import type { TNumber } from "@tiledev/types";
import type { MediaFrame, ProductMediaSlider01Props, ZoomPhoto } from "./index";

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
} satisfies Record<string, ProductMedia>;

/**
 * A still as the product page hands it to the full-screen gallery: the page's copy (1080), a sharper
 * copy to zoom into (2048) and the thumbnail (240).
 */
export function zoomPhotoOf(item: ProductMedia): ZoomPhoto {
  const pageCopy = item.posterUrl ?? "";
  return {
    id: item.id,
    previewUrl: pageCopy,
    url: pageCopy.replace("_1080x", "_2048x"),
    thumbUrl: pageCopy.replace("_1080x", "_240x"),
    width: item.width,
    height: item.height,
    alt: item.alt,
  };
}

const photos = [media.frontPhoto, media.backPhoto, media.buttonsPhoto];
const videoAndPhotos = [media.stylingVideo, media.frontPhoto, media.backPhoto];
/** The Linen Shirt Dress's five photos, for the full-screen gallery's own states. */
const fivePhotos = [media.frontPhoto, media.backPhoto, media.buttonsPhoto, media.sidePhoto, media.hemPhoto];

/** An iPhone 15's status bar and home indicator. */
const insets = { topInset: 47, bottomInset: 34 };

/**
 * What the product page passes besides the media: its stills for the full-screen gallery (videos stay
 * on the page), and the phone's safe area for the gallery's controls.
 */
const zoomFor = (items: ProductMedia[]) => ({
  zoomPhotos: items.filter((item) => item.kind === "image" && !!item.posterUrl).map(zoomPhotoOf),
  ...insets,
});

/** The page's square gallery at the top of an iPhone 15: the box a tapped photo grows out of. */
export const pageGalleryBox: MediaFrame = { x: 0, y: 0, width: 390, height: 390 };

/** The grid card's own image, already in memory when the page opens. */
export const cardImageUrl = `${CDN}/linen-dress-front_660x.jpg`;

/** The page opened on the back photo, the second of five: the full-screen gallery's states start here. */
const fivePhotosOpeningOnBack = { media: fivePhotos, initialIndex: 1, ...zoomFor(fivePhotos) };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  photos: { media: photos, ...zoomFor(photos) },
  // No stills for the full-screen gallery: nothing offers a zoom.
  photosWithoutZoom: { media: photos },
  photosOpeningOnSecond: { media: photos, initialIndex: 1, ...zoomFor(photos) },
  onePhoto: { media: [media.frontPhoto], ...zoomFor([media.frontPhoto]) },
  // The SDK opens on the first photo, or on the first video when the card's play badge was tapped.
  videoOpeningOnPhoto: { media: videoAndPhotos, initialIndex: 1, ...zoomFor(videoAndPhotos) },
  videoOpeningOnVideo: { media: videoAndPhotos, initialIndex: 0, ...zoomFor(videoAndPhotos) },
  // The page hasn't finished opening: video players and the full-screen gallery wait.
  videosNotStartedYet: { media: videoAndPhotos, initialIndex: 0, playVideos: false, zoomEnabled: false, ...zoomFor(videoAndPhotos) },
  youTubeVideo: { media: [media.youTubeVideo, media.frontPhoto], initialIndex: 0, ...zoomFor([media.frontPhoto]) },
  // The product's only video is on YouTube: nothing the app can play.
  onlyYouTubeVideoOpeningOnPhoto: {
    media: [media.youTubeVideo, media.frontPhoto, media.backPhoto],
    initialIndex: 1,
    ...zoomFor([media.frontPhoto, media.backPhoto]),
  },
  // A YouTube video first, then one the app can play.
  youTubeThenVideoOpeningOnPhoto: {
    media: [media.youTubeVideo, media.stylingVideo, media.frontPhoto],
    initialIndex: 2,
    ...zoomFor([media.frontPhoto]),
  },
  // The card's image under the opening photo, until the photo's own arrives.
  cardImageUnderOpeningPhoto: { media: photos, placeholderUrl: cardImageUrl, ...zoomFor(photos) },
  // The product's media hasn't arrived yet.
  cardImageBeforeMedia: { media: [], placeholderUrl: cardImageUrl, ...zoomFor([]) },
  nothingYet: { media: [] },
  photoControlsHidden: {
    media: videoAndPhotos,
    initialIndex: 1,
    showPlayVideosPill: false,
    showZoomButton: false,
    showDots: false,
    ...zoomFor(videoAndPhotos),
  },
  videoControlsHidden: {
    media: videoAndPhotos,
    initialIndex: 0,
    showVideoCaption: false,
    showVideoControls: false,
    showDivider: false,
    ...zoomFor(videoAndPhotos),
  },
  // The PM's own caption and button labels.
  ownLabelsOnVideo: {
    media: videoAndPhotos,
    initialIndex: 0,
    videoCaption: "As seen on Amber Live",
    unmuteLabel: "Sound on",
    muteLabel: "Sound off",
    pauseLabel: "Stop video",
    playLabel: "Start video",
    fullscreenLabel: "Full screen",
    ...zoomFor(videoAndPhotos),
  },
  ownLabelsOnPhoto: { media: videoAndPhotos, initialIndex: 1, playVideosLabel: "Watch", zoomLabel: "Enlarge photo", ...zoomFor(videoAndPhotos) },
  // The PM's own screen-reader labels for a photo that zooms and for the dots.
  ownZoomAndDotLabels: {
    media: photos,
    tapToZoomLabel: "Zoom in",
    tapToZoomWithAltTextLabel: "Zoom in on {altText}",
    goToMediaLabel: "Show item {number}",
    ...zoomFor(photos),
  },
  // What a bad publish could send: a word for the opening slide, and a number past the end.
  badOpeningWord: { media: videoAndPhotos, initialIndex: "second" as unknown as TNumber, ...zoomFor(videoAndPhotos) },
  badOpeningPastTheEnd: { media: videoAndPhotos, initialIndex: 99, ...zoomFor(videoAndPhotos) },

  // The full-screen photo gallery.
  fivePhotosOpeningOnBack,
  // A photo tapped before the page has finished opening.
  zoomNotEnabledYet: { ...fivePhotosOpeningOnBack, zoomEnabled: false },
  // The page shows a photo the gallery wasn't given.
  photoMissingFromZoom: { media: photos, initialIndex: 1, zoomPhotos: [media.frontPhoto, media.buttonsPhoto].map(zoomPhotoOf), ...insets },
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
} satisfies Record<string, ProductMediaSlider01Props>;
