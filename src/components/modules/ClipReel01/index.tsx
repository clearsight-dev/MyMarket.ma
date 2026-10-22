import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TList, TNumber, TText, TTypography } from "@tiledev/types";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { Image } from "@tiledev/react-native-performant-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

/** One clip, ready to draw: the screen formats the price. */
export interface ClipReelItem {
  id: string;
  /** The recording the clip plays from (an HLS playlist on native). */
  videoUrl: string;
  /** Shown until the video draws its first frame, and on web, where HLS doesn't play. */
  posterUrl?: string | null;
  /**
   * A clip is often a cut from a longer recording: it starts here and loops back here at `endMs`.
   * Neither set: the whole video, looped.
   */
  startMs?: number | null;
  /** None: the cut runs to the end of the recording. */
  endMs?: number | null;
  /** The product the clip sells. None: no product bar and no share button. */
  product?: { title: string; price: string; imageUrl?: string | null } | null;
}

export interface ClipReel01Props {
  llPath?: string;
  clips?: TList<ClipReelItem>;
  /** The clips are being read: a spinner while there are none to show. */
  loading?: boolean;
  /** The read failed: the error message and Retry while there are none to show. */
  error?: boolean;
  /** True pauses every clip: the screen is behind another tab or screen. */
  paused?: boolean;
  /**
   * The clip the reel opens on (the one a shopper tapped in a rail of clips): it starts there and plays
   * it. Read once, when the clips arrive, so a refreshed list never moves the shopper. Unknown or unset:
   * the first clip.
   */
  firstClipId?: string | null;
  /** One setting for the whole reel. */
  muted?: boolean;
  onToggleMute?: () => void;
  onShare?: (clip: ClipReelItem) => void;
  onBuy?: (clip: ClipReelItem) => void;
  onRetry?: () => void;

  emptyLabel?: TText;
  errorLabel?: TText;
  retryLabel?: TText;
  buyLabel?: TText;
  /**
   * For screen readers: the Buy button. `{buyLabel}` becomes the button's own word and `{title}` the
   * product, so a PM who renames the button is read the same word.
   */
  buyAccessibilityLabel?: TText;
  muteLabel?: TText;
  unmuteLabel?: TText;
  shareLabel?: TText;
  /** For screen readers: what a tap on the video does. */
  pauseLabel?: TText;
  playLabel?: TText;
  /** For screen readers: the spinner while the clips load. */
  loadingLabel?: TText;
  showProductBar?: TBoolean;
  showMute?: TBoolean;
  showShare?: TBoolean;

  /** Behind the video. Default: black, #000000. */
  backgroundColor?: TColor;
  /** The fill of the side buttons and the product bar. Default: see-through dark, rgba(17,17,17,0.45). */
  controlColor?: TColor;
  /** Icons and text on the video. Default: white, #FFFFFF. */
  iconColor?: TColor;
  /** Default: white at 30%, rgba(255,255,255,0.3). */
  productBarBorderColor?: TColor;
  /** Default: the theme's primary. */
  buyButtonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buyLabelColor?: TColor;
  titleTypography?: TTypography;
  priceTypography?: TTypography;
  /** Product bar corner radius, 0–16. */
  productBarRadius?: TNumber;
  /** Side button corner radius, 0–28 (28 is a circle). */
  buttonRadius?: TNumber;
}

const DEFAULTS = {
  emptyLabel: "No clips yet.",
  errorLabel: "Couldn't load clips",
  retryLabel: "Retry",
  buyLabel: "Buy",
  buyAccessibilityLabel: "{buyLabel} {title}",
  muteLabel: "Mute",
  unmuteLabel: "Unmute",
  shareLabel: "Share",
  pauseLabel: "Pause",
  playLabel: "Play",
  loadingLabel: "Loading clips",
};

/**
 * How often the playing clip checks that it is inside its cut, in seconds. expo-video has no "reached
 * this time" event, so the loop point is only as close as this; only the clip on screen checks.
 */
