import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type {
  TAspectRatio,
  TBoolean,
  TColor,
  TEnum,
  TImage,
  TLink,
  TNumber,
  TShopifyCollectionHandle,
  TSpacing,
  TText,
  TTypography,
  TUrl,
} from "@tiledev/types";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

export interface VideoBanner01Props {
  llPath?: string;
  /** The video: an https:// address (an HLS playlist or an MP4). Anything else draws nothing. */
  videoUrl?: TUrl;
  /**
   * A picture over the video until it shows its first frame, and in its place on the web, where the
   * video doesn't play. An https:// address or a picture inside the app's code; anything else is none.
   */
  posterUrl?: TImage;
  /** The video's width over its height, 0.4–2 (default 16/9, a wide strip). Anything else: the default. */
  aspectRatio?: TAspectRatio;
  /** Starts again at its end. Default: on. */
  loop?: TBoolean;
  /** Default: on; sound on a scrolling page would startle. */
  muted?: TBoolean;
  /**
   * Plays by itself while the screen is on show. Default: on. Never when the phone asks for less
   * motion: then it starts only from the phone's video controls, or the play button.
   */
  autoplay?: TBoolean;
  /** The phone's own play, pause and seek controls on the video. Default: off. */
  showControls?: TBoolean;
  /** The screen is on show (its focus), so the video may play. The screen passes it; anything but true pauses it. */
  playing?: boolean;

  /**
   * `video` (the default): the video alone. `pictureBeside`: a picture beside the video, half and half,
   * both at the video's shape. Two more designs draw as the video, their look the layout's values:
   * `captionBox` (the caption and its line in a box joined to the video's foot) and `headingAbove` (a tall
   * video under its heading, with an outlined button).
   */
  layout?: TEnum<"video" | "pictureBeside" | "captionBox" | "headingAbove">;
  /**
   * The picture beside the video (`pictureBeside`): an https:// address or a picture inside the app's
   * code. Anything else: the video alone.
   */
  imageUrl?: TImage;
  /** Which side the picture takes beside the video: `left` (default) or `right`. */
  picturePosition?: TEnum<"left" | "right">;

  /**
   * A round play button over the video while it waits for the shopper: with `autoplay` off, or when the
   * phone asks for less motion. A tap plays it, a tap on the playing video pauses it. Default: off.
   */
  showPlayButton?: TBoolean;
  /** The play button's disc. Default: see-through dark, rgba(17,17,17,0.45). */
  playButtonColor?: TColor;
  /** The play button's triangle. Default: white, #FFFFFF. */
  playIconColor?: TColor;
  /** For screen readers: the video while it waits for a tap. `{title}` becomes the video's name. */
  playAccessibilityLabel?: TText;
  /** For screen readers: the video while the shopper's tap plays it. `{title}` becomes the video's name. */
  pauseAccessibilityLabel?: TText;

  /** A heading above the video. Empty: none. */
  title?: TText;
  /** `left` (default) or `center`. */
  titleAlign?: TEnum<"left" | "center">;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;

  /** Under the video. Empty: none. */
  caption?: TText;
  /** Default: the theme's onBackground. */
  captionColor?: TColor;
  captionTypography?: TTypography;
  /** A line under the caption. Empty: none. */
  subheading?: TText;
  /** Default: `captionColor`'s, as the caption. */
  subheadingColor?: TColor;
  subheadingTypography?: TTypography;
  /** The caption, its line and the button: `center`, or `left`. Default: centred, left in a caption box. */
  wordsAlign?: TEnum<"left" | "center">;
  /** The caption and its line in a box joined to the video's foot. Default: off. */
  captionBox?: TBoolean;
  /** The caption box's colour. Default: soft grey, #F1F1F1. */
  captionBoxColor?: TColor;
  /** Between the heading, the video, the caption and the button, 0–32 (default 16). */
  captionGap?: TNumber;

  /** Under the caption. Shown only with a collection to open. Empty: no button. */
  buttonLabel?: TText;
  /** Default: the theme's primary. */
  buttonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /**
   * The button's 1-point outline. Default: none, transparent (until 2026-10-19 `buttonColor`, the
   * fill's field: a ring never takes a fill's, §6.2 rule 17).
   */
  buttonBorderColor?: TColor;
  /** 0–24 (default 0, square). */
  buttonCornerRadius?: TNumber;
  buttonTypography?: TTypography;

