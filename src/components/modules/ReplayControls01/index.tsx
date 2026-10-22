import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from "react-native";
import { useTheme } from "@/core/providers";

export interface ReplayControls01Props {
  llPath?: string;
  /**
   * Shown now. Turning false fades the controls out (at once with reduce motion); hidden, they take no
   * touches and screen readers skip them. **While the show isn't playing they stay up whatever this says**
   * (ENG-953, 2026-10-22): a paused show has no play mark in the middle, so its controls are its Play.
   */
  visible?: boolean;
  /** Where the recording is, in milliseconds. While the shopper drags, the screen passes the drag back here. */
  positionMs?: number;
  /** How long the recording is. 0 while it isn't known: the bar can't be dragged yet. */
  durationMs?: number;
  playing?: boolean;
  /** Called all the way through a drag along the bar, so the screen can follow it (the product on screen especially). */
  onScrub?: (positionMs: number) => void;
  /** The drag ended here: go there. */
  onSeek?: (positionMs: number) => void;
  /** A skip button: back (negative) or forward, in milliseconds. */
  onSkip?: (changeMs: number) => void;
  onTogglePlay?: () => void;

  /** How far each skip button moves, 5–30 seconds. */
  skipSeconds?: TNumber;
  showSkipButtons?: TBoolean;
  /** The time so far and the length, either side of the bar. */
  showTimes?: TBoolean;

  /** For screen readers. */
  playLabel?: TText;
  pauseLabel?: TText;
  /** `{seconds}` becomes the skip. */
  skipBackLabel?: TText;
  skipForwardLabel?: TText;
  /** For screen readers: the bar. */
  seekBarLabel?: TText;
  /** For screen readers: where the bar is. `{position}` and `{duration}` become times. */
  seekBarValueLabel?: TText;

