import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type {
  TBoolean,
  TColor,
  TImage,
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
import { useTheme } from "@/core/providers";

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
  aspectRatio?: TNumber;
  /** Starts again at its end. Default: on. */
  loop?: TBoolean;
  /** Default: on; sound on a scrolling page would startle. */
  muted?: TBoolean;
  /**
   * Plays by itself while the screen is on show. Default: on. Never when the phone asks for less
   * motion: then it starts only from the phone's video controls.
   */
  autoplay?: TBoolean;
  /** The phone's own play, pause and seek controls on the video. Default: off. */
  showControls?: TBoolean;
  /** The screen is on show (its focus), so the video may play. The screen passes it; anything but true pauses it. */
  playing?: boolean;

  /** Under the video. Empty: none. */
  caption?: TText;
  /** Default: "colors.text". */
  captionColor?: TColor;
  captionTypography?: TTypography;
  /** Between the video, the caption and the button, 0–32 (default 16). */
  captionGap?: TNumber;

  /** Under the caption. Shown only with a collection to open. Empty: no button. */
  buttonLabel?: TText;
  /** Default: "colors.primary". */
  buttonColor?: TColor;
  /** Default: "colors.onPrimary". */
  buttonTextColor?: TColor;
  /** The button's 1-point outline. Default: the button's colour. */
  buttonBorderColor?: TColor;
  /** 0–24 (default 0, square). */
  buttonCornerRadius?: TNumber;
  buttonTypography?: TTypography;

  /** The collection the button opens, by its Shopify handle. Empty: no button. */
  collectionHandle?: TShopifyCollectionHandle;
  /** Padding and margin of the banner. Default: 16 all round. */
  spacing?: TSpacing;
  /** Default: off. */
  hide?: TBoolean;
  /** What screen readers say for the video. Empty: the caption, else the default. */
  accessibilityLabel?: TText;

  /** A tap on the button, with the banner's collection: the screen opens it. */
  onPress?: (collectionHandle: string) => void;
}

const DEFAULTS = { accessibilityLabel: "Video", aspectRatio: 16 / 9 };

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

/** Words the PM set, trimmed; anything else is none. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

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

/** A colour from the Live Layer, or the default when it isn't one (a bad publish still draws). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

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
 * unless the PM or the phone's less-motion setting says not to. Its poster covers it until the first
 * frame; on the web, where the video doesn't play, the poster (or a placeholder) takes its place.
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
  caption,
  captionColor,
  captionTypography,
  captionGap,
  buttonLabel,
  buttonColor,
  buttonTextColor,
  buttonBorderColor,
  buttonCornerRadius,
  buttonTypography,
  collectionHandle,
  spacing,
  hide = false,
  accessibilityLabel,
  onPress,
}: VideoBanner01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const onWeb = Platform.OS === "web";
  const address = playableAddress(videoUrl);
  const shown = hide !== true && !!address;
  const loops = loop !== false;
  const silent = muted !== false;
  const reduceMotion = useReduceMotion();
  const startsByItself = autoplay !== false && reduceMotion === false;
  const [firstFrameShown, setFirstFrameShown] = useState(false);

  // No video to load when the banner is hidden, or on the web, where the poster stands in for it.
  const videoToLoad = shown && !onWeb ? address : null;
  const player = useVideoPlayer(videoToLoad, (instance) => {
    instance.loop = loops;
    instance.muted = silent;
  });

  // A new video has no first frame yet: its poster goes back over it.
  useEffect(() => {
    setFirstFrameShown(false);
  }, [player]);

  useEffect(() => {
    player.loop = loops;
    player.muted = silent;
  }, [player, loops, silent]);

  // Plays only while the screen is on show; leaving pauses it. With autoplay off it waits for the
  // shopper's controls, and nothing here undoes their play while the screen stays on show.
  useEffect(() => {
    if (videoToLoad && playing === true && startsByItself) player.play();
    else player.pause();
  }, [player, videoToLoad, playing, startsByItself]);

  if (!shown) return null;

  const shape = numberInRange(aspectRatio, 0.4, 2, DEFAULTS.aspectRatio);
  const poster = drawableAddress(posterUrl);
  const captionWords = wordsOf(caption);
  const label = wordsOf(accessibilityLabel) || captionWords || DEFAULTS.accessibilityLabel;
  const handle = wordsOf(collectionHandle);
  const buttonWords = wordsOf(buttonLabel);
  const tap = handle && onPress ? () => onPress(handle) : null;
  const controlsShown = showControls === true && !onWeb;
  const fill = getThemeValue(colorOr(buttonColor, "colors.primary"));

  const posterImage = poster ? (
    <Image source={{ uri: poster }} resizeMode="cover" style={StyleSheet.absoluteFill} transition={0} />
  ) : null;
  const picture = onWeb ? (
    // The web's stand-in: the poster, or a placeholder that says a video goes here.
    posterImage ?? (
      <View style={[StyleSheet.absoluteFill, styles.placeholder]}>
        <Ionicons name="videocam-outline" size={32} color={getThemeValue("colors.muted")} />
      </View>
    )
  ) : (
    <>
      <VideoView
        player={player}
        // A width and height, not just the four edges, so the video fills its frame everywhere.
        style={styles.video}
        contentFit="cover"
        nativeControls={controlsShown}
        // With the phone's controls the frame isn't one element, so the video carries its own name.
        accessibilityLabel={controlsShown ? label : undefined}
        onFirstFrameRender={() => setFirstFrameShown(true)}
      />
      {/* Over the video until it has a picture: before the first frame a video view can be black. */}
      {!firstFrameShown ? posterImage : null}
    </>
  );

  return (
    <View style={[spacingStyle(spacing, SPACING), styles.banner, { gap: numberInRange(captionGap, 0, 32, 16) }]}>
      <View
        // Read as one picture, unless the phone's controls are on it: they stay reachable.
        accessible={!controlsShown}
        accessibilityRole={controlsShown ? undefined : "image"}
        accessibilityLabel={controlsShown ? undefined : label}
        style={[styles.frame, { aspectRatio: shape, backgroundColor: getThemeValue("colors.surface") }]}
      >
        {picture}
      </View>
      {captionWords ? (
        <Text
          allowFontScaling={fontScaling}
          style={[
            styles.caption,
            { color: getThemeValue(colorOr(captionColor, "colors.text")) },
            text("subheading", { size: 18, lineHeight: 27 }, captionTypography),
          ]}
        >
          {captionWords}
        </Text>
      ) : null}
      {buttonWords && tap ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={buttonWords}
          hitSlop={8}
          onPress={tap}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: fill,
              borderColor: getThemeValue(colorOr(buttonBorderColor, colorOr(buttonColor, "colors.primary"))),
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
              { color: getThemeValue(colorOr(buttonTextColor, "colors.onPrimary")) },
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
  caption: { alignSelf: "stretch", textAlign: "center" },
  button: { borderWidth: 1, paddingVertical: 6, paddingHorizontal: 12 },
  buttonWords: { textAlign: "center" },
  pressed: { opacity: 0.85 },
});