  /**
   * Where the button goes (since 2026-10-27, the dashboard's link control): a collection, a product, a page
   * (https only) or one of the app's screens, each through its own callback below. Null, or an empty
   * destination: no button. Unset: `collectionHandle`, as published before.
   */
  link?: TLink;
  /** Before `link` (read only while `link` is unset; no longer in the panel): the collection the button opens. */
  collectionHandle?: TShopifyCollectionHandle;
  /** The banner's ground, behind its heading, video and words. Default: none. */
  backgroundColor?: TColor;
  /** The video's corners (with the picture beside it and the caption box), 0–24 (default 0, square). */
  cornerRadius?: TNumber;
  /** Padding and margin of the banner. Default: 16 all round. */
  spacing?: TSpacing;
  /** Default: off. */
  hide?: TBoolean;
  /** What screen readers say for the video. Empty: the caption, else the default. */
  accessibilityLabel?: TText;

  /** A tap on a button that links a collection: the screen opens it, by its handle. */
  onPress?: (collectionHandle: string) => void;
  /** A tap on a button that links a page (https): the screen opens the page. */
  onPressUrl?: (url: string) => void;
  /** A tap on a button that links a product: the screen opens it, by its handle. */
  onOpenProduct?: (productHandle: string) => void;
  /** A tap on a button that links one of the app's screens: the screen opens it, by its name. */
  onOpenScreen?: (screen: string) => void;
}

const DEFAULTS = {
  accessibilityLabel: "Video",
  aspectRatio: 16 / 9,
  playAccessibilityLabel: "Play: {title}",
  pauseAccessibilityLabel: "Pause: {title}",
};

const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 };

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

/** A number in range, or the fallback when it isn't a number (a publish may send "2" or words). */
function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}


/**
 * A shape's width over its height, held to min–max: a "W:H" shape from the dashboard's aspect-ratio
 * control, or a plain number, as published before the control (2026-10-27). Anything else: the fallback.
 */
function shapeOf(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value === "string" && value.includes(":")) {
    const [width, height] = value.split(":").map(Number);
    return width > 0 && height > 0 ? Math.min(max, Math.max(min, width / height)) : fallback;
  }
  return numberInRange(value, min, max, fallback);
}

/** Words the PM set, trimmed; anything else is none. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** The callbacks a tap goes through, one for each kind of link. */
interface LinkOpeners {
  onPress?: (collectionHandle: string) => void;
  onPressUrl?: (url: string) => void;
  onOpenProduct?: (productHandle: string) => void;
  onOpenScreen?: (screen: string) => void;
}

/**
 * What a tap does: opens the link's destination through the callback for its kind. Null when it opens
 * nothing: no link, an empty destination, a page that isn't https, or no callback for that kind.
 */
function tapFor(link: TLink | null | undefined, open: LinkOpeners): (() => void) | null {
  if (!link || typeof link !== "object") return null;
  const { onPress, onPressUrl, onOpenProduct, onOpenScreen } = open;
  if (link.type === "collection") {
    const handle = wordsOf(link.handle);
    return handle && onPress ? () => onPress(handle) : null;
  }
  if (link.type === "product") {
    const handle = wordsOf(link.handle);
    return handle && onOpenProduct ? () => onOpenProduct(handle) : null;
  }
  if (link.type === "page") {
    const url = wordsOf(link.url);
    return /^https:\/\//i.test(url) && onPressUrl ? () => onPressUrl(url) : null;
  }
  if (link.type === "screen") {
    const screen = wordsOf(link.screen);
    return screen && onOpenScreen ? () => onOpenScreen(screen) : null;
  }
  return null;
}

/**
 * The link that the fields before `link` make, for values published before it (2026-10-27), chosen as a
 * tap chose before: an https page, else a product, else a collection, each only when the screen can open
 * it. Null when none is.
 */
function linkFromOldFields(linkUrl: unknown, productHandle: unknown, collectionHandle: unknown, open: LinkOpeners): TLink | null {
  const url = wordsOf(linkUrl);
  if (/^https:\/\//i.test(url) && open.onPressUrl) return { type: "page", url };
  if (wordsOf(productHandle) && open.onOpenProduct) return { type: "product", handle: wordsOf(productHandle) };
  if (wordsOf(collectionHandle) && open.onPress) return { type: "collection", handle: wordsOf(collectionHandle) };
  return null;
}

/** Only an https:// video can play; anything else is no video. */
function playableAddress(videoUrl: unknown): string | null {
  const address = wordsOf(videoUrl);
  return /^https:\/\//i.test(address) ? address : null;
}

/** Only an https:// address or a picture in the code can be drawn; anything else is no poster. */
function drawableAddress(imageUrl: unknown): string | null {
  const address = wordsOf(imageUrl);
  return /^https:\/\//i.test(address) || /^data:image\//i.test(address) ? address : null;
}

/** A template with `{title}` filled in. */
const withTitle = (template: string, title: string) => template.split("{title}").join(title);

/**
 * Whether the phone asks for less motion (iOS Reduce Motion, Android's Remove animations): null until
 * the phone has answered, so the video never starts and then stops.
 */
function useReduceMotion(): boolean | null {
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(!!enabled);
      })
      .catch(() => {
        if (mounted) setReduceMotion(false);
      });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => setReduceMotion(!!enabled));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduceMotion;
}

