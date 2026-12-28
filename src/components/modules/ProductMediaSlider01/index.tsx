import { Ionicons } from "@expo/vector-icons";
import { sizedImageUrl, type ProductMedia } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TEnum, TImage, TNumber, TSpacing, TText } from "@tiledev/types";
import { Image } from "@tiledev/react-native-performant-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  FlatList,
  I18nManager,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
  type HostInstance,
  type ScrollViewInstance,
} from "react-native";
import { useTheme } from "@/core/providers";
import FramedGallery from "./FramedGallery";
import { DEFAULTS as ZOOM_DEFAULTS, clamp, thumbOffset, type ZoomPhoto } from "./shared";
import ZoomGallery from "./ZoomGallery";

type IconName = keyof typeof Ionicons.glyphMap;

const MUTE_SIZE = 40;
const CONTROL_SIZE = 48;
const DOT_SIZE = 8;
const DOT_GAP = 6;
const PILL_HEIGHT = 32;
const VISIBLE_DOTS = 7;
/** Plain dots (no pill): each dot's size, and the active one's. */
const PLAIN_DOT_SIZE = 7;
const PLAIN_ACTIVE_DOT_SIZE = 8;
/** The thumbnails under the photos (`showThumbnails`), and the arrows over them (`showArrows`). */
const STRIP_THUMB_SIZE = 72;
const STRIP_PADDING = 10;
const ARROW_SIZE = 44;
/** Each photo shape's width over its height. */
/**
 * A shape as width ÷ height, from the dashboard's aspect-ratio control: "W:H" (its presets, or a custom
 * ratio such as "31:20"), from 1:2 to 3:1. Anything else is null, so the caller keeps its default.
 */
function aspectOf(value: unknown): number | null {
  const [width, height] = String(value ?? "").split(":").map(Number);
  const ratio = width / height;
  return width > 0 && height > 0 && ratio >= 0.5 && ratio <= 3 ? ratio : null;
}
/** Behind the share and favourite icons, unless the PM sets a colour: white at 80%. */
const ACTION_BUTTON_WASH = "rgba(255,255,255,0.8)";
/** The badge at the photo's top left: its width, and its shape (width over height). */
const BADGE_WIDTH = 160;
const BADGE_ASPECT = 3.55;
/** The caption's colour over a playing video, unless the PM sets one. */
const CAPTION_OVER_VIDEO = "rgba(255,255,255,0.85)";
/**
 * A jump past the next photo (a variant picked, a dot tapped) cross-fades: the new photo is in place at once,
 * under the old one, which fades away, slowing as it goes (ENG-957, decided 2026-10-22, Head of Engineering:
 * "Cross-fade, 250ms"; the plain jump was "very fast", and rolling through the photos between showed grey).
 */
const CROSS_FADE_MS = 250;
/** The gallery's own spacing: none, so the line under the photos sits right under them. */
const NO_SPACING: TSpacing = {};
const CAPTION_BELOW_SPACING: TSpacing = { paddingTop: 4, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 };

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
/** The full-screen gallery's photo to zoom into: Shopify never upscales, so this is the original wherever that is smaller. */
const ZOOM_PIXELS = 2048;
/** The full-screen gallery's thumbnail bar: up to 80 pt at 3×. */
const ZOOM_THUMBNAIL_PIXELS = 240;

/** Where the page's gallery sits on screen, in window coordinates: the box a zoomed photo grows out of. */
export interface MediaFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ProductMediaSlider01Props {
  llPath?: string;
  /**
   * Images and videos: sdk-shopify's `ProductMedia`, in its order, videos first (`useProductPage().media.items`).
   * Its stills (`kind: "image"` with a photo) are also the full-screen photo gallery's: while there is one,
   * a tap on a still or the zoom control opens the gallery on that photo.
   */
  media?: ProductMedia[];
  /** Slide to open on. The screen derives it from the `playVideo` route param. */
  initialIndex?: TNumber;
  /**
   * The slide showing the variant the shopper just picked (sdk-shopify's `selection.mediaIndex`); null
   * when it has no photo in the gallery. The gallery moves there, animated, on each new `pickCount`.
   */
  pickedIndex?: number | null;
  /**
   * How many times the shopper has picked a variant (sdk-shopify's `selection.pickCount`). Each new count
   * moves the gallery to `pickedIndex`, the same variant again included; 0, the page's opening, moves
   * nothing (decided 2026-10-12, Head of Engineering: "On every pick").
   */
  pickCount?: number;
  /**
   * An image already on the device (the card that was tapped), drawn under the opening slide until
   * its own image arrives, so the gallery is never an empty frame.
   */
  placeholderUrl?: string | null;
  /** Video players start only once this is true. The screen sets it after the first paint. */
  playVideos?: boolean;
  /**
   * The full-screen gallery is mounted only while a photo is open, and never before this is true. The
   * screen sets it once the page has finished opening; a photo tapped before then opens at that point.
   * Its thumbnails, then the page's own photos, are fetched once it is true.
   */
  zoomEnabled?: boolean;
  /** Safe-area insets for the full-screen gallery's controls and thumbnail bar; the screen passes them. */
  topInset?: number;
  bottomInset?: number;
  /** Shares the product. The share button shows only while this is passed (and `showShareButton` is on). */
  onShare?: () => void;
  /** Whether the product is a favourite: the favourite button's icon and words. */
  isFavorite?: boolean;
  /** Omitted where there is nothing to favourite, rather than an inert star. */
  onToggleFavorite?: () => void;
  /**
   * Whether the badge applies to this product, such as one in early access: the screen decides. It shows
   * only while this is true and `showBadge` is on. Default: false.
   */
  badgeVisible?: boolean;
  /** How much the variant on the page saves, in whole percent. The saving badge shows only above 0. */
  salePercent?: number | null;
  /** The saving badge's place from the photo's top; lower where the page pins buttons over the photo. Default: 12. */
  saleBadgeTop?: number;

