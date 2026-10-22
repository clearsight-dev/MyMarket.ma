import type { ProductMedia } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { ProductPhotoStrip01Props } from "./index";

const CDN = "https://cdn.shopify.com/s/files/1";

/** A still as sdk-shopify gives it on the variant page (`useProductPage().media.items`, read 1080 px wide). */
const still = (id: string, alt: string | null = null): ProductMedia => ({
  id,
  kind: "image",
  alt,
  posterUrl: `${CDN}/dress-${id}_1080x.jpg`,
  width: 1240,
  height: 1653,
  videoUrl: null,
  embeddedUrl: null,
});

/** The Ivory dress's photos: the store wrote alt text for the front only. */
export const strip = {
  front: still("front", "Ivory dress, front"),
  back: still("back"),
  detail: still("detail"),
  side: still("side"),
  hem: still("hem"),
};

/** The copy a card loads: 480 px wide. */
export const cardUrl = (item: ProductMedia) => (item.posterUrl ?? "").replace("_1080x", "_480x");
/** The full-screen gallery's sharper copy to zoom into: 2048 px. */
export const zoomUrl = (item: ProductMedia) => (item.posterUrl ?? "").replace("_1080x", "_2048x");
/** The full-screen gallery's thumbnail: 240 px. */
export const thumbnailUrl = (item: ProductMedia) => (item.posterUrl ?? "").replace("_1080x", "_240x");

/** What else a product's gallery holds, which the strip leaves out. */
export const notStills = {
  video: {
    id: "gid://shopify/Video/31",
    kind: "video",
    alt: "Styling the Ivory dress",
    posterUrl: `${CDN}/dress-styling-poster_1080x.jpg`,
    width: 1080,
    height: 1080,
    videoUrl: "https://cdn.shopify.com/videos/c/o/v/dress-styling.mp4",
    embeddedUrl: null,
  },
  model: {
    id: "gid://shopify/Model3d/61",
    kind: "model-3d",
    alt: "Ivory dress in 3D",
    posterUrl: `${CDN}/dress-model-poster_1080x.jpg`,
    width: 1080,
    height: 1080,
    videoUrl: null,
    embeddedUrl: null,
  },
  // A still Shopify has no photo for.
  noPhoto: { ...still("missing"), posterUrl: null },
} satisfies Record<string, ProductMedia>;

/** A photo Shopify gives without a size in its name, as an uploaded file's. */
export const plainPhoto: ProductMedia = { ...still("plain"), posterUrl: `${CDN}/dress-plain.jpg?v=1712345678` };

/** An iPhone 15's status bar and home indicator. */
const insets = { topInset: 47, bottomInset: 34 };

/** What the variant page passes: the product's gallery, and the safe area. */
const withInsets = (media: ProductMedia[]) => ({ media, ...insets });

/** A card in the variant page's sheet, low on an iPhone 15: the box a tapped photo grows out of. */
export const cardBox = { x: 16, y: 560, width: 135, height: 180 };

