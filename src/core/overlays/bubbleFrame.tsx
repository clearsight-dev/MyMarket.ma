import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, PanResponder, Pressable, StyleSheet, View, type LayoutRectangle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";

/** Production Amber's bubble: 128 wide, portrait 9:16, the shape the hosts record in. */
const WIDTH = 128;
const HEIGHT = Math.round((WIDTH * 16) / 9);
/** From the screen's edges, the safe areas and the tab bar. */
const MARGIN = 12;
/** Room kept for the tab bar at the bottom (the safe area's inset doesn't include it). */
const TAB_BAR_ROOM = 56;
/** A finger that moves this far is dragging the bubble, not tapping it. */
const DRAG_START = 6;
/** White on the video, as the Replay and Live screens' buttons. */
const ON_VIDEO = "#FFFFFF";

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

export interface BubbleFrameProps {
  /** The show's poster, under the video, so the bubble isn't black while the picture arrives. */
  posterUrl: string | null;
  /** A tap on the bubble: back to the show's screen. */
  onOpen: () => void;
  /** ✕: the show stops and the bubble closes. */
  onClose: () => void;
  /** Screen-reader words for the tap and for ✕. */
  openLabel: string;
  closeLabel: string;
  /** The video. Drawn under the tap, which it must not take (it is wrapped in a view that lets touches through). */
  children: ReactNode;
}

/**
 * The floating bubble's frame, shared by the replay's bubble (`ReplayBubble`) and the live show's
 * (`LiveBubble`): production Amber's `PipBubbleFrame`, rebuilt. Each bubble draws its own video inside
 * it and says what a tap and ✕ do; the frame does the rest, the same for both. An app overlay beside the
 * navigator, not a tile.
 *
 * - **Draggable**, and on release it snaps to the nearer side, kept clear of the safe areas and the
 *   tab bar. It starts at the bottom right each time it opens: mount it only while the bubble is up.
 * - **A tap** calls `onOpen`; **✕** calls `onClose`. An expand mark in the opposite corner says the
 *   whole bubble opens the show.
 * - The poster sits under the video, so the bubble isn't black while it loads.
 * - Hidden, and letting touches through, until the overlay has been measured and the bubble is in its
 *   corner.
 */