  playVideosLabel?: TText;
  /** Caption of a playing video. */
  videoCaption?: TText;
  showVideoCaption?: TBoolean;
  /**
   * Where the caption sits: `overlay` (the default), over the playing video's foot; `below`, on the page
   * under the frame. Below, its line is kept under the gallery whenever the gallery has a video the app
   * can play, and the words show only while that video does, so the page doesn't move as the shopper swipes.
   */
  videoCaptionPlacement?: TEnum<"overlay" | "below">;
  /** The caption's colour. Default: white at 85%, rgba(255,255,255,0.85), over the video; grey, #707070, below it. */
  videoCaptionColor?: TColor;
  /** Padding and margin of the caption's line below the video. Default: 4 above, 8 below, 16 at the sides. */
  videoCaptionSpacing?: TSpacing;
  showDots?: TBoolean;
  /** A row of thumbnails under the photos; a tap shows that one. With more than one item. Default: off. */
  showThumbnails?: TBoolean;
  /** Round arrows at the photo's sides, to the one before and the one after. Default: off. */
  showArrows?: TBoolean;
  /** The saving on the photo while the page passes a `salePercent`. Default: off. */
  showSaleBadge?: TBoolean;
  /** `{percent}` becomes the saving. Default: "-{percent}%". */
  saleBadgeLabel?: TText;
  /** Default: red, #E53935. */
  saleBadgeColor?: TColor;
  /** Default: white, #FFFFFF. */
  saleBadgeTextColor?: TColor;
  /** The saving badge's corners, 0–20. Default: 20. */
  saleBadgeRadius?: TNumber;
  showPlayVideosPill?: TBoolean;
  showVideoControls?: TBoolean;
  showZoomButton?: TBoolean;
  /** The 2pt rule under the media, which the page's text sits on. */
  showDivider?: TBoolean;
  /**
   * Padding and margin of the gallery. The bottom padding is the room between the photos (and the
   * caption below them) and the rule under them. Default: none.
   */
  spacing?: TSpacing;
  /**
   * The photos' shape, width to height: `1:1` (the default, square), or the portrait `4:5` or `3:4`. The
   * loading box and an empty gallery take the same shape, so nothing moves when the photos arrive.
   */
  aspectRatio?: TAspectRatio;
  /** How a photo fills its shape: `cover` (the default) fills it, cropping the edges; `contain` shows it whole. */
  imageFit?: TEnum<"cover" | "contain">;
  /**
   * How the dots are drawn: `pill` (the default), on a rounded bar in `controlBackgroundColor`; `plain`,
   * the dots alone, 16 above the photo's foot, a little smaller (7, and 8 for the one on screen).
   */
  dotsStyle?: TEnum<"pill" | "plain">;
  /** A share button at the photo's top right. Default: off. */
  showShareButton?: TBoolean;
  /** A favourite button at the photo's top right, under the share button when both show. Default: off. */
  showFavoriteButton?: TBoolean;
  /** The circle behind the share and favourite icons. Default: white at 80%, rgba(255,255,255,0.8). */
  actionButtonColor?: TColor;
  /** The share and favourite icons. Default: the theme's onBackground. */
  actionIconColor?: TColor;
  /** The share and favourite buttons' size, 32–56. Default: 44. */
  actionButtonSize?: TNumber;
  /** The favourite button's icon on a favourite. An Ionicons name; a name Ionicons doesn't have draws the default. */
  favoriteSavedIcon?: TText;
  /** The favourite button's icon on a product that isn't a favourite yet. An Ionicons name, as above. */
  favoriteNotSavedIcon?: TText;
  /** A badge at the photo's top left, shown while the screen passes `badgeVisible`. Default: off. */
  showBadge?: TBoolean;
  /** The badge's words. Default: none, the icon alone. */
  badgeLabel?: TText;
  /**
   * A picture drawn behind the badge's icon and words (an https:// address, or a `data:image/…` one).
   * Default: none, and the badge is a pill in `badgeColor`.
   */
  badgeImage?: TImage;
  /** The pill behind the badge without a picture. Default: the theme's primary. */
  badgeColor?: TColor;
  /** The badge's icon and words. Default: the theme's onPrimary. */
  badgeTextColor?: TColor;
  /** The badge's icon. An Ionicons name; a name Ionicons doesn't have draws the default. */
  badgeIcon?: TText;

  /** Behind a photo while it loads, and the empty gallery. Default: soft grey, #F1F1F1. */
  imageBackgroundColor?: TColor;
  /** The 2pt rule under the media. Default: light grey, #E2E2E2. */
  dividerColor?: TColor;
  /** Behind a video. Default: white, #FFFFFF. */
  videoBackgroundColor?: TColor;
  /** The dot of the item on screen. Default: the theme's primary. */
  activeDotColor?: TColor;
  /** The other dots. Default: mid grey, #B8B8B8. */
  inactiveDotColor?: TColor;
  /** The slider's own buttons (zoom, a video's controls), the dots' pill and Play Videos' pill. Default: white, #FFFFFF. */
  controlBackgroundColor?: TColor;
  /** The slider's own buttons' outline. Default: a lighter grey, #ECECEC. */
  controlBorderColor?: TColor;
  /** The slider's own buttons' icons. Default: the theme's onBackground. */
  controlIconColor?: TColor;
  /** Play Videos' words and icon. Default: the theme's primary. */
  accentColor?: TColor;

  zoomLabel?: TText;
  /** For screen readers, a photo without alt text that zooms when tapped. */
  tapToZoomLabel?: TText;
  /** For screen readers, a photo with alt text that zooms when tapped: `{altText}` becomes its alt text. */
  tapToZoomWithAltTextLabel?: TText;
  /** For screen readers, each dot: `{number}` becomes the item it goes to. */
  goToMediaLabel?: TText;
  muteLabel?: TText;
  unmuteLabel?: TText;
  playLabel?: TText;
  pauseLabel?: TText;
  fullscreenLabel?: TText;
  shareLabel?: TText;
  addFavoriteLabel?: TText;
  removeFavoriteLabel?: TText;

  /** For screen readers, the arrows on the page and in the framed full-screen gallery. */
  previousLabel?: TText;
  nextLabel?: TText;