/** Five photos: the full-screen gallery's own states. */
const fivePhotos = withInsets([strip.front, strip.back, strip.detail, strip.side, strip.hem]);

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // Three photos, as the variant page passes them.
  threePhotos: withInsets([strip.front, strip.back, strip.detail]),
  // A gallery with a video and a 3D model first, a still without a photo, then two photos.
  stillsAmongOtherMedia: withInsets([notStills.video, notStills.model, strip.front, notStills.noPhoto, strip.back]),
  // A photo without a size in its name.
  plainPhoto: withInsets([plainPhoto]),
  // Items that aren't media at all, around one photo: left out, never a crash.
  unreadableMedia: withInsets([
    null as unknown as ProductMedia,
    { kind: "image", posterUrl: 42 } as unknown as ProductMedia,
    { kind: "image", posterUrl: `${CDN}/dress-orphan_1080x.jpg` } as unknown as ProductMedia,
    strip.front,
  ]),
  // A gallery that isn't a list.
  mediaNotAList: { media: "photos" as unknown as ProductMedia[] },
  // The full product isn't read yet, so there are no photos to show.
  loading: { media: [], loading: true },
  // Read, and the product has none worth a strip.
  noPhotos: { media: [] },
  // Only a video: nothing for the strip.
  onlyAVideo: { media: [notStills.video] },
  // The PM's own screen-reader words.
  ownWording: {
    ...withInsets([strip.front, strip.back]),
    photoLabel: "Picture {number} / {count}",
    tapToZoomLabel: "Zoom in on {name}",
  },
  ownLoadingWording: { media: [], loading: true, loadingLabel: "Fetching pictures" },
  // A PM who cleared the screen-reader words, the strip's and the gallery's: the tile's own come back.
  clearedLabels: {
    ...withInsets([strip.front, strip.back]),
    photoLabel: "",
    tapToZoomLabel: "",
    zoomCloseLabel: "",
    zoomPhotoLabel: "",
    zoomPhotoNumberLabel: "",
  },
  clearedLoadingLabel: { media: [], loading: true, loadingLabel: "" },
  // The PM's own look: square, wider, sharper corners.
  square: { ...withInsets([strip.front, strip.back]), imageAspectRatio: "1:1", cardWidth: 150, cardRadius: 4 },
  // What a bad publish could send: words and out-of-range numbers where numbers go, an unknown shape.
  badLiveLayerValues: {
    ...withInsets([strip.front, strip.back]),
    imageAspectRatio: "round" as "1:1",
    cardWidth: "wide" as unknown as number,
    cardRadius: -6,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "8" } as unknown as TSpacing,
  },
  tooWide: { ...withInsets([strip.front, strip.back]), cardWidth: 999, cardRadius: 999 },
  tallWithDots: { ...withInsets([strip.front, strip.back]), imageAspectRatio: "2:3", cardWidth: 180, cardRadius: 0, showDots: true },
  // Three wide photos with dots: the strip can't scroll the last one to its start (2026-10-16).
  // A product with 14 photos (ENG-948): ten dots at most, the window moving with the marked photo.
  fourteenWideWithDots: {
    ...withInsets(Array.from({ length: 14 }, (_, number) => still(`photo-${number + 1}`))),
    imageAspectRatio: "2:3" as const,
    cardWidth: 175,
    showDots: true,
  },
  // Exactly ten: a dot each, none smaller.
  tenWideWithDots: {
    ...withInsets(Array.from({ length: 10 }, (_, number) => still(`photo-${number + 1}`))),
    imageAspectRatio: "2:3" as const,
    cardWidth: 175,
    showDots: true,
  },
  threeWideWithDots: { ...withInsets([strip.front, strip.back, strip.detail]), imageAspectRatio: "2:3", cardWidth: 175, showDots: true },
  // One photo, centred when the PM asks (2026-10-16); left by default.
  onePhotoCentred: { ...withInsets([strip.front]), align: "center" as const },
  // What a bad publish could send for the alignment: the tile's own, left.
  unknownAlign: { ...withInsets([strip.front]), align: "middle" as "center" },

  // The full-screen photo gallery.
  fivePhotos,
  // A strip of one photo (the variant page shows two or more, but the tile takes one).
  onePhoto: withInsets([strip.front]),
  // A photo tapped before the gallery is enabled.
  zoomNotEnabledYet: { ...fivePhotos, zoomEnabled: false },
  zoomCounterAndThumbnailsHidden: { ...fivePhotos, showZoomCounter: false, showZoomThumbnails: false },
  // The PM's own screen-reader labels.
  zoomOwnLabels: { ...fivePhotos, zoomCloseLabel: "Done", zoomPhotoLabel: "Image" },
  // The PM's own wording around a photo's number, here in German.
  zoomOwnPhotoNumberLabel: { ...fivePhotos, zoomPhotoLabel: "Foto", zoomPhotoNumberLabel: "{photo} {number} von {count}" },
  zoomOwnColors: { ...fivePhotos, zoomBackgroundColor: "#1A1A1A", zoomActiveThumbnailColor: "#B5838D" },
  // The PM's colours as the theme's: the gallery on the page's colour, the photos' ground in primary.
  themeColours: { ...fivePhotos, imageBackgroundColor: "colors.primary", zoomBackgroundColor: "colors.background" },
  // What a bad publish could send to the colours: a hex cut short, words, a blank.
  badColours: { ...fivePhotos, imageBackgroundColor: "#12", zoomBackgroundColor: "grey-ish", zoomActiveThumbnailColor: "  " },
  // What a bad publish could send: words for the numbers...
  zoomBadLiveLayerValues: {
    ...fivePhotos,
    zoomThumbnailSize: "large" as unknown as TNumber,
    maxZoom: "lots" as unknown as TNumber,
  },
  // ...and numbers past each slider's end.
  zoomBadNumbersOutOfRange: { ...fivePhotos, zoomThumbnailSize: 10, maxZoom: 99 },
} satisfies Record<string, ProductPhotoStrip01Props>;