  /** The round buttons' fill. Default: see-through dark, rgba(17,17,17,0.45). */
  buttonColor?: TColor;
  /** Default: white, #FFFFFF. */
  iconColor?: TColor;
  /** The bar's played part and its knob. Default: white, #FFFFFF. */
  trackColor?: TColor;
  /** The bar's part still to play. Default: white at 30%, rgba(255,255,255,0.3). */
  trackBackgroundColor?: TColor;
  /** Default: white, #FFFFFF. */
  timeColor?: TColor;
  timeTypography?: TTypography;
  /** Padding and margin. Default: 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  playLabel: "Play",
  pauseLabel: "Pause",
  skipBackLabel: "Back {seconds} seconds",
  skipForwardLabel: "Forward {seconds} seconds",
  seekBarLabel: "Playback position",
  seekBarValueLabel: "{position} of {duration}",
  skipSeconds: 10,
};

const SPACING: TSpacing = { paddingRight: 12, paddingLeft: 12 };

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
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** "1:12:23" for an hour-long recording, "12:23" otherwise. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

const TRACK_HEIGHT = 4;
const KNOB_SIZE = 13;
/** Room above and below the thin bar, so it is an easy target. */
const TRACK_TOUCH_PADDING = 12;
/** Fits "1:12:23": both times keep this width, so the bar doesn't move as the digits change. */
const TIME_WIDTH = 52;
const FADE_MS = 200;
const NATIVE_DRIVER = Platform.OS !== "web";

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
 * A recording's playback controls, on the video: back and forward by a few seconds, play and pause,
 * and a bar to drag through the show with the time so far and its length. While the shopper drags the
 * bar the screen follows the finger (`onScrub`, so the product on screen follows too) and goes there
 * when the finger lifts (`onSeek`). The screen decides when they show; they fade in and out (at once
 * with reduce motion). Screen readers adjust the bar by a skip at a time. Each control has a test id
 * (`replay-…`), so end-to-end flows find it the same way on iOS and Android.
 */
export default function ReplayControls01({
  visible = true,
  positionMs = 0,
  durationMs = 0,
  playing = false,
  onScrub,
  onSeek,
  onSkip,
  onTogglePlay,
  skipSeconds,
  showSkipButtons = true,
  showTimes = true,
  playLabel = DEFAULTS.playLabel,
  pauseLabel = DEFAULTS.pauseLabel,
  skipBackLabel = DEFAULTS.skipBackLabel,
  skipForwardLabel = DEFAULTS.skipForwardLabel,
  seekBarLabel = DEFAULTS.seekBarLabel,
  seekBarValueLabel = DEFAULTS.seekBarValueLabel,
  buttonColor,
  iconColor,
  trackColor,
  trackBackgroundColor,
  timeColor,
  timeTypography,
  spacing,
}: ReplayControls01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const reduceMotion = useReduceMotion();
  // Paused, they stay up: the bottom Play is the only one (ENG-953, "Bottom controls only").
  const shown = visible !== false || !playing;

  // Fades only when the screen shows or hides them: at once with reduce motion.
  const opacity = useRef(new Animated.Value(shown ? 1 : 0)).current;
  const shownBefore = useRef(shown);
  useEffect(() => {
    if (shownBefore.current === shown) return;
    shownBefore.current = shown;
    if (reduceMotion) opacity.setValue(shown ? 1 : 0);
    else Animated.timing(opacity, { toValue: shown ? 1 : 0, duration: FADE_MS, useNativeDriver: NATIVE_DRIVER }).start();
  }, [shown, reduceMotion, opacity]);

  const skipMs = clamp(skipSeconds, 5, 30, DEFAULTS.skipSeconds) * 1000;
  const skipWords = String(skipMs / 1000);
  const duration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
  const position = Number.isFinite(positionMs) ? Math.min(Math.max(0, positionMs), duration || Math.max(0, positionMs)) : 0;
  const progress = duration > 0 ? position / duration : 0;

  // The bar's width, and everything the drag reads at the moment it fires: the drag is made once.
  const [trackWidth, setTrackWidth] = useState(0);
  const latest = useRef({ trackWidth, duration, onScrub, onSeek });
  latest.current = { trackWidth, duration, onScrub, onSeek };
  /** Where on the bar the finger came down, and where it is now. */
  const drag = useRef({ startX: 0, positionMs: 0 });

  const responder = useMemo(() => {
    const positionAt = (x: number) => {
      const { trackWidth: width, duration: length } = latest.current;
      return Math.min(1, Math.max(0, x / width)) * length;
    };
    const canDrag = () => latest.current.trackWidth > 0 && latest.current.duration > 0;
    const finish = () => {
      if (canDrag()) latest.current.onSeek?.(drag.current.positionMs);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => canDrag(),
      onMoveShouldSetPanResponder: () => canDrag(),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event: GestureResponderEvent) => {
        // The bar's own coordinates, once, where the finger lands.
        drag.current.startX = event.nativeEvent.locationX;
        drag.current.positionMs = positionAt(drag.current.startX);
        latest.current.onScrub?.(drag.current.positionMs);
      },
      onPanResponderMove: (_event, gesture) => {
        // From where it landed plus how far it has moved: `locationX` mid-drag is relative to whatever
        // view is under the finger, and is wrong once the finger leaves the bar.
        drag.current.positionMs = positionAt(drag.current.startX + gesture.dx);
        latest.current.onScrub?.(drag.current.positionMs);
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    });
  }, []);

  const colors = {
    button: getThemeValue(buttonColor, "rgba(17,17,17,0.45)"),
    icon: getThemeValue(iconColor, "#FFFFFF"),
    track: getThemeValue(trackColor, "#FFFFFF"),
    trackBackground: getThemeValue(trackBackgroundColor, "rgba(255,255,255,0.3)"),
    time: getThemeValue(timeColor, "#FFFFFF"),
  };
  const timeStyle = [styles.time, { color: colors.time }, text("caption", { size: 12, weight: "500" }, timeTypography)];
  const valueWords = (seekBarValueLabel || DEFAULTS.seekBarValueLabel)
    .split("{position}")
    .join(formatClock(position))
    .split("{duration}")
    .join(formatClock(duration));