  /**
   * The full-screen photo gallery: `immersive` (the default), the photo over the whole screen, pulled down to
   * close; `framed`, on a plain page with the counter above, arrows beside and thumbnails under the photo.
   */
  zoomLayout?: TEnum<"immersive" | "framed">;
  /** The full-screen photo gallery's thumbnail bar. */
  showZoomThumbnails?: TBoolean;
  /** The full-screen photo gallery's "2 / 7". */
  showZoomCounter?: TBoolean;
  /** The full-screen photo gallery's thumbnail size, 40–80. */
  zoomThumbnailSize?: TNumber;
  /** How far a photo zooms in, 2–6×. */
  maxZoom?: TNumber;
  /** Behind the full-screen photo gallery. Default: black, #000000; framed, white, #FFFFFF. */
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
  playVideosLabel: "Play Videos",
  videoCaption: "Featured live",
  zoomLabel: "Zoom photo",
  tapToZoomLabel: "Tap to zoom",
  tapToZoomWithAltTextLabel: "{altText}, tap to zoom",
  goToMediaLabel: "Go to media {number}",
  muteLabel: "Mute",
  unmuteLabel: "Unmute",
  playLabel: "Play",
  pauseLabel: "Pause",
  fullscreenLabel: "Fullscreen",
  shareLabel: "Share",
  addFavoriteLabel: "Add to wishlist",
  removeFavoriteLabel: "Remove from wishlist",
  favoriteSavedIcon: "heart",
  favoriteNotSavedIcon: "heart-outline",
  badgeIcon: "star-outline",
} as const;

/** The PM's Ionicons name, or the default when the icon set has no icon by that name. */
function iconOrDefault(name: unknown, fallback: IconName): IconName {
  return typeof name === "string" && name in Ionicons.glyphMap ? (name as IconName) : fallback;
}

/** Words the PM set; an emptied field (or one that isn't words) falls back to the default. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value) || fallback;

/** Only an https:// address or a picture in the code can be drawn; anything else is no picture. */
function drawableAddress(imageUrl: unknown): string | null {
  if (typeof imageUrl !== "string") return null;
  const address = imageUrl.trim();
  return /^https:\/\//i.test(address) || /^data:image\//i.test(address) ? address : null;
}

const isVideoItem = (item: ProductMedia) => item.kind === "video" || item.kind === "external-video";

/** A video with a file the app can play. YouTube and Vimeo videos have only a poster here. */
const isPlayableVideo = (item: ProductMedia) => isVideoItem(item) && !!item.videoUrl;

function Control({
  name,
  onPress,
  label,
  size = CONTROL_SIZE,
  iconSize = size * 0.45,
  selected,
  colors,
  style,
}: {
  name: IconName;
  onPress: () => void;
  label: string;
  size?: number;
  iconSize?: number;
  /** For a control that is on or off (the favourite button): a screen reader hears which. */
  selected?: boolean;
  colors: { background: string; border: string; icon: string };
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.control,
        { width: size, height: size, backgroundColor: colors.background, borderColor: colors.border },
        pressed && styles.pressed,
        style,
      ]}
    >
      <Ionicons name={name} size={iconSize} color={colors.icon} />
    </Pressable>
  );
}

function ImageSlide({
  item,
  width,
  height,
  background,
  placeholderUrl,
  fit = "cover",
  fadeIn = false,
  hidden = false,
  onPress,
  tapToZoomLabel,
}: {
  item: ProductMedia;
  width: number;
  height: number;
  background: string;
  placeholderUrl?: string | null;
  fit?: "cover" | "contain";
  /** Fades the photo in as it arrives, rather than popping in over the grey (every slide but the opening one). */
  fadeIn?: boolean;
  hidden?: boolean;
  onPress?: () => void;
  /** What a screen reader says for the photo when a tap zooms it. */
  tapToZoomLabel: string;
}) {
  const box = { width, height };
  // The card's image, still in memory under its URL: drawn natively in the same frame as the view,
  // until this slide's own image replaces it.
  const placeholder = placeholderUrl && placeholderUrl !== item.posterUrl ? { memoryCacheKey: placeholderUrl } : undefined;
  const image = (
    <View style={[box, { backgroundColor: background }, hidden && styles.hidden]}>
      {!!item.posterUrl && (
        <Image
          source={{ uri: item.posterUrl }}
          accessibilityLabel={item.alt ?? undefined}
          style={box}
          resizeMode={fit}
          placeholder={placeholder}
          transition={placeholder ? 120 : fadeIn ? 150 : 0}
        />
      )}
    </View>
  );
  if (!onPress || !item.posterUrl) return image;
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={tapToZoomLabel}
      onPress={onPress}
    >
      {image}
    </Pressable>
  );
}

function VideoSlide({
  item,
  width,
  height,
  muted,
  isActive,
  paused,
  fullscreen,
  viewRef,
  onFullscreenChange,
  background,
}: {
  item: ProductMedia;
  width: number;
  height: number;
  muted: boolean;
  isActive: boolean;
  paused: boolean;
  fullscreen: boolean;
  viewRef: React.RefObject<VideoView | null>;
  onFullscreenChange: (value: boolean) => void;
  background: string;
}) {
  const player = useVideoPlayer(item.videoUrl ?? "", (instance) => {
    instance.loop = true;
    instance.muted = muted;
  });

  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  // Only the visible slide plays; otherwise every off-screen video would run at once.
  useEffect(() => {
    if (isActive && !paused) player.play();
    else player.pause();
  }, [player, isActive, paused]);

  return (
    // The test id names the app's own video area, the same on iOS and Android (each phone's player view
    // reads differently to a screen reader and to tests).
    <View testID="product-video" style={{ width, height, backgroundColor: background }}>
      <VideoView
        ref={isActive ? viewRef : undefined}
        player={player}
        style={{ width, height }}
        contentFit="contain"
        // Native controls only in fullscreen: inline they duplicate the overlay controls.
        nativeControls={fullscreen}
        onFullscreenEnter={() => onFullscreenChange(true)}
        onFullscreenExit={() => onFullscreenChange(false)}
      />
    </View>
  );
}