export function BubbleFrame({ posterUrl, onOpen, onClose, openLabel, closeLabel, children }: BubbleFrameProps) {
  const { getThemeValue } = useTheme();
  const insets = useSafeAreaInsets();
  const chipColor = getThemeValue("colors.scrim");

  /**
   * The room the bubble moves in, from the overlay's own layout rather than `Dimensions` (production
   * found `Dimensions` stale after a system picture-in-picture window on Android). None until the first
   * layout, and the bubble stays hidden till then.
   */
  const [frame, setFrame] = useState<LayoutRectangle | null>(null);
  const edges = useMemo(() => {
    const top = insets.top + MARGIN;
    const right = (frame?.width ?? 0) - WIDTH - MARGIN;
    const bottom = (frame?.height ?? 0) - insets.bottom - TAB_BAR_ROOM - HEIGHT - MARGIN;
    // Never inverted, so the clamps below stay sane on a window smaller than the bubble.
    return { left: MARGIN, right: Math.max(MARGIN, right), top, bottom: Math.max(top, bottom) };
  }, [frame?.width, frame?.height, insets.top, insets.bottom]);

  // Where the bubble rests: held here as well as in the animated value, which can't be read back.
  const resting = useRef({ x: edges.right, y: edges.bottom });
  const position = useRef(new Animated.ValueXY(resting.current)).current;
  // The gesture is made once; it reads the edges from here, at the moment it fires.
  const edgesNow = useRef(edges);
  edgesNow.current = edges;
  /** The shopper has put it somewhere: a new layout keeps it there, pulled inside the new edges. */
  const moved = useRef(false);
  /**
   * A drag is under way or has just ended. On web the mouse's release over the bubble, which followed
   * it, is also a click on it, and opened the show at the end of every drag (seen in the preview).
   */
  const dragging = useRef(false);

  // A new layout (the first one, a rotation): the bubble goes to its corner, or stays where the shopper
  // put it. Before paint, so it is never seen where it was.
  useLayoutEffect(() => {
    const next = moved.current
      ? { x: clamp(resting.current.x, edges.left, edges.right), y: clamp(resting.current.y, edges.top, edges.bottom) }
      : { x: edges.right, y: edges.bottom };
    if (next.x === resting.current.x && next.y === resting.current.y) return;
    resting.current = next;
    position.setValue(next);
  }, [edges, position]);

  const drag = useMemo(() => {
    // After the click that may follow the release, which comes in the same turn.
    const dragEnded = () =>
      setTimeout(() => {
        dragging.current = false;
      }, 0);
    return PanResponder.create({
      // Only once it is clearly a drag, so a tap still reaches the bubble's button.
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > DRAG_START || Math.abs(gesture.dy) > DRAG_START,
      onPanResponderGrant: () => {
        dragging.current = true;
        position.setOffset(resting.current);
        position.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: position.x, dy: position.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_event, gesture) => {
        position.flattenOffset();
        moved.current = true;
        const { left, right, top, bottom } = edgesNow.current;
        const x = resting.current.x + gesture.dx;
        const y = resting.current.y + gesture.dy;
        // The nearer side: the bubble's middle against the middle of the room it moves in.
        const snapped = { x: x + WIDTH / 2 < (left + right + WIDTH) / 2 ? left : right, y: clamp(y, top, bottom) };
        resting.current = snapped;
        Animated.spring(position, { toValue: snapped, useNativeDriver: false, friction: 8, tension: 70 }).start();
        dragEnded();
      },
      onPanResponderTerminate: () => {
        dragEnded();
        position.flattenOffset();
        Animated.spring(position, { toValue: resting.current, useNativeDriver: false, friction: 8, tension: 70 }).start();
      },
    });
  }, [position]);

  return (
    <View
      pointerEvents="box-none"
      style={StyleSheet.absoluteFill}
      onLayout={(event) => {
        const next = event.nativeEvent.layout;
        setFrame((current) => (current?.width === next.width && current?.height === next.height ? current : next));
      }}
    >
      {/* Drawn from the first render, so the video view is up in the same commit as the bubble (on web the
          replay player seeks and plays the views it has then); hidden until the room is measured and it is
          in its corner. */}
      <Animated.View
        {...drag.panHandlers}
        pointerEvents={frame ? "auto" : "none"}
        style={[styles.bubble, !frame && styles.notPlacedYet, { transform: position.getTranslateTransform() }]}
      >
        {/* The picture is clipped to the rounded corners inside; the shadow is drawn outside, where a clip would cut it off. */}
        <View style={styles.picture}>
          {posterUrl ? <Image source={{ uri: posterUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" transition={0} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={openLabel}
            onPress={() => {
              if (!dragging.current) onOpen();
            }}
            style={StyleSheet.absoluteFill}
          >
            {/* Not touchable, or the native video view keeps the tap meant for the bubble. */}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {children}
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            hitSlop={8}
            onPress={onClose}
            style={({ pressed }) => [styles.chip, styles.close, { backgroundColor: chipColor }, pressed && styles.pressed]}
          >
            <Ionicons name="close" size={14} color={ON_VIDEO} />
          </Pressable>
          {/* Says a tap opens it; not a button of its own, as the whole bubble is. */}
          <View pointerEvents="none" style={[styles.chip, styles.openHint, { backgroundColor: chipColor }]}>
            <Ionicons name="expand" size={13} color={ON_VIDEO} />
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: "absolute",
    top: 0,
    left: 0,
    width: WIDTH,
    height: HEIGHT,
    borderRadius: 12,
    backgroundColor: "#000000",
    // Production's, tuned on a device: any lighter and the bubble reads as part of the screen behind it.
    shadowColor: "#000000",
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  picture: { ...StyleSheet.absoluteFillObject, borderRadius: 12, overflow: "hidden", backgroundColor: "#000000" },
  chip: { position: "absolute", width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  // Opposite corners, so a thumb reaching for one is nowhere near the other.
  close: { top: 4, right: 4 },
  openHint: { bottom: 4, right: 4 },
  pressed: { opacity: 0.5 },
  notPlacedYet: { opacity: 0 },
});
