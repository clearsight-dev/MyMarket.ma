import type { TNumber, TSpacing } from "@tiledev/types";
import type { ProductPhotoStrip01Props, StripPhoto, ZoomPhoto } from "./index";

const CDN = "https://cdn.shopify.com/s/files/1";

/** A photo as the strip draws it: the variant page asks for 480px wide copies. */
const photo = (id: string, alt: string | null = null): StripPhoto => ({ id, url: `${CDN}/dress-${id}_480x.jpg`, alt });

/** The Ivory dress's photos: the store wrote alt text for the front only. */
export const strip = {
  front: photo("front", "Ivory dress, front"),
  back: photo("back"),
  detail: photo("detail"),
  side: photo("side"),
  hem: photo("hem"),
};

/**
 * A photo as the variant page hands it to the full-screen gallery: the strip's own copy (480, already
 * in memory), a sharper copy to zoom into (2048) and the thumbnail (240), with the original's size.
 */
export function zoomPhotoOf(stripPhoto: StripPhoto): ZoomPhoto {
  return {
    id: stripPhoto.id,
    previewUrl: stripPhoto.url,
    url: stripPhoto.url.replace("_480x", "_2048x"),
    thumbUrl: stripPhoto.url.replace("_480x", "_240x"),
    width: 1240,
    height: 1653,
    alt: stripPhoto.alt,
  };
}

/** An iPhone 15's status bar and home indicator. */
const insets = { topInset: 47, bottomInset: 34 };

/** What the variant page passes: the photos, the same photos for the full-screen gallery, and the safe area. */
const withZoom = (photos: StripPhoto[]) => ({ photos, zoomPhotos: photos.map(zoomPhotoOf), ...insets });

/** A card in the variant page's sheet, low on an iPhone 15: the box a tapped photo grows out of. */
export const cardBox = { x: 16, y: 560, width: 135, height: 180 };

/** Five photos: the full-screen gallery's own states. */
const fivePhotos = withZoom([strip.front, strip.back, strip.detail, strip.side, strip.hem]);

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // Three photos, as the variant page passes them.
  threePhotos: withZoom([strip.front, strip.back, strip.detail]),
  // No photos for the gallery: the photos are to look at.
  threePhotosWithoutZoom: { photos: [strip.front, strip.back, strip.detail] },
  // The strip shows a photo the gallery wasn't given.
  photoMissingFromZoom: { photos: [strip.front, strip.back, strip.detail], zoomPhotos: [strip.front, strip.detail].map(zoomPhotoOf), ...insets },
  // The full product isn't read yet, so there are no photos to show.
  loading: { photos: [], loading: true },
  // Read, and the product has none worth a strip.
  noPhotos: { photos: [] },
  // The PM's own screen-reader words.
  ownWording: {
    ...withZoom([strip.front, strip.back]),
    photoLabel: "Picture {number} / {count}",
    tapToZoomLabel: "Zoom in on {name}",
  },
  ownLoadingWording: { photos: [], loading: true, loadingLabel: "Fetching pictures" },
  // A PM who cleared the screen-reader words, the strip's and the gallery's: the tile's own come back.
  clearedLabels: {
    ...withZoom([strip.front, strip.back]),
    photoLabel: "",
    tapToZoomLabel: "",
    zoomCloseLabel: "",
    zoomPhotoLabel: "",
    zoomPhotoNumberLabel: "",
  },
  clearedLoadingLabel: { photos: [], loading: true, loadingLabel: "" },
  // The PM's own look: square, wider, sharper corners.
  square: { ...withZoom([strip.front, strip.back]), imageAspectRatio: "1:1", cardWidth: 150, cardRadius: 4 },
  // What a bad publish could send: words and out-of-range numbers where numbers go, an unknown shape.
  badLiveLayerValues: {
    ...withZoom([strip.front, strip.back]),
    imageAspectRatio: "round" as "1:1",
    cardWidth: "wide" as unknown as number,
    cardRadius: -6,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "8" } as unknown as TSpacing,
  },
  tooWide: { ...withZoom([strip.front, strip.back]), cardWidth: 999, cardRadius: 999 },
  tallWithDots: { ...withZoom([strip.front, strip.back]), imageAspectRatio: "2:3", cardWidth: 180, cardRadius: 0, showDots: true },

  // The full-screen photo gallery.
  fivePhotos,
  // A strip of one photo (the variant page shows two or more, but the tile takes one).
  onePhoto: withZoom([strip.front]),
  // A photo tapped before the gallery is enabled.
  zoomNotEnabledYet: { ...fivePhotos, zoomEnabled: false },
  zoomCounterAndThumbnailsHidden: { ...fivePhotos, showZoomCounter: false, showZoomThumbnails: false },
  // The PM's own screen-reader labels.
  zoomOwnLabels: { ...fivePhotos, zoomCloseLabel: "Done", zoomPhotoLabel: "Image" },
  // The PM's own wording around a photo's number, here in German.
  zoomOwnPhotoNumberLabel: { ...fivePhotos, zoomPhotoLabel: "Foto", zoomPhotoNumberLabel: "{photo} {number} von {count}" },
  zoomOwnColors: { ...fivePhotos, zoomBackgroundColor: "#1A1A1A", zoomActiveThumbnailColor: "#B5838D" },
  // What a bad publish could send: words for the numbers...
  zoomBadLiveLayerValues: {
    ...fivePhotos,
    zoomThumbnailSize: "large" as unknown as TNumber,
    maxZoom: "lots" as unknown as TNumber,
  },
  // ...and numbers past each slider's end.
  zoomBadNumbersOutOfRange: { ...fivePhotos, zoomThumbnailSize: 10, maxZoom: 99 },
} satisfies Record<string, ProductPhotoStrip01Props>;