/**
 * A video across the screen at its own shape, muted and looping, with a caption and a button under it
 * that opens a collection. It plays only while the screen says so (`playing`) and starts by itself
 * unless the PM or the phone's less-motion setting says not to; then a play button (`showPlayButton`)
 * or the phone's controls start it. Its poster covers it until the first frame; on the web, where the
 * video doesn't play, the poster (or a placeholder) takes its place. It can sit beside a picture, half
 * and half, under a heading, on a ground of its own, with rounded corners and its caption in a box.
 * Without a video it draws nothing.
 */
export default function VideoBanner01({
  videoUrl,
  posterUrl,
  aspectRatio,
  loop = true,
  muted = true,
  autoplay = true,
  showControls = false,
  playing = false,
  layout = "video",
  imageUrl,
  picturePosition = "left",
  showPlayButton = false,
  playButtonColor,
  playIconColor,
  playAccessibilityLabel,
  pauseAccessibilityLabel,
  title,
  titleAlign = "left",
  titleColor,
  titleTypography,
  caption,
  captionColor,
  captionTypography,
  subheading,
  subheadingColor,
  subheadingTypography,
  wordsAlign,
  captionBox = false,
  captionBoxColor,
  captionGap,
  buttonLabel,
  buttonColor,
  buttonTextColor,
  buttonBorderColor,
  buttonCornerRadius,
  buttonTypography,
  link,
  collectionHandle,
  backgroundColor,
  cornerRadius,
  spacing,
  hide = false,
  accessibilityLabel,
  onPress,
  onPressUrl,
  onOpenProduct,
  onOpenScreen,
}: VideoBanner01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const onWeb = Platform.OS === "web";
  const address = playableAddress(videoUrl);
  const shown = hide !== true && !!address;
  const loops = loop !== false;
  const silent = muted !== false;
  const reduceMotion = useReduceMotion();
  const startsByItself = autoplay !== false && reduceMotion === false;
  // A play button waits for the shopper when the video won't start by itself: the PM's choice, or the
  // phone's less-motion setting (never before the phone has answered, so it doesn't flash).
  const waitsForTap = showPlayButton === true && (autoplay === false || reduceMotion === true);
  const [firstFrameShown, setFirstFrameShown] = useState(false);
  const [startedByShopper, setStartedByShopper] = useState(false);

  // No video to load when the banner is hidden, or on the web, where the poster stands in for it.
  const videoToLoad = shown && !onWeb ? address : null;
  const player = useVideoPlayer(videoToLoad, (instance) => {
    instance.loop = loops;
    instance.muted = silent;
  });

  // A new video has no first frame yet: its poster goes back over it, and it waits for a tap again.
  useEffect(() => {
    setFirstFrameShown(false);
    setStartedByShopper(false);
  }, [player]);

  useEffect(() => {
    player.loop = loops;
    player.muted = silent;
  }, [player, loops, silent]);

  // Leaving the screen undoes the shopper's play: back on it, the play button waits again.
  useEffect(() => {
    if (playing !== true) setStartedByShopper(false);
  }, [playing]);

  // Played once through from a tap, the play button comes back.
  useEffect(() => {
    if (loops) return undefined;
    const subscription = player.addListener("playToEnd", () => setStartedByShopper(false));
    return () => subscription.remove();
  }, [player, loops]);

  // Plays only while the screen is on show; leaving pauses it. With autoplay off it waits for the
  // shopper's controls or play button, and nothing here undoes their play while the screen stays on show.
  useEffect(() => {
    if (videoToLoad && playing === true && (startsByItself || startedByShopper)) player.play();
    else player.pause();
  }, [player, videoToLoad, playing, startsByItself, startedByShopper]);

  if (hide === true) return null;
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (!shown) return <EmptyTilePlaceholder tileName="VideoBanner01" height={220} message="Add a video in the dashboard" />;

  const shape = shapeOf(aspectRatio, 0.4, 2, DEFAULTS.aspectRatio);
  const radius = numberInRange(cornerRadius, 0, 24, 0);
  const poster = drawableAddress(posterUrl);
  // Only the picture beside it adds to the video; every other layout (or one off the list) is the video.
  const sidePicture = layout === "pictureBeside" ? drawableAddress(imageUrl) : null;
  const titleWords = wordsOf(title);
  const captionWords = wordsOf(caption);
  const lineWords = wordsOf(subheading);
  const boxed = captionBox === true && !!(captionWords || lineWords);
  // Centred unless the PM says left; in a caption box, left unless the PM says centred.
  const centred = wordsAlign === "center" || (wordsAlign !== "left" && !boxed);
  const label = wordsOf(accessibilityLabel) || captionWords || DEFAULTS.accessibilityLabel;
  const buttonWords = wordsOf(buttonLabel);
  // Where the button goes: the banner's link, or, while it has none, the collection published before it.
  const openers = { onPress, onPressUrl, onOpenProduct, onOpenScreen };
  const tap = tapFor(link !== undefined ? link : linkFromOldFields(undefined, undefined, collectionHandle, openers), openers);
  const controlsShown = showControls === true && !onWeb;
  // With a play button, the phone's controls come once the shopper has started the video.
  const controlsOn = controlsShown && (!waitsForTap || startedByShopper);
  const tapToPlay = waitsForTap && !onWeb && !controlsOn;
  const playButtonShown = showPlayButton === true && (onWeb || (waitsForTap && !startedByShopper));
  const fill = getThemeValue(buttonColor, "colors.primary");
  const captionInk = getThemeValue(captionColor, "colors.onBackground");
  const ground = { backgroundColor: getThemeValue(backgroundColor) };

  const posterImage = poster ? (
    <Image source={{ uri: poster }} resizeMode="cover" style={StyleSheet.absoluteFill} transition={0} />
  ) : null;
  const picture = onWeb ? (
    // The web's stand-in: the poster, or a placeholder that says a video goes here.
    posterImage ?? (
      <View style={[StyleSheet.absoluteFill, styles.placeholder]}>
        <Ionicons name="videocam-outline" size={32} color="#707070" />
      </View>
    )
  ) : (
    <>
      <VideoView
        player={player}
        // A width and height, not just the four edges, so the video fills its frame everywhere.
        style={styles.video}
        contentFit="cover"
        nativeControls={controlsOn}
        // With the phone's controls the frame isn't one element, so the video carries its own name.
        accessibilityLabel={controlsOn ? label : undefined}
        onFirstFrameRender={() => setFirstFrameShown(true)}
      />
      {/* Over the video until it has a picture: before the first frame a video view can be black. */}
      {!firstFrameShown ? posterImage : null}
    </>
  );
  const playButton = playButtonShown ? (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.centre]}>
      <View style={[styles.playDisc, { backgroundColor: getThemeValue(playButtonColor, "rgba(17,17,17,0.45)") }]}>
        <Ionicons name="play" size={26} color={getThemeValue(playIconColor, "#FFFFFF")} style={styles.playGlyph} />
      </View>
    </View>
  ) : null;

  // Round corners on the outermost of the video, the video and its picture, or those and the caption box.
  const roundedFrame = radius > 0 && !sidePicture && !boxed ? { borderRadius: radius } : null;
  const frameStyle = [
    sidePicture ? styles.half : styles.frame,
    { aspectRatio: shape, backgroundColor: "#F1F1F1" },
    roundedFrame,
  ];
  const frame = tapToPlay ? (
    // The whole video is the play button: a tap plays it, a tap on it playing pauses it.
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={withTitle(
        startedByShopper
          ? wordsOf(pauseAccessibilityLabel) || DEFAULTS.pauseAccessibilityLabel
          : wordsOf(playAccessibilityLabel) || DEFAULTS.playAccessibilityLabel,
        label,
      )}
      onPress={() => setStartedByShopper((started) => !started)}
      style={frameStyle}
    >
      {picture}
      {playButton}
    </Pressable>
  ) : (
    <View
      // Read as one picture, unless the phone's controls are on it: they stay reachable.
      accessible={!controlsOn}
      accessibilityRole={controlsOn ? undefined : "image"}
      accessibilityLabel={controlsOn ? undefined : label}
      style={frameStyle}
    >
      {picture}
      {playButton}
    </View>
  );
  const media = sidePicture ? (
    <View style={[styles.split, picturePosition === "right" && styles.splitReversed, radius > 0 && !boxed ? { borderRadius: radius } : null]}>
      {/* Beside the video, part of the banner's look: screen readers read the video. */}
      <Image source={{ uri: sidePicture }} resizeMode="cover" style={[styles.half, { aspectRatio: shape }]} />
      {frame}
    </View>
  ) : (
    frame
  );

  const captionText = captionWords ? (
    <Text
      allowFontScaling={fontScaling}
      style={[
        styles.caption,
        !centred && styles.leftWords,
        { color: captionInk },
        text("subheading", { size: 18, lineHeight: 27 }, captionTypography),
      ]}
    >
      {captionWords}
    </Text>
  ) : null;
  const lineText = lineWords ? (
    <Text
      allowFontScaling={fontScaling}
      style={[
        styles.caption,
        !centred && styles.leftWords,
        { color: getThemeValue(subheadingColor, captionInk), marginTop: captionWords ? 4 : 0 },
        text("body", { size: 15 }, subheadingTypography),
      ]}
    >
      {lineWords}
    </Text>
  ) : null;
  // The caption alone sits in the banner's column as it always has; with its line, the two keep together.
  const words = lineText ? (
    <View style={styles.wordsBlock}>
      {captionText}
      {lineText}
    </View>
  ) : (
    captionText
  );

  return (
    <View style={[spacingStyle(spacing, SPACING), styles.banner, { gap: numberInRange(captionGap, 0, 32, 16) }, ground]}>
      {titleWords ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[
            styles.title,
            titleAlign === "center" && styles.centredWords,
            { color: getThemeValue(titleColor, "colors.onBackground") },
            text("heading", { size: 20, weight: "600" }, titleTypography),
          ]}
        >
          {titleWords}
        </Text>
      ) : null}
      {boxed ? (
        <View style={[styles.boxGroup, radius > 0 ? { borderRadius: radius } : null]}>
          {media}
          <View style={[styles.captionBox, { backgroundColor: getThemeValue(captionBoxColor, "#F1F1F1") }]}>
            {captionText}
            {lineText}
          </View>
        </View>
      ) : (
        <>
          {media}
          {words}
        </>
      )}
      {buttonWords && tap ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={buttonWords}
          hitSlop={8}
          onPress={tap}
          style={({ pressed }) => [
            styles.button,
            !centred && styles.buttonAtLeft,
            {
              backgroundColor: fill,
              // None unless the PM outlines it: the fill shows under it, as it did when the border took the fill's colour.
              borderColor: getThemeValue(buttonBorderColor, "transparent"),
              borderRadius: numberInRange(buttonCornerRadius, 0, 24, 0),
            },
            pressed && styles.pressed,
          ]}
        >
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            style={[
              styles.buttonWords,
              { color: getThemeValue(buttonTextColor, "colors.onPrimary") },
              text("body", { size: 16, weight: "700", lineHeight: 24 }, buttonTypography),
            ]}
          >
            {buttonWords}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { alignItems: "center" },
  frame: { alignSelf: "stretch", overflow: "hidden" },
  video: { width: "100%", height: "100%" },
  placeholder: { alignItems: "center", justifyContent: "center" },
  title: { alignSelf: "stretch" },
  caption: { alignSelf: "stretch", textAlign: "center" },
  centredWords: { textAlign: "center" },
  leftWords: { textAlign: "left" },
  wordsBlock: { alignSelf: "stretch" },
  button: { borderWidth: 1, paddingVertical: 6, paddingHorizontal: 12 },
  buttonAtLeft: { alignSelf: "flex-start" },
  buttonWords: { textAlign: "center" },
  pressed: { opacity: 0.85 },
  // The video and the picture beside it, half and half, each at the video's shape.
  split: { flexDirection: "row", alignSelf: "stretch", overflow: "hidden" },
  splitReversed: { flexDirection: "row-reverse" },
  half: { flex: 1, overflow: "hidden" },
  // The video (with its picture) and the caption box under it, as one piece.
  boxGroup: { alignSelf: "stretch", overflow: "hidden" },
  captionBox: { alignSelf: "stretch", paddingVertical: 12, paddingHorizontal: 16 },
  centre: { alignItems: "center", justifyContent: "center" },
  playDisc: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  // The triangle's glyph box leans left; nudged so it reads centred.
  playGlyph: { marginLeft: 3 },
});