function MediaDots({
  count,
  activeIndex,
  onSelect,
  activeColor,
  inactiveColor,
  background,
  plain,
  goToMediaLabel,
}: {
  count: number;
  activeIndex: number;
  onSelect: (index: number) => void;
  activeColor: string;
  inactiveColor: string;
  background: string;
  /** The dots alone, smaller and lower, with no pill behind them. */
  plain: boolean;
  /** `{number}` becomes the item a dot goes to. */
  goToMediaLabel: string;
}) {
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const dotSize = plain ? PLAIN_DOT_SIZE : DOT_SIZE;
  const activeDotSize = plain ? PLAIN_ACTIVE_DOT_SIZE : DOT_SIZE + 2;
  const stride = dotSize + DOT_GAP;
  const width = Math.min(count, VISIBLE_DOTS) * stride + 12;

  // The row keeps the active dot in view once there are more than seven.
  useEffect(() => {
    const target = Math.max(0, (activeIndex - Math.floor(VISIBLE_DOTS / 2)) * stride);
    scrollRef.current?.scrollTo({ x: target, animated: true });
  }, [activeIndex, stride]);

  if (count <= 1) return null;
  return (
    <View pointerEvents="box-none" style={[styles.dotsWrap, plain && styles.dotsWrapPlain]}>
      <View style={plain ? [styles.dotsPlain, { width }] : [styles.dotsPill, { width, backgroundColor: background }]}>
        <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dotsRow}>
          {Array.from({ length: count }).map((_, index) => {
            const active = index === activeIndex;
            const size = active ? activeDotSize : dotSize;
            return (
              <Pressable
                key={index}
                accessibilityRole="button"
                accessibilityLabel={goToMediaLabel.split("{number}").join(String(index + 1))}
                accessibilityState={{ selected: active }}
                hitSlop={6}
                onPress={() => onSelect(index)}
                style={{
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  marginHorizontal: DOT_GAP / 2,
                  backgroundColor: active ? activeColor : inactiveColor,
                }}
              />
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

/** The row under the photos: the one on screen is outlined and kept in the middle, whichever way it changed. */
function Thumbnails({
  media,
  activeIndex,
  width,
  activeColor,
  label,
  onSelect,
}: {
  media: ProductMedia[];
  activeIndex: number;
  width: number;
  activeColor: string;
  /** `{number}` becomes the item a thumbnail goes to. */
  label: string;
  onSelect: (index: number) => void;
}) {
  const row = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    row.current?.scrollTo({ x: thumbOffset(activeIndex, STRIP_THUMB_SIZE, STRIP_PADDING, width), animated: true });
  }, [activeIndex, width]);
  return (
    <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripRow}>
      {media.map((item, index) => {
        const active = index === activeIndex;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={label.split("{number}").join(String(index + 1))}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(index)}
            style={[styles.stripThumb, active ? { borderWidth: 2, borderColor: activeColor } : styles.stripThumbIdle]}
          >
            {!!item.posterUrl && (
              <Image
                source={{ uri: sizedImageUrl(item.posterUrl, ZOOM_THUMBNAIL_PIXELS) ?? item.posterUrl }}
                accessible={false}
                style={styles.stripPhoto}
                resizeMode="cover"
                transition={0}
              />
            )}
            {isVideoItem(item) && (
              <View style={styles.stripPlay}>
                <Ionicons name="play" size={24} color="#FFFFFF" />
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** A photo's size in px, or null for one that isn't a size. */
const sizeOf = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

/**
 * The full-screen gallery's photos, from the page's media: its stills (`kind: "image"` with a photo), in
 * order. Each grows out of the page's own copy (`posterUrl`, already in memory), loads a 2048 px copy to
 * zoom into, and has a 240 px thumbnail. Anything else (a video, which stays on the page, a 3D model's
 * poster, an item that isn't one) is left out.
 */
function zoomPhotosOf(media: ProductMedia[]): ZoomPhoto[] {
  return (Array.isArray(media) ? media : []).flatMap((item: ProductMedia | null | undefined) =>
    item?.kind === "image" && typeof item.id === "string" && typeof item.posterUrl === "string" && item.posterUrl
      ? [
          {
            id: item.id,
            previewUrl: item.posterUrl,
            url: sizedImageUrl(item.posterUrl, ZOOM_PIXELS) ?? item.posterUrl,
            thumbUrl: sizedImageUrl(item.posterUrl, ZOOM_THUMBNAIL_PIXELS) ?? item.posterUrl,
            width: sizeOf(item.width),
            height: sizeOf(item.height),
            alt: typeof item.alt === "string" ? item.alt : null,
          },
        ]
      : [],
  );
}

/**
 * The PDP's media pager, square or portrait (`aspectRatio`): images and videos, dots (on a pill or
 * plain), a "Play Videos" shortcut while an image shows, mute / pause / fullscreen while a video does,
 * and a zoom control on stills. Optionally share and favourite buttons at its top right and a badge at
 * its top left, which scroll with the page.
 *
 * A tapped still (or the zoom control) opens the full-screen photo gallery, part of this tile
 * (`ZoomGallery.native.tsx`, `ZoomGallery.tsx` on web): the photo grows out of the page's frame and
 * shrinks back into it on close. The page's copy is hidden only once the flying copy has drawn, and the
 * pager moves to the photo the gallery closes on before it lands.
 *
 * It takes the product's media as sdk-shopify gives it, and builds the gallery's photos and their sizes
 * itself.
 *
 * Built to open fast: it lays out at the window width on its first render (no wait for onLayout),
 * draws the caller's `placeholderUrl` from memory as the opening slide's placeholder, renders one
 * slide up front, and creates video players only once `playVideos` is true.
 */
export default function ProductMediaSlider01({
  media = [],
  initialIndex = 0,
  pickedIndex,
  pickCount = 0,
  placeholderUrl,
  playVideos = true,
  zoomEnabled = true,
  topInset,
  bottomInset,
  onShare,
  isFavorite = false,
  onToggleFavorite,
  badgeVisible = false,
  salePercent,
  saleBadgeTop = 12,
  playVideosLabel = DEFAULTS.playVideosLabel,
  videoCaption = DEFAULTS.videoCaption,
  showVideoCaption = true,
  videoCaptionPlacement = "overlay",
  videoCaptionColor,
  videoCaptionSpacing,
  showDots = true,
  showThumbnails = false,
  showArrows = false,
  showSaleBadge = false,
  saleBadgeLabel = "-{percent}%",
  saleBadgeColor,
  saleBadgeTextColor,
  saleBadgeRadius,
  showPlayVideosPill = true,
  showVideoControls = true,
  showZoomButton = true,
  imageBackgroundColor,
  showDivider = true,
  spacing,
  aspectRatio = "1:1",
  imageFit,
  dotsStyle = "pill",
  showShareButton = false,
  showFavoriteButton = false,
  actionButtonColor,
  actionIconColor,
  actionButtonSize,
  favoriteSavedIcon,
  favoriteNotSavedIcon,
  showBadge = false,
  badgeLabel = "",
  badgeImage,
  badgeColor,
  badgeTextColor,
  badgeIcon,
  dividerColor,
  videoBackgroundColor,
  activeDotColor,
  inactiveDotColor,
  controlBackgroundColor,
  controlBorderColor,
  controlIconColor,
  accentColor,
  zoomLabel = DEFAULTS.zoomLabel,
  tapToZoomLabel = DEFAULTS.tapToZoomLabel,
  tapToZoomWithAltTextLabel = DEFAULTS.tapToZoomWithAltTextLabel,
  goToMediaLabel = DEFAULTS.goToMediaLabel,
  muteLabel = DEFAULTS.muteLabel,
  unmuteLabel = DEFAULTS.unmuteLabel,
  playLabel = DEFAULTS.playLabel,
  pauseLabel = DEFAULTS.pauseLabel,
  fullscreenLabel = DEFAULTS.fullscreenLabel,
  shareLabel,
  addFavoriteLabel,
  removeFavoriteLabel,
  previousLabel = ZOOM_DEFAULTS.previousLabel,
  nextLabel = ZOOM_DEFAULTS.nextLabel,
  zoomLayout = "immersive",
  showZoomThumbnails,
  showZoomCounter,
  zoomThumbnailSize,
  maxZoom,
  zoomBackgroundColor,
  zoomActiveThumbnailColor,
  zoomCloseLabel,
  zoomPhotoLabel,
  zoomPhotoNumberLabel,
}: ProductMediaSlider01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // A border on the slider's own box, below the frame the slides fill (and the caption and room under it).
  const divider = { borderBottomWidth: showDivider ? 2 : 0, borderBottomColor: getThemeValue(dividerColor, "#E2E2E2") };
  const root = [styles.root, spacingStyle(spacing, NO_SPACING), divider];
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width);
  // The frame's shape: anything but a shape the tile has (a bad publish included) is square, as before.
  const aspect = aspectOf(aspectRatio) ?? 1;
  const height = width / aspect;
  const opening = Math.min(Math.max(0, Math.round(Number(initialIndex) || 0)), Math.max(0, media.length - 1));
  const [activeIndex, setActiveIndex] = useState(opening);
  const [isMuted, setIsMuted] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // The full-screen gallery: the photo it is open on and the page's box it grows from (null when
  // closed), and the page photo drawn blank while a photo is in flight, so it looks lifted off the page.
  const [zoomedPhoto, setZoomedPhoto] = useState<{ id: string; origin: MediaFrame | null } | null>(null);
  const [liftedPhotoId, setLiftedPhotoId] = useState<string | null>(null);
  const frameRef = useRef<HostInstance>(null);
  const listRef = useRef<FlatList<ProductMedia>>(null);
  const videoViewRef = useRef<VideoView | null>(null);
  const zoomPhotos = useMemo(() => zoomPhotosOf(media), [media]);
  const canZoom = zoomPhotos.length > 0;

  // A different gallery (the full product replacing the preview) opens on its own index.
  useEffect(() => setActiveIndex(opening), [opening, media.length]);

  // The full-screen gallery's thumbnails are small: fetched once the page has finished opening, so
  // its thumbnail bar is ready when a photo opens.
  useEffect(() => {
    if (!zoomEnabled) return;
    for (const photo of zoomPhotos) if (photo.thumbUrl) void Image.prefetch(photo.thumbUrl);
  }, [zoomEnabled, zoomPhotos]);

  // The page's own photos, fetched once it has finished opening too, so a variant picked (or a dot tapped)
  // lands on a photo the phone already has. Before, the slide it landed on showed grey while its photo
  // downloaded (ENG-957, 2026-10-22). After the thumbnails, which are smaller and wanted first.
  useEffect(() => {
    if (!zoomEnabled) return;
    for (const item of media) if (!isVideoItem(item) && item.posterUrl) void Image.prefetch(item.posterUrl);
  }, [zoomEnabled, media]);

  // The active slide fills the frame, so the frame's box is the photo's: measured for the photo to grow
  // out of, its height too, as a portrait frame isn't square.
  const openZoom = useCallback((item: ProductMedia) => {
    const view = frameRef.current;
    if (!view) {
      setZoomedPhoto({ id: item.id, origin: null });
      return;
    }
    view.measureInWindow((x, y, frameWidth, frameHeight) => {
      setZoomedPhoto({ id: item.id, origin: { x, y, width: frameWidth, height: frameHeight } });
    });
  }, []);

  // The gallery started closing on this photo: be on it, without animating, with its page copy still
  // blank, before the photo lands back here.
  const onZoomClose = (photoId: string) => {
    const index = media.findIndex((item) => item.id === photoId);
    if (index >= 0) {
      listRef.current?.scrollToOffset({ offset: index * width, animated: false });
      setActiveIndex(index);
    }
    setLiftedPhotoId(photoId);
  };

  // The photo has landed: the gallery goes and the page's copy shows again.
  const onZoomClosed = () => {
    setZoomedPhoto(null);
    setLiftedPhotoId(null);
  };

  const colors = {
    lightBackground: getThemeValue(imageBackgroundColor, "#F1F1F1"),
    videoBackground: getThemeValue(videoBackgroundColor, "#FFFFFF"),
    activeDot: getThemeValue(activeDotColor, "colors.primary"),
    inactiveDot: getThemeValue(inactiveDotColor, "#B8B8B8"),
    controlButton: {
      background: getThemeValue(controlBackgroundColor, "#FFFFFF"),
      border: getThemeValue(controlBorderColor, "#ECECEC"),
      icon: getThemeValue(controlIconColor, "colors.onBackground"),
    },
    primary: getThemeValue(accentColor, "colors.primary"),
    arrow: {
      background: getThemeValue(controlBackgroundColor, "#FFFFFF"),
      border: getThemeValue(accentColor, "colors.primary"),
      icon: getThemeValue(controlIconColor, "colors.onBackground"),
    },
    actionButton: {
      background: getThemeValue(actionButtonColor, ACTION_BUTTON_WASH),
      border: "transparent",
      icon: getThemeValue(actionIconColor, "colors.onBackground"),
    },
    saleBadge: getThemeValue(saleBadgeColor, "#E53935"),
    saleBadgeText: getThemeValue(saleBadgeTextColor, "#FFFFFF"),
    badge: getThemeValue(badgeColor, "colors.primary"),
    badgeText: getThemeValue(badgeTextColor, "colors.onPrimary"),
  };

  // The share and favourite buttons, each only while the screen passes what it does ("yes" from a bad
  // publish isn't on). The favourite's names, icons and words are PdpOverlayControls01's, so the app's
  // Common Buttons settings can feed both.
  const shareShown = showShareButton === true && !!onShare;
  const favoriteShown = showFavoriteButton === true && !!onToggleFavorite;
  const actionSize = clamp(actionButtonSize, 32, 56, 44);
  const favoriteIcon = isFavorite
    ? iconOrDefault(favoriteSavedIcon, DEFAULTS.favoriteSavedIcon)
    : iconOrDefault(favoriteNotSavedIcon, DEFAULTS.favoriteNotSavedIcon);
  const favoriteLabel = isFavorite
    ? wordsOr(removeFavoriteLabel, DEFAULTS.removeFavoriteLabel)
    : wordsOr(addFavoriteLabel, DEFAULTS.addFavoriteLabel);
  const badgeShown = showBadge === true && badgeVisible === true;
  const badgeWords = typeof badgeLabel === "string" ? badgeLabel.trim() : "";
  const photoFit = imageFit === "contain" ? "contain" : "cover";
  const badgePicture = drawableAddress(badgeImage);
  const saving = showSaleBadge === true && typeof salePercent === "number" && salePercent > 0 ? Math.round(salePercent) : 0;
  const savingWords = wordsOr(saleBadgeLabel, "-{percent}%").split("{percent}").join(String(saving));

  // Over the frame, with photos or without, so they don't jump in as the photos arrive.
  const badgeAndButtons = (
    <>
      {badgeShown && (
        <View pointerEvents="none" style={[styles.badge, !badgePicture && { backgroundColor: colors.badge, borderRadius: 9999 }]}>
          {!!badgePicture && (
            // A backdrop to the words, not a picture to describe.
            <Image
              source={{ uri: badgePicture }}
              accessible={false}
              style={StyleSheet.absoluteFill}
              resizeMode="contain"
            />
          )}
          <Ionicons name={iconOrDefault(badgeIcon, DEFAULTS.badgeIcon)} size={18} color={colors.badgeText} />
          {!!badgeWords && (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.badgeWords, { color: colors.badgeText }, text("body", { size: 14, weight: "700" })]}>
              {badgeWords}
            </Text>
          )}
        </View>
      )}
      {saving > 0 && (
        <View pointerEvents="none" style={[styles.saleBadge, { top: saleBadgeTop, backgroundColor: colors.saleBadge, borderRadius: clamp(saleBadgeRadius, 0, 20, 20) }]}>
          <Text allowFontScaling={fontScaling} style={[{ color: colors.saleBadgeText }, text("body", { size: 16, weight: "700" })]}>{savingWords}</Text>
        </View>
      )}
      {(shareShown || favoriteShown) && (
        <View pointerEvents="box-none" style={styles.actionButtons}>
          {shareShown && (
            <Control
              name="share-outline"
              label={wordsOr(shareLabel, DEFAULTS.shareLabel)}
              size={actionSize}
              iconSize={actionSize / 2}
              onPress={() => onShare?.()}
              colors={colors.actionButton}
            />
          )}
          {favoriteShown && (
            <Control
              name={favoriteIcon}
              label={favoriteLabel}
              selected={isFavorite}
              size={actionSize}
              iconSize={actionSize / 2}
              onPress={() => onToggleFavorite?.()}
              colors={colors.actionButton}
            />
          )}
        </View>
      )}
    </>
  );

  // What the cells read besides their item: FlatList re-renders them when this changes.
  const cellState = useMemo(
    () => ({ activeIndex, isMuted, isPaused, isFullscreen, liftedPhotoId }),
    [activeIndex, isMuted, isPaused, isFullscreen, liftedPhotoId],
  );

  // Play Videos goes to a video the app can play: a product whose only video is on YouTube has none.
  const firstPlayableVideoIndex = media.findIndex(isPlayableVideo);
  const active = media[activeIndex];
  const activeIsVideo = !!active && isPlayableVideo(active) && playVideos;
  const activeStill = active && !isVideoItem(active) && active.posterUrl ? active : null;
  const zoomButtonShown = !activeIsVideo && canZoom && !!activeStill && !!showZoomButton;
  // The caption under the frame: its line is there whenever the gallery has a video the app can play
  // (before the players start too), so the page under it never moves.
  const captionBelow = videoCaptionPlacement === "below";
  const captionLineBelow = captionBelow && !!showVideoCaption && firstPlayableVideoIndex >= 0;
  const captionColor = getThemeValue(videoCaptionColor, captionBelow ? "#707070" : CAPTION_OVER_VIDEO);
  const captionText = text("body", { size: 15.75, weight: "600" });

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    setWidth((current) => (Math.abs(current - next) < 1 ? current : next));
  }, []);

  // Slides are exactly `width` wide, so the offset is exact (and the same on web, where FlashList's
  // animated jump once landed a slide off, 2026-10-02). To the next or previous slide it slides; further,
  // it jumps: an animated scroll across slides the list hasn't drawn (it keeps only the shown one and its
  // neighbours) showed grey frames on the way (ENG-957, 2026-10-22).
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  // The photo fading away over the frame after a jump (`CROSS_FADE_MS`), and how far it has faded.
  const [fadingPhoto, setFadingPhoto] = useState<ProductMedia | null>(null);
  const fadingOpacity = useRef(new Animated.Value(1)).current;
  const goToIndex = useCallback(
    (index: number) => {
      const leaving = media[activeIndexRef.current];
      const animated = Math.abs(index - activeIndexRef.current) <= 1;
      // A jump from a photo: it stays over the frame and fades, the new one already under it. From a video, the jump.
      if (!animated && leaving && !isVideoItem(leaving) && leaving.posterUrl) {
        fadingOpacity.stopAnimation();
        fadingOpacity.setValue(1);
        setFadingPhoto(leaving);
        Animated.timing(fadingOpacity, { toValue: 0, duration: CROSS_FADE_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(
          ({ finished }) => {
            if (finished) setFadingPhoto(null);
          },
        );
      }
      listRef.current?.scrollToOffset({ offset: index * width, animated });
      setActiveIndex(index);
    },
    [width, media, fadingOpacity],
  );

  // A variant picked: its photo's slide, animated, as a dot's tap moves there. On the count, not the
  // index, so picking a size whose photo is already somewhere else in view still brings it back.
  const latestPicked = useRef(pickedIndex);
  latestPicked.current = pickedIndex;
  useEffect(() => {
    const index = latestPicked.current;
    if (!pickCount || index == null || index < 0 || index >= media.length) return;
    goToIndex(index);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new pick moves it, not a new list or width
  }, [pickCount]);

  // onScroll as well as the settle events: react-native-web never fires the momentum events.
  const syncActiveIndex = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!width) return;
      const next = Math.min(media.length - 1, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / width)));
      setActiveIndex((current) => (current === next ? current : next));
    },
    [width, media.length],
  );

  if (media.length === 0) {
    return (
      <View style={root}>
        <View onLayout={onLayout} style={[styles.empty, { aspectRatio: aspect, backgroundColor: colors.lightBackground }]}>
          {!!placeholderUrl && (
            // The card's own image: drawn from memory at once, then its request finishes from the cache.
            <Image
              source={{ uri: placeholderUrl }}
              style={{ width, height }}
              resizeMode={photoFit}
              placeholder={{ memoryCacheKey: placeholderUrl }}
              transition={0}
            />
          )}
          {badgeAndButtons}
        </View>
      </View>
    );
  }

  const FullScreenGallery = zoomLayout === "framed" ? FramedGallery : ZoomGallery;

  const slidesAndControls = (
    <>
      <FlatList
        // A new gallery remounts on its own opening slide instead of flashing the old index.
        key={`${media.length}:${opening}`}
        ref={listRef}
        data={media}
        keyExtractor={(item) => item.id}
        extraData={cellState}
        horizontal
        pagingEnabled
        snapToInterval={width}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={opening}
        // A few slides: the opening one in the first frame, its neighbours just after.
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={3}
        getItemLayout={(_data, index) => ({ length: width, offset: width * index, index })}
        onScroll={syncActiveIndex}
        scrollEventThrottle={16}
        onMomentumScrollEnd={syncActiveIndex}
        onScrollEndDrag={syncActiveIndex}
        renderItem={({ item, index }) =>
          isPlayableVideo(item) && playVideos ? (
            <VideoSlide
              item={item}
              width={width}
              height={height}
              muted={isMuted}
              isActive={index === activeIndex}
              paused={isPaused}
              fullscreen={isFullscreen}
              viewRef={videoViewRef}
              onFullscreenChange={setIsFullscreen}
              background={colors.videoBackground}
            />
          ) : (
            <ImageSlide
                  fit={photoFit}
              item={item}
              width={width}
              height={height}
              background={colors.lightBackground}
              placeholderUrl={index === opening ? placeholderUrl : null}
              fadeIn={index !== opening}
              hidden={item.id === liftedPhotoId}
              onPress={canZoom && !isVideoItem(item) && item.posterUrl ? () => openZoom(item) : undefined}
              tapToZoomLabel={item.alt ? tapToZoomWithAltTextLabel.split("{altText}").join(item.alt) : tapToZoomLabel}
            />
          )
        }
      />
      {/* The photo it jumped from, fading away over the one it landed on (`goToIndex`): over the photos, under
          the controls, and never in the way of a tap. */}
      {fadingPhoto?.posterUrl ? (
        <Animated.View
          testID="photo-fading-away"
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { opacity: fadingOpacity, backgroundColor: colors.lightBackground }]}
        >
          <Image source={{ uri: fadingPhoto.posterUrl }} accessible={false} style={{ width, height }} resizeMode={photoFit} transition={0} />
        </Animated.View>
      ) : null}

      {!captionBelow && activeIsVideo && showVideoCaption && (
        <Text allowFontScaling={fontScaling} pointerEvents="none" style={[styles.caption, { color: captionColor }, captionText]}>
          {videoCaption}
        </Text>
      )}

      {activeIsVideo && showVideoControls && (
        <Control
          name={isMuted ? "volume-mute-outline" : "volume-high-outline"}
          label={isMuted ? unmuteLabel : muteLabel}
          size={MUTE_SIZE}
          onPress={() => setIsMuted((value) => !value)}
          colors={colors.controlButton}
          style={styles.muteButton}
        />
      )}

      {showDots && (
        <MediaDots
          count={media.length}
          activeIndex={activeIndex}
          onSelect={goToIndex}
          activeColor={colors.activeDot}
          inactiveColor={colors.inactiveDot}
          background={colors.controlButton.background}
          plain={dotsStyle === "plain"}
          goToMediaLabel={goToMediaLabel}
        />
      )}

      {!activeIsVideo && firstPlayableVideoIndex >= 0 && showPlayVideosPill && playVideos && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playVideosLabel}
          onPress={() => goToIndex(firstPlayableVideoIndex)}
          style={({ pressed }) => [
            styles.playPill,
            // Above the zoom button when it shows, not under it (they shared the corner until 2026-10-14).
            zoomButtonShown && styles.playPillAboveZoom,
            { backgroundColor: colors.controlButton.background },
            pressed && styles.pressedStrong,
          ]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: colors.primary }, text("body", { size: 10.5, weight: "600" })]}>{playVideosLabel}</Text>
          <Ionicons name="play" size={11} color={colors.primary} style={styles.playPillIcon} />
        </Pressable>
      )}

      {zoomButtonShown && !!activeStill && (
        <View style={styles.rightControls}>
          <Control name="expand-outline" label={zoomLabel} onPress={() => openZoom(activeStill)} colors={colors.controlButton} />
        </View>
      )}

      {activeIsVideo && showVideoControls && (
        <View style={styles.rightControls}>
          <Control
            name={isPaused ? "play" : "pause"}
            label={isPaused ? playLabel : pauseLabel}
            onPress={() => setIsPaused((value) => !value)}
            colors={colors.controlButton}
          />
          <Control
            name="resize-outline"
            label={fullscreenLabel}
            onPress={() => videoViewRef.current?.enterFullscreen()}
            colors={colors.controlButton}
          />
        </View>
      )}

      {showArrows === true && activeIndex > 0 && (
        <Control
          name={I18nManager.isRTL ? "chevron-forward" : "chevron-back"}
          label={wordsOr(previousLabel, ZOOM_DEFAULTS.previousLabel)}
          size={ARROW_SIZE}
          iconSize={24}
          onPress={() => goToIndex(activeIndex - 1)}
          colors={colors.arrow}
          style={[styles.arrow, { left: 8, top: (height - ARROW_SIZE) / 2 }]}
        />
      )}
      {showArrows === true && activeIndex < media.length - 1 && (
        <Control
          name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"}
          label={wordsOr(nextLabel, ZOOM_DEFAULTS.nextLabel)}
          size={ARROW_SIZE}
          iconSize={24}
          onPress={() => goToIndex(activeIndex + 1)}
          colors={colors.arrow}
          style={[styles.arrow, { right: 8, top: (height - ARROW_SIZE) / 2 }]}
        />
      )}

      {badgeAndButtons}

      {/* Over the whole screen (a Modal of its own), whatever its place in the page. */}
      {zoomEnabled && !!zoomedPhoto && (
        <FullScreenGallery
          photos={zoomPhotos}
          openId={zoomedPhoto.id}
          origin={zoomedPhoto.origin}
          topInset={topInset}
          bottomInset={bottomInset}
          onLifted={() => setLiftedPhotoId(zoomedPhoto.id)}
          onClose={onZoomClose}
          onClosed={onZoomClosed}
          showThumbnails={showZoomThumbnails}
          showCounter={showZoomCounter}
          thumbnailSize={zoomThumbnailSize}
          maxZoom={maxZoom}
          backgroundColor={zoomBackgroundColor}
          activeThumbnailColor={zoomActiveThumbnailColor}
          closeLabel={zoomCloseLabel}
          photoLabel={zoomPhotoLabel}
          photoNumberLabel={zoomPhotoNumberLabel}
          previousLabel={previousLabel}
          nextLabel={nextLabel}
        />
      )}
    </>
  );

  return (
    // The frame the slides fill, then the caption's line when it sits below, then the PM's room and the rule.
    <View style={root}>
      <View ref={frameRef} onLayout={onLayout} style={{ height }}>
        {slidesAndControls}
      </View>
      {showThumbnails === true && media.length > 1 && (
        <Thumbnails media={media} activeIndex={activeIndex} width={width} activeColor={colors.primary} label={goToMediaLabel} onSelect={goToIndex} />
      )}
      {captionLineBelow && (
        <Text
          allowFontScaling={fontScaling}
          // Kept in its place while a photo shows (see `captionLineBelow`), drawn and read only while the video plays.
          accessibilityElementsHidden={!activeIsVideo}
          importantForAccessibility={activeIsVideo ? "auto" : "no-hide-descendants"}
          style={[spacingStyle(videoCaptionSpacing, CAPTION_BELOW_SPACING), { color: captionColor }, !activeIsVideo && styles.hidden, captionText]}
        >
          {videoCaption}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: "100%" },
  empty: { width: "100%" },
  hidden: { opacity: 0 },
  pressed: { opacity: 0.7 },
  pressedStrong: { opacity: 0.8 },
  control: { alignItems: "center", justifyContent: "center", borderRadius: 9999, borderWidth: StyleSheet.hairlineWidth },
  muteButton: { position: "absolute", bottom: 12, left: 12 },
  caption: { position: "absolute", bottom: 56, left: 14 },
  dotsWrap: { position: "absolute", bottom: 12, left: 0, right: 0, alignItems: "center" },
  dotsPill: {
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    paddingHorizontal: 6,
  },
  // Plain: the dots alone, lower, with no pill behind them.
  dotsWrapPlain: { bottom: 16 },
  dotsPlain: { flexDirection: "row", alignItems: "center", justifyContent: "center", overflow: "hidden", paddingHorizontal: 6 },
  dotsRow: { alignItems: "center" },
  playPill: {
    position: "absolute",
    bottom: 12,
    right: 12,
    height: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    paddingHorizontal: 10,
  },
  // The zoom button's corner (12 from the foot) plus its height and the 10 between controls.
  playPillAboveZoom: { bottom: 12 + CONTROL_SIZE + 10 },
  playPillIcon: { marginLeft: 4 },
  rightControls: { position: "absolute", bottom: 12, right: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  // Share over favourite, at the top right.
  actionButtons: { position: "absolute", top: 20, right: 20, gap: 12 },
  // At the top left, from the edge: its icon and words centred over the picture, or on the pill.
  badge: {
    position: "absolute",
    top: 18,
    left: 0,
    width: BADGE_WIDTH,
    aspectRatio: BADGE_ASPECT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
  },
  badgeWords: { flexShrink: 1 },
  arrow: { position: "absolute", borderWidth: 1.5 },
  saleBadge: { position: "absolute", left: 12, paddingHorizontal: 12, paddingVertical: 4 },
  strip: { marginTop: 12, marginBottom: 12, flexGrow: 0 },
  // 8 between, as in the full-screen gallery (`thumbOffset` counts on it).
  stripRow: { gap: 8, paddingHorizontal: STRIP_PADDING },
  stripThumb: { width: STRIP_THUMB_SIZE, height: STRIP_THUMB_SIZE, borderRadius: 8, overflow: "hidden", padding: 2 },
  stripThumbIdle: { borderWidth: 1, borderColor: "#E8E8E8" },
  stripPhoto: { flex: 1, borderRadius: 6 },
  stripPlay: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.25)" },
});