const CUT_CHECK_SECONDS = 0.1;
/**
 * Further before the cut's start than this, the start was never reached and the clip seeks there. A
 * seek can land a few seconds early, on the nearest keyframe, and that is left alone.
 */
const BEFORE_CUT_SLACK_SECONDS = 5;
/**
 * Native pages by `snapToInterval`. react-native-web doesn't have it: it pages with CSS snap points on
 * the scroll view's direct children, and a FlashList's only direct child is its whole content, so the
 * reel couldn't move. On web each page is its own snap point.
 */
const SNAP_TO_PAGE = Platform.OS === "web" ? ({ scrollSnapAlign: "start" } as ViewStyle) : null;
const BUTTON = 56;
const RAIL_RIGHT = 12;
const EDGE = 16;

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

interface PageOptions {
  labels: typeof DEFAULTS;
  showProductBar: boolean;
  showMute: boolean;
  showShare: boolean;
  productBarRadius: number;
  buttonRadius: number;
  titleTypography?: TTypography;
  priceTypography?: TTypography;
}

type PageColors = Record<"background" | "control" | "icon" | "productBarBorder" | "buyButton" | "buyLabel", string>;

interface ClipPageProps {
  clip: ClipReelItem;
  height: number;
  /** This page fills the screen and the screen is showing: it plays. */
  onScreen: boolean;
  muted: boolean;
  options: PageOptions;
  colors: PageColors;
  onToggleMute: () => void;
  onShare: (clip: ClipReelItem) => void;
  onBuy: (clip: ClipReelItem) => void;
}

function SideButton({
  icon,
  label,
  onPress,
  colors,
  radius,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  colors: PageColors;
  radius: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.sideButton, { backgroundColor: colors.control, borderRadius: radius }, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={26} color={colors.icon} />
    </Pressable>
  );
}

/**
 * One page of the reel: the video with its poster, the mute and share buttons, and the product bar.
 * Each page has its own player; only the page on screen plays. Leaving it pauses it and rewinds to
 * the cut's start, so coming back starts the clip again. A tap on the video pauses or resumes it.
 */