  const onBarAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === "increment") onSkip?.(skipMs);
    if (event.nativeEvent.actionName === "decrement") onSkip?.(-skipMs);
  };

  return (
    <Animated.View
      pointerEvents={shown ? "box-none" : "none"}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? "auto" : "no-hide-descendants"}
      style={[spacingStyle(spacing, SPACING), { opacity }]}
    >
      <View style={styles.buttons}>
        {showSkipButtons !== false ? (
          <Pressable
            testID="replay-skip-back-button"
            accessibilityRole="button"
            accessibilityLabel={(skipBackLabel || DEFAULTS.skipBackLabel).split("{seconds}").join(skipWords)}
            hitSlop={8}
            onPress={() => onSkip?.(-skipMs)}
            style={({ pressed }) => [styles.skip, { backgroundColor: colors.button }, pressed && styles.pressed]}
          >
            <Ionicons name="play-back" size={17} color={colors.icon} />
          </Pressable>
        ) : null}
        <Pressable
          testID="replay-play-pause-button"
          accessibilityRole="button"
          accessibilityLabel={playing ? pauseLabel || DEFAULTS.pauseLabel : playLabel || DEFAULTS.playLabel}
          hitSlop={8}
          onPress={onTogglePlay}
          style={({ pressed }) => [styles.play, { backgroundColor: colors.button }, pressed && styles.pressed]}
        >
          {/* The play glyph leans left; a nudge puts it on the circle's centre. */}
          <Ionicons name={playing ? "pause" : "play"} size={22} color={colors.icon} style={playing ? null : styles.playNudge} />
        </Pressable>
        {showSkipButtons !== false ? (
          <Pressable
            testID="replay-skip-forward-button"
            accessibilityRole="button"
            accessibilityLabel={(skipForwardLabel || DEFAULTS.skipForwardLabel).split("{seconds}").join(skipWords)}
            hitSlop={8}
            onPress={() => onSkip?.(skipMs)}
            style={({ pressed }) => [styles.skip, { backgroundColor: colors.button }, pressed && styles.pressed]}
          >
            <Ionicons name="play-forward" size={17} color={colors.icon} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.barRow}>
        {showTimes !== false ? (
          <Text allowFontScaling={fontScaling} style={timeStyle}>
            {formatClock(position)}
          </Text>
        ) : null}
        <View
          testID="replay-seek-bar"
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={seekBarLabel || DEFAULTS.seekBarLabel}
          accessibilityValue={{ min: 0, max: Math.round(duration / 1000), now: Math.round(position / 1000), text: valueWords }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={onBarAction}
          style={styles.barTouchArea}
          onLayout={(event: LayoutChangeEvent) => setTrackWidth(event.nativeEvent.layout.width)}
          {...responder.panHandlers}
        >
          <View pointerEvents="none" style={[styles.bar, { backgroundColor: colors.trackBackground }]}>
            <View style={[styles.bar, { width: `${progress * 100}%`, backgroundColor: colors.track }]} />
          </View>
          <View
            pointerEvents="none"
            style={[styles.knob, { left: Math.max(0, progress * trackWidth - KNOB_SIZE / 2), backgroundColor: colors.track }]}
          />
        </View>
        {showTimes !== false ? (
          <Text allowFontScaling={fontScaling} style={[timeStyle, styles.timeRight]}>
            {formatClock(duration)}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  buttons: { marginBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 20 },
  skip: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  play: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  playNudge: { marginLeft: 2 },
  barRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  time: { minWidth: TIME_WIDTH },
  timeRight: { textAlign: "right" },
  barTouchArea: { flex: 1, paddingVertical: TRACK_TOUCH_PADDING },
  bar: { height: TRACK_HEIGHT, borderRadius: TRACK_HEIGHT / 2 },
  knob: {
    position: "absolute",
    top: TRACK_TOUCH_PADDING + TRACK_HEIGHT / 2 - KNOB_SIZE / 2,
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
  },
  pressed: { opacity: 0.7 },
});
