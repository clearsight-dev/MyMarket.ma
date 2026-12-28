import { sizedImageUrl, type ProductMedia } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText } from "@tiledev/types";
import { Image } from "@tiledev/react-native-performant-image";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, View, type HostInstance } from "react-native";
import { useTheme } from "@/core/providers";
import type { Rect, ZoomPhoto } from "./shared";
import ZoomGallery from "./ZoomGallery";

/** One photo in the strip: a still from the product's gallery, at the strip's size. */
interface StripPhoto {
  id: string;
  url: string;
  /** The store's alt text. Without it, a screen reader hears `photoLabel`. */
  alt: string | null;
}

export interface ProductPhotoStrip01Props {
  llPath?: string;
  /**
   * The product's gallery: sdk-shopify's `ProductMedia`, in its order (`useProductPage().media.items`).
   * The strip shows its stills (videos are left out), each card a 480 px copy, and a tap on one opens the
   * full-screen photo gallery on it. No stills: the tile draws nothing.
   */
  media?: TList<ProductMedia>;
  /**
   * The photo of the variant the shopper just picked: its place in `media` (sdk-shopify's
   * `selection.mediaIndex`); null when it has none. On each new `pickCount` the strip brings that photo's
   * card to its start, animated, as the product page's gallery moves to it.
   */
  pickedIndex?: number | null;
  /**
   * How many times the shopper has picked a variant (sdk-shopify's `selection.pickCount`). Each new count
   * moves the strip, the same variant again included; 0, the page's opening, moves nothing.
   */
  pickCount?: number;
  /** The photos are still on their way: plain cards hold their place, so the page doesn't jump. */
  loading?: boolean;
  /**
   * The full-screen gallery is mounted only while a photo is open, and never before this is true; a
   * photo tapped before then opens at that point. Its thumbnails are fetched once it is true.
   */
  zoomEnabled?: boolean;
  /** Safe-area insets for the full-screen gallery's controls and thumbnail bar; the screen passes them. */
  topInset?: number;
  bottomInset?: number;

  /** For screen readers, a photo without alt text: `{number}` becomes which photo, `{count}` how many. */
  photoLabel?: TText;
  /** For screen readers, a photo that opens the gallery: `{name}` becomes its alt text, or `photoLabel`. */
  tapToZoomLabel?: TText;
  /** For screen readers, the plain cards while the photos load. */
  loadingLabel?: TText;

  /** Each card's shape, width to height. */
  imageAspectRatio?: TAspectRatio;
  /** Card width, 96–240 (240 since 2026-10-08: the Add to Bag sheet's tall photos, the next one peeking in). */
  cardWidth?: TNumber;
  /**
   * Where the photos sit when there are too few to fill the strip's width: at its left, or centred
   * (2026-10-16). More photos than fit scroll from the left either way. Default left.
   */
  align?: TEnum<"left" | "center">;
  /**
   * A dot per photo under the strip, the photo at the strip's start marked (the last one once the strip
   * is scrolled to its end); with it, a swipe stops on a photo. At most 10 dots: with more photos, ten
   * round the marked one (ENG-948). Off by default.
   */
  showDots?: TBoolean;
  /** Card corner radius, 0–24. */
  cardRadius?: TNumber;
  /** Behind each photo while it loads, and the plain cards. Default: soft grey, #F1F1F1. */
  imageBackgroundColor?: TColor;
  /** Padding and margin. Default: 16 above and at the sides. */
  spacing?: TSpacing;

  /** The full-screen photo gallery's thumbnail bar. */
  showZoomThumbnails?: TBoolean;
  /** The full-screen photo gallery's "2 / 7". */
  showZoomCounter?: TBoolean;
  /** The full-screen photo gallery's thumbnail size, 40–80. */
  zoomThumbnailSize?: TNumber;
  /** How far a photo zooms in, 2–6×. */
  maxZoom?: TNumber;
  /** Behind the full-screen photo gallery. Default: black, #000000. */
  zoomBackgroundColor?: TColor;
  /** The full-screen photo gallery's outline round the thumbnail on screen. Default: the theme's primary. */
  zoomActiveThumbnailColor?: TColor;
  /** For screen readers, the full-screen photo gallery's close button. */
  zoomCloseLabel?: TText;
  /** The word for a photo in the full-screen gallery: `{photo}` in `zoomPhotoNumberLabel` ("Photo"). */
  zoomPhotoLabel?: TText;
  /**
   * Read to a screen reader for a photo without alt text in the full-screen gallery, and for each
   * thumbnail: `{photo}` becomes `zoomPhotoLabel`, `{number}` which photo, `{count}` how many ("Photo 2 of 7").
   */
  zoomPhotoNumberLabel?: TText;
}

