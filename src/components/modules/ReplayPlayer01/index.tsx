import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TText } from "@tiledev/types";
import { Image } from "@tiledev/react-native-performant-image";
import { VideoView, type VideoPlayer } from "expo-video";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
} from "react-native";
import { useTheme } from "@/core/providers";

/** One recording in the feed, as the player draws it. */
export interface ReplayShow {
  id: string;
  /** Shown until the video has its first picture, and while the show slides in. */
  posterUrl?: string | null;
}

export interface ReplayPlayer01Props {
  llPath?: string;
  /** The screen shows the player now (false: the "no recording" state shows instead). Nothing renders otherwise. */
  visible?: boolean;
  /** The recording on screen. None yet: a spinner, while the screen finds it. */
  show?: ReplayShow | null;
  /** The recordings above and below it in the feed: their posters slide in while the shopper drags. */
  previousShow?: ReplayShow | null;
  nextShow?: ReplayShow | null;
  /** The screen's one video player, playing `show`. */
  player?: VideoPlayer | null;
  /** The video has its first picture: the poster comes off. */
  videoReady?: boolean;
  /** The video is loading or waiting for data: a spinner over the picture. */
  buffering?: boolean;
  /** The shopper paused the show: a play mark in the middle of the picture until it plays again, as the clips reel's. */
  paused?: boolean;
  /** The video drew its first picture. */
  onVideoFirstFrame?: () => void;
  /** A tap on the video: pause or play the show, as the clips reel does (the screen shows the playback controls with it). */
  onTapVideo?: () => void;
  /** Dragged up far enough: the next recording. */
  onSwipeToNext?: () => void;
  /** Dragged down far enough: the previous recording. */
  onSwipeToPrevious?: () => void;

  /** Swipe up and down between recordings. Off: one recording only. */
  swipeEnabled?: TBoolean;
  /**
   * For screen readers: what a tap on the video does. The playback controls' button stays the control
   * that says whether the show is playing; this names the tap, so neither is read as the other.
   */
  tapLabel?: TText;
  /** For screen readers: the action that moves to the next recording (a swipe isn't possible with VoiceOver on). */
  nextShowLabel?: TText;
  previousShowLabel?: TText;
  /** For screen readers: the spinner. */
  loadingLabel?: TText;

  /** Behind the video and around a poster. */
  backgroundColor?: TColor;
  spinnerColor?: TColor;
  /** The circle of the play mark while the show is paused. */
  playBadgeColor?: TColor;
  /** The play mark's triangle, on that circle. */
  playBadgeIconColor?: TColor;
}

const DEFAULTS = {
  tapLabel: "Pause or play the recording",
  nextShowLabel: "Next show",
  previousShowLabel: "Previous show",
  loadingLabel: "Loading the show",
};

/** How far a drag goes before it means "the next one": a fifth of the screen, or a quick flick. */
const COMMIT_SHARE = 0.18;
/** A flick: points per millisecond (900 a second). */
const COMMIT_SPEED = 0.9;
/** A drag starts only when the finger has clearly moved up or down, so a tap stays a tap. */
const DRAG_START = 14;
/** At either end of the feed the page follows the finger at a third of its movement: there is no more. */
const END_RESISTANCE = 3;
const SLIDE_MS = 220;
/** If the screen doesn't move on to the show after a committed swipe, the page goes back after this. */
const PUT_BACK_AFTER_MS = 600;
/** Transforms on the native driver; react-native-web has none. */
const NATIVE_DRIVER = Platform.OS !== "web";

/** A colour from the Live Layer, or the default when it isn't one (a bad publish still draws). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

/** Whether the phone asks for less motion (iOS Reduce Motion, Android's Remove animations). */
function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(!!enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => setReduceMotion(!!enabled));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduceMotion;
}

/**
 * A recorded show playing full screen, with the archive above and below it: drag up for the next
 * recording, down for the one before, as reels do. The drag carries the picture and the neighbour's
 * poster follows from the screen's edge; letting go past a fifth of the screen (or flicking) slides it
 * in, else it springs back. One player for the whole feed: after a swipe the screen plays the new show
 * on the same player, and its poster stays over the picture until the video has its first frame, so
 * the shopper sees the poster they swiped to start playing. A tap pauses or plays the show, as the
 * clips reel's does (decided 2026-10-20, Head of Engineering), and while it is paused a play mark sits
 * in the middle of the picture, the reel's; the screen also shows the playback controls (another tile)
 * on each tap. With reduce motion on, a swipe lands without sliding. Screen readers get "next show" and
 * "previous show" actions in place of the swipe.
 */
