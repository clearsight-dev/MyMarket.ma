// COPIED 2026-10-05 from ProductMediaSlider01/shared.ts, for the photo strip's own full-screen photo
// gallery (a tile never imports another: docs/ARCHITECTURE.md §6.2 rule 5). A fix to one must be made
// to both. What differs on purpose: `onPhotoChange`, and an `origin` that may change while the gallery
// is open (docs/ARCHITECTURE.md, "Variant page today").

/** Shared by the full-screen photo gallery's native file and its web fallback. The geometry runs on the UI thread too. */
import type { TBoolean, TColor, TNumber, TText } from "@tiledev/types";

/** One photo in the full-screen gallery. The strip builds it from the product's media, choosing the sizes. */
export interface ZoomPhoto {
  id: string;
  /** The copy already on screen (the strip card's size): drawn at once, and grown from. */
  previewUrl: string;
  /** The sharper copy for zooming in, loaded when the photo is opened. */
  url: string;
  /** Small copy for the thumbnail bar. */
  thumbUrl: string;
  /** Original size in px. Its shape sizes the photo before it loads. */
  width?: number | null;
  height?: number | null;
  alt?: string | null;
}

export type Rect = { x: number; y: number; width: number; height: number };

/**
 * What the strip passes its full-screen photo gallery (`ZoomGallery.native.tsx`, `ZoomGallery.tsx`).
 * The strip's own props for these carry a `zoom` in their names (`zoomCloseLabel` is `closeLabel` here).
 */
export interface ZoomGalleryProps {
  photos?: ZoomPhoto[];
  /** The photo to open on. Set it to open the gallery; after `onClosed`, the strip sets it back to null. */
  openId?: string | null;
  /**
   * The tapped photo's box, in window coordinates: the photo grows out of it on open and shrinks back into
   * it on close. Without it, it fades. Not in the slider's file: it may change while the gallery is open
   * (the box of the card of the photo on screen, after `onPhotoChange`), and a close lands in the latest.
   */
  origin?: Rect | null;
  /** The photo has lifted off the page: the strip hides the card's copy until `onClosed`. */
  onLifted?: () => void;
  /**
   * Not in the slider's file. The gallery moved to this photo (a swipe or a thumbnail): the strip brings
   * its card into view under the gallery and passes that card's box as `origin`, so the photo closes into
   * its own card. The slider has no need: all its photos share one box.
   */
  onPhotoChange?: (photoId: string) => void;
  /** Closing has started, on this photo: the strip blanks its card, so the photo lands in the right place. */
  onClose?: (photoId: string) => void;
  /** The closing animation has finished. */
  onClosed?: () => void;
  /** Safe-area insets; the screen passes them. */
  topInset?: number;
  bottomInset?: number;

  showThumbnails?: TBoolean;
  showCounter?: TBoolean;
  /** Thumbnail size, 40–80. */
  thumbnailSize?: TNumber;
  /** How far a photo zooms in, 2–6×. */
  maxZoom?: TNumber;
  backgroundColor?: TColor;
  activeThumbnailColor?: TColor;
  closeLabel?: TText;
  /** The word for a photo: `{photo}` in `photoNumberLabel` ("Photo"). */
  photoLabel?: TText;
  /**
   * Read to a screen reader for a photo without alt text, and for each thumbnail: `{photo}` becomes
   * `photoLabel`, `{number}` which photo, `{count}` how many ("Photo 2 of 7").
   */
  photoNumberLabel?: TText;
}

export const DEFAULTS = { closeLabel: "Close", photoLabel: "Photo", photoNumberLabel: "{photo} {number} of {count}" };

/**
 * What a screen reader says for a photo without alt text, and for its thumbnail: the template with
 * `{number}` (which photo, from 1), `{count}` (how many) and `{photo}` (the word for a photo) filled in.
 */
export function photoNumberText(template: string, photoWord: string, number: number, count: number): string {
  return template.split("{number}").join(String(number)).split("{count}").join(String(count)).split("{photo}").join(photoWord);
}

/** Fixed, not themed: these sit on the dark backdrop and nothing else. */
export const CHROME_INK = "#FFFFFF";
export const CHROME_WASH = "rgba(0,0,0,0.45)";
export const BACKDROP = "#000000";
export const THUMB_GAP = 8;
export const THUMB_RADIUS = 8;

export const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** Width over height. Without a known size the photo is taken as square until it loads. */
export function photoAspect(photo: { width?: number | null; height?: number | null } | undefined): number {
  return photo?.width && photo.height ? photo.width / photo.height : 1;
}

/** The photo drawn whole (`contain`) and centred in a `width` × `height` stage. */
export function containRect(aspect: number, width: number, height: number): Rect {
  "worklet";
  const fittedWidth = aspect > width / height ? width : height * aspect;
  const fittedHeight = fittedWidth / aspect;
  return { x: (width - fittedWidth) / 2, y: (height - fittedHeight) / 2, width: fittedWidth, height: fittedHeight };
}

/** The photo filling `box` (`cover`), centred: how the strip's card draws it. */
export function coverRect(aspect: number, box: Rect): Rect {
  "worklet";
  const fittedWidth = aspect < box.width / box.height ? box.width : box.height * aspect;
  const fittedHeight = fittedWidth / aspect;
  return { x: box.x + (box.width - fittedWidth) / 2, y: box.y + (box.height - fittedHeight) / 2, width: fittedWidth, height: fittedHeight };
}

export function lerpRect(from: Rect, to: Rect, progress: number): Rect {
  "worklet";
  return {
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress,
    width: from.width + (to.width - from.width) * progress,
    height: from.height + (to.height - from.height) * progress,
  };
}

/** Scroll offset that centres thumbnail `index` in a strip `stripWidth` wide. */
export function thumbOffset(index: number, size: number, padding: number, stripWidth: number): number {
  return Math.max(0, padding + index * (size + THUMB_GAP) - (stripWidth - size) / 2);
}

/**
 * Android's canvas refuses to draw a bitmap over 100 MB and the app crashes (SUP-1043: a 2316 px photo
 * decoded at 4× a 411 pt screen came to 112 MB). A full-screen photo is decoded to at most this many
 * pixels, 48 MB.
 */
export const MAX_DECODE_PIXELS = 12_000_000;

/**
 * The width (pt) Android decodes a full-screen photo at. The deepest zoom wants `boxWidth * zoom`, but the
 * image loader scales UP to the size it's given, so it is capped at the original's width, and then at
 * MAX_DECODE_PIXELS. A photo of unknown size is taken as 1:3 portrait, taller than any product photo, so
 * its first decode can't crash either.
 */
export function decodeWidth(
  photo: { width?: number | null; height?: number | null },
  boxWidth: number,
  zoom: number,
  pixelRatio: number,
): number {
  const known = Boolean(photo.width && photo.height);
  const aspect = known ? photo.width! / photo.height! : 1 / 3;
  let pixels = boxWidth * zoom * pixelRatio;
  if (known) pixels = Math.min(pixels, photo.width!);
  pixels = Math.min(pixels, Math.sqrt(MAX_DECODE_PIXELS * aspect));
  return Math.max(1, Math.floor(pixels / pixelRatio));
}