const DEFAULTS = {
  photoLabel: "Photo {number} of {count}",
  // The product page's slider says "{altText}, tap to zoom": here every photo has a name to put first.
  tapToZoomLabel: "{name}, tap to zoom",
  loadingLabel: "Loading photos",
};

/** How many plain cards hold the strip's place while it loads. */
const LOADING_CARDS = 3;
/**
 * At most this many dots (ENG-948, decided 2026-10-22, Head of Engineering: "up to 10 dots, sliding"):
 * a product with 14 photos drew 14, which could run past a narrow sheet.
 */
const MOST_DOTS = 10;

/**
 * Where the window of dots starts: every dot up to ten; past that, ten, and the marked dot moves along
 * them while the window stays put. The window slides only to keep the marked dot off an end dot with
 * more photos past it, so there is always one more dot ahead to go to (ENG-948, 2026-10-22: the window
 * slid on every swipe with the marked dot held in its middle, so the dot never seemed to move;
 * Instagram's dots, from the ticket's recording). The end dot of a window with more photos past it is
 * drawn smaller, a sign there are more.
 */
function dotWindowStart(count: number, marked: number, previousStart: number): number {
  if (count <= MOST_DOTS) return 0;
  let start = previousStart;
  if (marked > start + MOST_DOTS - 2) start = marked - (MOST_DOTS - 2);
  if (marked < start + 1) start = marked - 1;
  return Math.min(count - MOST_DOTS, Math.max(0, start));
}

/** Between two cards. */
const CARD_GAP = 10;

/**
 * A shape as width ÷ height, from the dashboard's aspect-ratio control: "W:H" (its presets, or a custom
 * ratio such as "31:20"), from 1:2 to 3:1. Anything else is null, so the caller keeps its default.
 */
function aspectOf(value: unknown): number | null {
  const [width, height] = String(value ?? "").split(":").map(Number);
  const ratio = width / height;
  return width > 0 && height > 0 && ratio >= 0.5 && ratio <= 3 ? ratio : null;
}

/** The cards' photos, as the tile asks Shopify for them: up to 160 pt wide at 3×. */
const CARD_PIXELS = 480;
/** The full-screen gallery's photo to zoom into: Shopify never upscales, so this is the original wherever that is smaller. */
const ZOOM_PIXELS = 2048;
/** The full-screen gallery's thumbnail bar: up to 80 pt at 3×. */
const ZOOM_THUMBNAIL_PIXELS = 240;

/** A photo's size in px, or null for one that isn't a size. */
const sizeOf = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

/**
 * The strip's photos and the same photos for its full-screen gallery, from the product's gallery: its
 * stills (`kind: "image"` with a photo), in order. Each card loads a 480 px copy; the gallery's photo
 * grows out of that copy, already in memory, loads a 2048 px copy to zoom into, and has a 240 px
 * thumbnail. Anything else (a video, a 3D model, an item that isn't one) is left out.
 */
function photosOf(media: TList<ProductMedia> | null | undefined): { photos: StripPhoto[]; zoomPhotos: ZoomPhoto[] } {
  const stills = (Array.isArray(media) ? media : []).flatMap((item: ProductMedia | null | undefined) =>
    item?.kind === "image" && typeof item.id === "string" && typeof item.posterUrl === "string" && item.posterUrl
      ? [{ item, posterUrl: item.posterUrl, cardUrl: sizedImageUrl(item.posterUrl, CARD_PIXELS) ?? item.posterUrl }]
      : [],
  );
  const altOf = (item: ProductMedia) => (typeof item.alt === "string" ? item.alt : null);
  return {
    photos: stills.map(({ item, cardUrl }) => ({ id: item.id, url: cardUrl, alt: altOf(item) })),
    zoomPhotos: stills.map(({ item, posterUrl, cardUrl }) => ({
      id: item.id,
      previewUrl: cardUrl,
      url: sizedImageUrl(posterUrl, ZOOM_PIXELS) ?? posterUrl,
      thumbUrl: sizedImageUrl(posterUrl, ZOOM_THUMBNAIL_PIXELS) ?? posterUrl,
      width: sizeOf(item.width),
      height: sizeOf(item.height),
      alt: altOf(item),
    })),
  };
}

const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingLeft: 16 };

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