export default function ReplayPlayer01({
  visible = true,
  show = null,
  previousShow = null,
  nextShow = null,
  player = null,
  videoReady = false,
  buffering = false,
  paused = false,
  onVideoFirstFrame,
  onTapVideo,
  onSwipeToNext,
  onSwipeToPrevious,
  swipeEnabled = true,
  tapLabel = DEFAULTS.tapLabel,
  nextShowLabel = DEFAULTS.nextShowLabel,
  previousShowLabel = DEFAULTS.previousShowLabel,
  loadingLabel = DEFAULTS.loadingLabel,
  backgroundColor = "#000000",
  spinnerColor = "#FFFFFF",
  playBadgeColor = "colors.scrim",
  playBadgeIconColor = "#FFFFFF",
}: ReplayPlayer01Props) {
  const { getThemeValue } = useTheme();
  const reduceMotion = useReduceMotion();
  // The player's own height: a swipe moves the picture by exactly this much, and the neighbours wait there.
  const [pageHeight, setPageHeight] = useState(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => setPageHeight(event.nativeEvent.layout.height), []);
  const slide = useRef(new Animated.Value(0)).current;

  const canSwipe = swipeEnabled !== false;
  const hasNext = canSwipe && !!nextShow;
  const hasPrevious = canSwipe && !!previousShow;

  // The gesture is made once; it reads what it needs from here, at the moment it fires.
  const latest = useRef({ hasNext, hasPrevious, pageHeight, reduceMotion, onSwipeToNext, onSwipeToPrevious, canSwipe });
  latest.current = { hasNext, hasPrevious, pageHeight, reduceMotion, onSwipeToNext, onSwipeToPrevious, canSwipe };
  const putBackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const springBack = useCallback(() => {
    if (latest.current.reduceMotion) slide.setValue(0);
    else Animated.spring(slide, { toValue: 0, useNativeDriver: NATIVE_DRIVER, bounciness: 4 }).start();
  }, [slide]);

  const commit = useCallback(
    (direction: "next" | "previous") => {
      const { pageHeight: height, reduceMotion: noMotion } = latest.current;
      const land = () => {
        const { onSwipeToNext: toNext, onSwipeToPrevious: toPrevious } = latest.current;
        (direction === "next" ? toNext : toPrevious)?.();
        // The page is put back to rest when the new show renders (below); this only covers a screen that
        // didn't move on.
        if (putBackTimer.current) clearTimeout(putBackTimer.current);
        putBackTimer.current = setTimeout(() => slide.setValue(0), PUT_BACK_AFTER_MS);
      };
      if (noMotion) {
        land();
        return;
      }
      Animated.timing(slide, { toValue: direction === "next" ? -height : height, duration: SLIDE_MS, useNativeDriver: NATIVE_DRIVER }).start(
        ({ finished }) => {
          if (finished) land();
        },
      );
    },
    [slide],
  );

  // Back to rest once the new show is the one drawn: before paint, so the offset the slide left is never seen.
  const showId = show?.id ?? null;
  useLayoutEffect(() => {
    if (putBackTimer.current) clearTimeout(putBackTimer.current);
    putBackTimer.current = null;
    slide.setValue(0);
  }, [showId, slide]);
  useEffect(
    () => () => {
      if (putBackTimer.current) clearTimeout(putBackTimer.current);
    },
    [],
  );

  const pan = useMemo(
    () =>
      PanResponder.create({
        // Only an up-or-down drag, taken from the tap underneath once it is clearly one.
        onMoveShouldSetPanResponderCapture: (_event, gesture) =>
          latest.current.canSwipe && Math.abs(gesture.dy) > DRAG_START && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_event, gesture) => {
          let distance = gesture.dy;
          if (distance < 0 && !latest.current.hasNext) distance /= END_RESISTANCE;
          if (distance > 0 && !latest.current.hasPrevious) distance /= END_RESISTANCE;
          slide.setValue(distance);
        },
        onPanResponderRelease: (_event, gesture) => {
          const { hasNext: canGoNext, hasPrevious: canGoBack, pageHeight: height } = latest.current;
          if (canGoNext && (gesture.dy < -height * COMMIT_SHARE || gesture.vy < -COMMIT_SPEED)) commit("next");
          else if (canGoBack && (gesture.dy > height * COMMIT_SHARE || gesture.vy > COMMIT_SPEED)) commit("previous");
          else springBack();
        },
        onPanResponderTerminate: () => springBack(),
      }),
    [slide, commit, springBack],
  );

  const actions = useMemo(
    () => [
      ...(hasNext ? [{ name: "next", label: nextShowLabel || DEFAULTS.nextShowLabel }] : []),
      ...(hasPrevious ? [{ name: "previous", label: previousShowLabel || DEFAULTS.previousShowLabel }] : []),
    ],
    [hasNext, hasPrevious, nextShowLabel, previousShowLabel],
  );
  const onAccessibilityAction = useCallback(
    (event: AccessibilityActionEvent) => {
      if (event.nativeEvent.actionName === "next" && latest.current.hasNext) commit("next");
      if (event.nativeEvent.actionName === "previous" && latest.current.hasPrevious) commit("previous");
    },
    [commit],
  );

  if (!visible) return null;
  const background = getThemeValue(colorOr(backgroundColor, "#000000"));
  const spinner = (
    <ActivityIndicator
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={loadingLabel || DEFAULTS.loadingLabel}
      color={getThemeValue(colorOr(spinnerColor, "#FFFFFF"))}
      size="large"
    />
  );

  // One root that measures from its first render, with every state inside it.
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: background }]} onLayout={onLayout}>
      {!show ? (
        <View style={[StyleSheet.absoluteFill, styles.center]}>{spinner}</View>
      ) : (
        <>
          {/* The neighbours' posters, waiting at the screen's edges and following the drag. */}
          {hasPrevious && pageHeight > 0 ? (
            <NeighbourPoster show={previousShow} background={background} translateY={Animated.add(slide, -pageHeight)} />
          ) : null}
          {hasNext && pageHeight > 0 ? (
            <NeighbourPoster show={nextShow} background={background} translateY={Animated.add(slide, pageHeight)} />
          ) : null}

          {/* The drag moves the picture only: the header and controls are other tiles, drawn at rest above it.
              The test id names the app's own video area on both phones (their player views read differently). */}
          <Animated.View testID="replay-video" style={[StyleSheet.absoluteFill, { transform: [{ translateY: slide }] }]}>
            {player ? (
              <VideoView
                player={player}
                // A width and height, not just the edges: on web the video is an element that otherwise keeps its own size.
                style={styles.video}
                contentFit="cover"
                nativeControls={false}
                allowsPictureInPicture={false}
                onFirstFrameRender={onVideoFirstFrame}
              />
            ) : null}
            {!videoReady && show.posterUrl ? (
              <Image source={{ uri: show.posterUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" transition={0} />
            ) : null}
            {buffering ? (
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
                {spinner}
              </View>
            ) : null}
            {/* Above the video, a sibling not a parent: Android's video view answers touches itself. */}
            <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tapLabel || DEFAULTS.tapLabel}
                accessibilityActions={actions}
                onAccessibilityAction={onAccessibilityAction}
                onPress={onTapVideo}
                style={[StyleSheet.absoluteFill, styles.center]}
              >
                {/* Paused, the clips reel's play mark: a tap anywhere plays again. Not over the spinner. */}
                {paused && !buffering ? (
                  <View
                    testID="replay-play-badge"
                    style={[styles.playBadge, { backgroundColor: getThemeValue(colorOr(playBadgeColor, "colors.scrim")) }]}
                  >
                    <Ionicons name="play" size={36} color={getThemeValue(colorOr(playBadgeIconColor, "#FFFFFF"))} />
                  </View>
                ) : null}
              </Pressable>
            </View>
          </Animated.View>
        </>
      )}
    </View>
  );
}

/** A neighbour's poster: an image only, until a swipe makes it the show on screen. */
function NeighbourPoster({
  show,
  background,
  translateY,
}: {
  show: ReplayShow | null;
  background: string;
  translateY: Animated.AnimatedAddition<number>;
}) {
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: background, transform: [{ translateY }] }]}>
      {show?.posterUrl ? <Image source={{ uri: show.posterUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" transition={0} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  video: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  // The clips reel's play mark, the same size.
  playBadge: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center" },
});