const ClipPage = memo(function ClipPage({ clip, height, onScreen, muted, options, colors, onToggleMute, onShare, onBuy }: ClipPageProps) {
  const { text, fontScaling } = useTheme();
  const isPartOfRecording = clip.startMs != null || clip.endMs != null;
  const startSeconds = Math.max(0, Number(clip.startMs) || 0) / 1000;
  const endSeconds = clip.endMs != null && Number.isFinite(clip.endMs) ? clip.endMs / 1000 : null;
  const [firstFrameShown, setFirstFrameShown] = useState(false);
  const [pausedByShopper, setPausedByShopper] = useState(false);

  const player = useVideoPlayer(clip.videoUrl, (instance) => {
    // The player's own looping only when the video is the clip; a cut from a longer recording loops
    // on its cut (below), or it would play on into the rest of the recording.
    instance.loop = !isPartOfRecording;
    instance.muted = muted;
  });

  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  // The cut's start, as soon as the recording has loaded (a time set before that is dropped). The web
  // player has no load event; the check below covers it.
  useEffect(() => {
    const loaded = player.addListener("sourceLoad", () => {
      if (startSeconds > 0) player.currentTime = startSeconds;
    });
    return () => loaded.remove();
  }, [player, startSeconds]);

  // Inside the cut: back to its start at its end, or if it is still well before it (the start seek
  // was dropped). Never touches the player in a cleanup: on unmount the player is released first.
  useEffect(() => {
    const checking = isPartOfRecording && onScreen;
    player.timeUpdateEventInterval = checking ? CUT_CHECK_SECONDS : 0;
    if (!checking) return;
    const ticked = player.addListener("timeUpdate", ({ currentTime }) => {
      // No end: the cut runs to the end of the recording, which only the loaded video knows.
      const end = endSeconds ?? player.duration;
      const pastEnd = end > 0 && currentTime >= end;
      if (pastEnd || currentTime < startSeconds - BEFORE_CUT_SLACK_SECONDS) player.currentTime = startSeconds;
    });
    return () => ticked.remove();
  }, [player, onScreen, isPartOfRecording, startSeconds, endSeconds]);

  // A pause is for the clip on screen: it ends when the shopper moves on.
  useEffect(() => {
    if (!onScreen) setPausedByShopper(false);
  }, [onScreen]);

  useEffect(() => {
    if (onScreen && !pausedByShopper) player.play();
    else player.pause();
    if (!onScreen) player.currentTime = startSeconds;
  }, [player, onScreen, pausedByShopper, startSeconds]);

  const product = clip.product;
  const showMute = options.showMute;
  const showShare = options.showShare && !!product;
  const sideButtonsShown = showMute || showShare;

  return (
    <View style={[{ height, backgroundColor: colors.background }, SNAP_TO_PAGE]}>
      <VideoView
        player={player}
        // A width and height, not just the four edges: on web the video is an element that otherwise
        // keeps its own size.
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
        onFirstFrameRender={() => setFirstFrameShown(true)}
      />
      {/* Over the video until it has a picture: before the first frame a video view can be black. */}
      {!!clip.posterUrl && !firstFrameShown && (
        <Image source={{ uri: clip.posterUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" transition={0} />
      )}

      {/* The video's own tap. The buttons and the product bar are its siblings, drawn above it. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={pausedByShopper ? options.labels.playLabel : options.labels.pauseLabel}
        onPress={() => setPausedByShopper((wasPaused) => !wasPaused)}
        style={[StyleSheet.absoluteFill, styles.center]}
      >
        {pausedByShopper && (
          <View style={[styles.playBadge, { backgroundColor: colors.control }]}>
            <Ionicons name="play" size={36} color={colors.icon} />
          </View>
        )}
      </Pressable>

      {sideButtonsShown && (
        <View style={styles.sideButtons}>
          {showMute && (
            <SideButton
              icon={muted ? "volume-mute" : "volume-high"}
              label={muted ? options.labels.unmuteLabel : options.labels.muteLabel}
              onPress={onToggleMute}
              colors={colors}
              radius={options.buttonRadius}
            />
          )}
          {showShare && (
            <SideButton
              icon="share-social-outline"
              label={options.labels.shareLabel}
              onPress={() => onShare(clip)}
              colors={colors}
              radius={options.buttonRadius}
            />
          )}
        </View>
      )}

      {options.showProductBar && !!product && (
        <View
          style={[
            styles.productBar,
            {
              right: sideButtonsShown ? RAIL_RIGHT + BUTTON + EDGE : EDGE,
              backgroundColor: colors.control,
              borderColor: colors.productBarBorder,
              borderRadius: options.productBarRadius,
            },
          ]}
        >
          {product.imageUrl ? (
            <Image source={{ uri: product.imageUrl }} style={styles.thumb} resizeMode="cover" transition={0} />
          ) : (
            <View style={[styles.thumb, { backgroundColor: colors.control }]} />
          )}
          <View style={styles.productText}>
            <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.icon }, text("body", { size: 14, weight: "600", lineHeight: 20 }, options.titleTypography)]}>
              {product.title}
            </Text>
            <Text allowFontScaling={fontScaling} style={[styles.price, { color: colors.icon }, text("body", { size: 14, weight: "700" }, options.priceTypography)]}>
              {product.price}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={options.labels.buyAccessibilityLabel
              .split("{buyLabel}")
              .join(options.labels.buyLabel)
              .split("{title}")
              .join(product.title)}
            onPress={() => onBuy(clip)}
            style={({ pressed }) => [styles.buyButton, { backgroundColor: colors.buyButton }, pressed && styles.pressedStrong]}
          >
            <Text allowFontScaling={fontScaling} style={[{ color: colors.buyLabel }, text("body", { size: 12.25, weight: "700" })]}>{options.labels.buyLabel}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
});

/**
 * The clips reel: full-screen videos, one per page, swiped vertically. Each page has the mute and
 * share buttons and a product bar with Buy; only the clip on screen plays, and a tap pauses it. A
 * FlashList pages through them, keeping about one page either side mounted, as each holds a player.
 * With no clips to show: a spinner while they load, else the message (empty or error) and Retry.
 * The screen passes the clips in, with their products formatted, and handles Buy, share and mute.
 */
export default function ClipReel01({
  clips = [],
  loading = false,
  error = false,
  paused = false,
  firstClipId,
  muted = true,
  onToggleMute,
  onShare,
  onBuy,
  onRetry,
  emptyLabel = DEFAULTS.emptyLabel,
  errorLabel = DEFAULTS.errorLabel,
  retryLabel = DEFAULTS.retryLabel,
  buyLabel = DEFAULTS.buyLabel,
  buyAccessibilityLabel = DEFAULTS.buyAccessibilityLabel,
  muteLabel = DEFAULTS.muteLabel,
  unmuteLabel = DEFAULTS.unmuteLabel,
  shareLabel = DEFAULTS.shareLabel,
  pauseLabel = DEFAULTS.pauseLabel,
  playLabel = DEFAULTS.playLabel,
  loadingLabel = DEFAULTS.loadingLabel,
  showProductBar = true,
  showMute = true,
  showShare = true,
  backgroundColor,
  controlColor,
  iconColor,
  productBarBorderColor,
  buyButtonColor,
  buyLabelColor,
  titleTypography,
  priceTypography,
  productBarRadius = 8,
  buttonRadius = 8,
}: ClipReel01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // The list's own height: a page fills it exactly, so paging lands on whole clips.
  const [pageHeight, setPageHeight] = useState(0);
  // The page the reel opened on, fixed when the clips first arrive; then the shopper's swipes decide.
  const openedOn = useRef<number | null>(null);
  if (openedOn.current === null && clips.length > 0) {
    const tapped = firstClipId ? clips.findIndex((clip) => clip.id === firstClipId) : -1;
    openedOn.current = Math.max(0, tapped);
  }
  const [swipedTo, setSwipedTo] = useState<number | null>(null);
  const currentPage = swipedTo ?? openedOn.current ?? 0;

  const colors = useMemo<PageColors>(
    () => ({
      background: getThemeValue(backgroundColor, "#000000"),
      control: getThemeValue(controlColor, "rgba(17,17,17,0.45)"),
      icon: getThemeValue(iconColor, "#FFFFFF"),
      productBarBorder: getThemeValue(productBarBorderColor, "rgba(255,255,255,0.3)"),
      buyButton: getThemeValue(buyButtonColor, "colors.primary"),
      buyLabel: getThemeValue(buyLabelColor, "colors.onPrimary"),
    }),
    [getThemeValue, backgroundColor, controlColor, iconColor, productBarBorderColor, buyButtonColor, buyLabelColor],
  );
  const options = useMemo<PageOptions>(
    () => ({
      labels: {
        emptyLabel,
        errorLabel,
        retryLabel,
        buyLabel,
        buyAccessibilityLabel,
        muteLabel,
        unmuteLabel,
        shareLabel,
        pauseLabel,
        playLabel,
        loadingLabel,
      },
      showProductBar,
      showMute,
      showShare,
      productBarRadius: clamp(productBarRadius, 0, 16, 8),
      buttonRadius: clamp(buttonRadius, 0, BUTTON / 2, 8),
      titleTypography,
      priceTypography,
    }),
    [emptyLabel, errorLabel, retryLabel, buyLabel, buyAccessibilityLabel, muteLabel, unmuteLabel, shareLabel, pauseLabel, playLabel, loadingLabel,
      showProductBar, showMute, showShare, productBarRadius, buttonRadius, titleTypography, priceTypography],
  );

  // Pages get callbacks with one identity for the reel's life, reading the screen's latest ones.
  const latestCallbacks = useRef({ onToggleMute, onShare, onBuy });
  latestCallbacks.current = { onToggleMute, onShare, onBuy };
  const toggleMute = useCallback(() => latestCallbacks.current.onToggleMute?.(), []);
  const share = useCallback((clip: ClipReelItem) => latestCallbacks.current.onShare?.(clip), []);
  const buy = useCallback((clip: ClipReelItem) => latestCallbacks.current.onBuy?.(clip), []);

  // From the scroll position, not "which items are visible": paging snaps, so this changes once per
  // page and never names two clips at once mid-swipe.
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pageHeight > 0) setSwipedTo(Math.round(event.nativeEvent.contentOffset.y / pageHeight));
    },
    [pageHeight],
  );
  const onLayout = useCallback((event: LayoutChangeEvent) => setPageHeight(event.nativeEvent.layout.height), []);

  const pageOnScreen = paused ? -1 : Math.min(currentPage, clips.length - 1);
  const renderItem = useCallback<ListRenderItem<ClipReelItem>>(
    ({ item, index }) => (
      // Keyed by clip: a reused cell starts its next clip with a new player, poster and pause.
      <ClipPage
        key={item.id}
        clip={item}
        height={pageHeight}
        onScreen={index === pageOnScreen}
        muted={muted}
        options={options}
        colors={colors}
        onToggleMute={toggleMute}
        onShare={share}
        onBuy={buy}
      />
    ),
    [pageHeight, pageOnScreen, muted, options, colors, toggleMute, share, buy],
  );

  // One root that measures from its first render: the states and the reel swap inside it, so the
  // reel never waits for a layout event that a same-sized view doesn't send again.
  const hasClips = clips.length > 0;
  return (
    <View style={[styles.root, { backgroundColor: hasClips ? colors.background : getThemeValue("colors.background") }]} onLayout={onLayout}>
      {!hasClips ? (
        <View style={styles.state}>
          {loading ? (
            <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={loadingLabel} color={colors.buyButton} />
          ) : (
            <>
              <Text allowFontScaling={fontScaling} style={[styles.message, { color: "#707070" }, text("body", { size: 14 })]}>
                {error ? errorLabel : emptyLabel}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={onRetry}
                style={({ pressed }) => [styles.retry, { backgroundColor: colors.buyButton }, pressed && styles.pressed]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: colors.buyLabel }, text("body", { size: 14, weight: "600" })]}>{retryLabel}</Text>
              </Pressable>
            </>
          )}
        </View>
      ) : pageHeight > 0 ? (
        <FlashList
          data={clips}
          keyExtractor={(clip) => clip.id}
          renderItem={renderItem}
          initialScrollIndex={openedOn.current ?? 0}
          pagingEnabled
          snapToInterval={pageHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          // One page beyond the screen: the next clip is loading before the swipe reaches it.
          drawDistance={pageHeight}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  state: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  message: { textAlign: "center" },
  retry: { borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  pressed: { opacity: 0.7 },
  pressedStrong: { opacity: 0.8 },
  center: { alignItems: "center", justifyContent: "center" },
  video: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  playBadge: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center" },
  sideButtons: { position: "absolute", bottom: EDGE, right: RAIL_RIGHT, gap: 8 },
  sideButton: { width: BUTTON, height: BUTTON, alignItems: "center", justifyContent: "center" },
  productBar: {
    position: "absolute",
    bottom: EDGE,
    left: EDGE,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 8,
    borderWidth: 1,
  },
  thumb: { width: 56, height: 72, borderRadius: 4 },
  productText: { flex: 1 },
  price: { paddingTop: 2 },
  buyButton: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
});