type CardLook = { width: number; height: number; borderRadius: number; backgroundColor: string };

/**
 * One card: a button that opens the full-screen gallery on its photo, handing over its own view to be
 * measured (the photo grows out of it). `hidden` while its photo is in the gallery, so it looks lifted
 * out of the strip.
 */
function StripCard({
  photo,
  look,
  name,
  hidden,
  onOpen,
}: {
  photo: StripPhoto;
  look: CardLook;
  /** What a screen reader says for the card. */
  name: string;
  hidden: boolean;
  onOpen: (cardView: HostInstance | null) => void;
}) {
  const cardRef = useRef<HostInstance>(null);
  return (
    <Pressable
      ref={cardRef}
      accessibilityRole="imagebutton"
      accessibilityLabel={name}
      onPress={() => onOpen(cardRef.current)}
      style={[{ width: look.width, height: look.height, borderRadius: look.borderRadius }, hidden && styles.hidden]}
    >
      <Image source={{ uri: photo.url }} style={look} resizeMode="cover" transition={0} />
    </Pressable>
  );
}

/**
 * The product's photos as a row of portrait cards that scrolls sideways (the product sheet, on the
 * variant page since 2026-10-05). A row of cards rather than a full-width pager: inside a
 * sheet a pager fills it by itself and pushes the options and the bottom bar out of sight.
 *
 * A tap on a photo opens the full-screen photo gallery on it (2026-10-05, Head of Engineering: "I should
 * be able to open photo in zoom mode similar to slider in PDP"): swipe, pinch and double-tap zoom, a
 * thumbnail bar, pull down to close. The gallery is part of this tile (§6.2 rule 13): `ZoomGallery.native.tsx`,
 * `ZoomGallery.tsx` on web and `shared.ts`, copied from `ProductMediaSlider01` (a tile never imports
 * another, rule 5; a fix to one must be made to both). The photo grows out of its card and shrinks back
 * into its own card: while the gallery is open the strip follows it underneath, keeping the card of the
 * photo on screen in view and blank, and hands the gallery that card's box to close into.
 *
 * It takes the product's gallery as sdk-shopify gives it and picks the photos and their sizes itself:
 * the strip and the gallery show the same stills, so every card opens the gallery.
 */
export default function ProductPhotoStrip01({
  media,
  pickedIndex,
  pickCount = 0,
  loading = false,
  zoomEnabled = true,
  topInset,
  bottomInset,
  photoLabel = DEFAULTS.photoLabel,
  tapToZoomLabel = DEFAULTS.tapToZoomLabel,
  loadingLabel = DEFAULTS.loadingLabel,
  imageAspectRatio,
  cardWidth,
  align = "left",
  cardRadius,
  imageBackgroundColor,
  spacing,
  showDots = false,
  showZoomThumbnails,
  showZoomCounter,
  zoomThumbnailSize,
  maxZoom,
  zoomBackgroundColor,
  zoomActiveThumbnailColor,
  zoomCloseLabel,
  zoomPhotoLabel,
  zoomPhotoNumberLabel,
}: ProductPhotoStrip01Props) {
  const { getThemeValue } = useTheme();
  const { photos, zoomPhotos } = useMemo(() => photosOf(media), [media]);
  // The full-screen gallery: the photo it opened on and the box its photo grows out of and closes into
  // (null while it is closed), and the card drawn blank while its photo is in the gallery.
  const [zoomedPhoto, setZoomedPhoto] = useState<{ id: string; origin: Rect | null } | null>(null);
  const [liftedPhotoId, setLiftedPhotoId] = useState<string | null>(null);
  // The photo the dots mark: the one at the strip's start, or the last once the strip is at its end.
  const [markedPhoto, setMarkedPhoto] = useState(0);
  // Where the window of dots started at the last render: it moves only when the marked dot reaches its edge.
  const [dotsStart, setDotsStart] = useState(0);
  const listRef = useRef<FlatList<StripPhoto>>(null);
  // How far the strip has scrolled, how wide it is, and where its first card sits when unscrolled
  // (window coordinates, worked out from the tapped card). With the cards' fixed size and gap, they say
  // where any card is on screen.
  const scrolledBy = useRef(0);
  const stripWidth = useRef(0);
  const firstCardStart = useRef<{ x: number; y: number } | null>(null);

  // The gallery's thumbnails are small: fetched once it is enabled, so its thumbnail bar is ready when a
  // photo opens.
  useEffect(() => {
    if (!zoomEnabled) return;
    for (const photo of zoomPhotos) if (photo.thumbUrl) void Image.prefetch(photo.thumbUrl);
  }, [zoomEnabled, zoomPhotos]);

  // A variant picked: its photo's card to the strip's start, as the product page's gallery moves to its
  // photo (2026-10-27, Sahil: the variant page's photos stayed put). On the count, not the index, so the
  // same variant picked again brings its photo back too. Set below, once the cards' size is known.
  const showPickedPhoto = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (pickCount) showPickedPhoto.current();
  }, [pickCount]);

  const showLoading = loading && photos.length === 0;
  if (photos.length === 0 && !showLoading) return null;
  const firstDot = dotWindowStart(photos.length, markedPhoto, dotsStart);
  if (firstDot !== dotsStart) setDotsStart(firstDot);
  const dotWindow = { first: firstDot, last: Math.min(photos.length, firstDot + MOST_DOTS) - 1 };

  const width = clamp(cardWidth, 96, 240, 135);
  const look: CardLook = {
    width,
    height: Math.round(width / (aspectOf(imageAspectRatio) ?? 3 / 4)),
    borderRadius: clamp(cardRadius, 0, 24, 12),
    backgroundColor: getThemeValue(imageBackgroundColor, "#F1F1F1"),
  };
  /** From one card's left edge to the next one's. */
  const cardStep = look.width + CARD_GAP;
  // Too few photos to fill the strip sit centred when the PM asks; the row is then as wide as the strip.
  const rowStyle = align === "center" ? [styles.row, styles.centred] : styles.row;
  /** How far the strip can scroll: its last card's right edge against the strip's. */
  const furthestScroll = () => Math.max(0, photos.length * cardStep - CARD_GAP - stripWidth.current);
  const labelTemplate = photoLabel || DEFAULTS.photoLabel;
  const tapToZoomTemplate = tapToZoomLabel || DEFAULTS.tapToZoomLabel;
  const nameOf = (photo: StripPhoto, index: number) =>
    photo.alt?.trim() ||
    labelTemplate.split("{number}").join(String(index + 1)).split("{count}").join(String(photos.length));

  // The strip shows stills only, so the picked photo is found by its id, not its place in `media`.
  showPickedPhoto.current = () => {
    const pickedId = pickedIndex == null ? undefined : media?.[pickedIndex]?.id;
    const index = pickedId ? photos.findIndex((photo) => photo.id === pickedId) : -1;
    if (index < 0) return;
    // At the start, or as far as the strip scrolls for its last photos.
    scrolledBy.current = Math.min(furthestScroll(), index * cardStep);
    listRef.current?.scrollToOffset({ offset: scrolledBy.current, animated: true });
  };

  /** Where card `index` is on screen now, in window coordinates; null before any card was measured. */
  const cardBoxAt = (index: number): Rect | null => {
    const start = firstCardStart.current;
    if (!start) return null;
    return { x: start.x + index * cardStep - scrolledBy.current, y: start.y, width: look.width, height: look.height };
  };

  // A tap on a card: measure it, for the photo to grow out of, then open the gallery on its photo.
  const openZoom = (photo: StripPhoto, index: number, cardView: HostInstance | null) => {
    if (!cardView) {
      setZoomedPhoto({ id: photo.id, origin: null });
      return;
    }
    cardView.measureInWindow((x, y, measuredWidth, measuredHeight) => {
      firstCardStart.current = { x: x - index * cardStep + scrolledBy.current, y };
      setZoomedPhoto({ id: photo.id, origin: { x, y, width: measuredWidth, height: measuredHeight } });
    });
  };

  // The gallery moved to another photo: bring that photo's card into view under the gallery (a pull
  // down shows the strip through it), blank, and hand the gallery the card's box, so the photo closes
  // into its own card.
  const followGallery = (photoId: string) => {
    const index = photos.findIndex((photo) => photo.id === photoId);
    if (index < 0) {
      // A photo the strip doesn't show: it fades on close.
      setLiftedPhotoId(null);
      setZoomedPhoto((open) => (open ? { ...open, origin: null } : open));
      return;
    }
    const cardLeft = index * cardStep - scrolledBy.current;
    const outOfView = cardLeft < 0 || cardLeft + look.width > stripWidth.current;
    if (stripWidth.current > 0 && outOfView) {
      // Centred, or against an end where the strip can't scroll that far.
      scrolledBy.current = Math.min(furthestScroll(), Math.max(0, index * cardStep - (stripWidth.current - look.width) / 2));
      listRef.current?.scrollToOffset({ offset: scrolledBy.current, animated: false });
    }
    const cardBox = cardBoxAt(index);
    setLiftedPhotoId(photoId);
    setZoomedPhoto((open) => (open ? { ...open, origin: cardBox } : open));
  };

  // The gallery started closing on this photo: its card stays blank until the photo lands in it.
  const onZoomClose = (photoId: string) => setLiftedPhotoId(photoId);

  // The photo has landed: the gallery goes and the card shows again.
  const onZoomClosed = () => {
    setZoomedPhoto(null);
    setLiftedPhotoId(null);
  };

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {showLoading ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={loadingLabel || DEFAULTS.loadingLabel}
          style={rowStyle}
        >
          {Array.from({ length: LOADING_CARDS }, (_, index) => (
            <View key={index} style={look} />
          ))}
        </View>
      ) : (
        <FlatList
          ref={listRef}
          horizontal
          data={photos}
          keyExtractor={(photo) => photo.id}
          extraData={liftedPhotoId}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={rowStyle}
          initialNumToRender={4}
          windowSize={3}
          onLayout={(event) => {
            stripWidth.current = event.nativeEvent.layout.width;
          }}
          onScroll={(event) => {
            const scrolled = event.nativeEvent.contentOffset.x;
            scrolledBy.current = scrolled;
            if (!showDots) return;
            // The photo at the start, as the strip moves. The strip can't scroll its last photos to the
            // start, so at its end the last one is marked: with only the start's photo, the last dot was
            // never reached (2026-10-16, three photos in a 390 pt sheet stopped on the second).
            const atEnd = stripWidth.current > 0 && scrolled >= furthestScroll() - 1;
            const atStart = Math.min(photos.length - 1, Math.max(0, Math.round(scrolled / cardStep)));
            setMarkedPhoto(atEnd ? photos.length - 1 : atStart);
          }}
          scrollEventThrottle={16}
          // With dots, a swipe stops on a photo.
          snapToInterval={showDots ? cardStep : undefined}
          decelerationRate={showDots ? "fast" : "normal"}
          renderItem={({ item, index }) => (
            <StripCard
              photo={item}
              look={look}
              name={tapToZoomTemplate.split("{name}").join(nameOf(item, index))}
              hidden={item.id === liftedPhotoId}
              onOpen={(cardView) => openZoom(item, index, cardView)}
            />
          )}
        />
      )}
      {showDots && !showLoading && photos.length > 1 ? (
        <View pointerEvents="none" style={styles.dots}>
          {photos.slice(dotWindow.first, dotWindow.last + 1).map((photo, offset) => {
            const index = dotWindow.first + offset;
            const morePastIt = (index === dotWindow.first && index > 0) || (index === dotWindow.last && index < photos.length - 1);
            return (
              <View
                key={photo.id}
                testID="strip-dot"
                style={[
                  styles.dot,
                  morePastIt && styles.dotAtEdge,
                  { backgroundColor: index === markedPhoto ? getThemeValue("colors.onBackground") : "#D4D4D4" },
                ]}
              />
            );
          })}
        </View>
      ) : null}

      {/* Over the whole screen (a Modal of its own), above the sheet this strip sits in. */}
      {zoomEnabled && !!zoomedPhoto && (
        <ZoomGallery
          photos={zoomPhotos}
          openId={zoomedPhoto.id}
          origin={zoomedPhoto.origin}
          topInset={topInset}
          bottomInset={bottomInset}
          onLifted={() => setLiftedPhotoId(zoomedPhoto.id)}
          onPhotoChange={followGallery}
          onClose={onZoomClose}
          onClosed={onZoomClosed}
          showThumbnails={showZoomThumbnails}
          showCounter={showZoomCounter}
          thumbnailSize={zoomThumbnailSize}
          maxZoom={maxZoom}
          backgroundColor={zoomBackgroundColor}
          activeThumbnailColor={zoomActiveThumbnailColor}
          // An emptied label goes over as unset, so the gallery's own word comes back (§6.2 rule 9).
          closeLabel={zoomCloseLabel || undefined}
          photoLabel={zoomPhotoLabel || undefined}
          photoNumberLabel={zoomPhotoNumberLabel || undefined}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: CARD_GAP },
  centred: { flexGrow: 1, justifyContent: "center" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, paddingTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  // The end dot with more photos past it: smaller, centred on the line of dots.
  dotAtEdge: { width: 4, height: 4, borderRadius: 2, alignSelf: "center" },
  hidden: { opacity: 0 },
});
