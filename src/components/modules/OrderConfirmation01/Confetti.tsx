import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, I18nManager, Platform, StyleSheet, View, useWindowDimensions } from "react-native";

/**
 * The burst's colours: the engine widget's own, deliberately not the brand's. Drawn in a
 * brand's two or three colours a celebration is monochrome for most stores.
 */
const COLORS = ["#eb0004", "#fef308", "#0674cb", "#a50308"];
/** Rise: fast out of the top, then slowing into the peak. */
const RISE_MS = 350;
/** Fall: speeding up, all the way past the bottom edge. */
const FALL_MS = 3000;
/** Every piece peaks at least this far up the screen, so the field never stays bunched. */
const LOWEST_PEAK = 0.7;
/** Android needs a perspective for the turns to read as tumbling rather than squashing. */
const ANDROID_PERSPECTIVE = 100;

interface Piece {
  across: number;
  peak: number;
  sway: number;
  turns: { x: number; y: number; z: number };
  color: string;
  width: number;
  height: number;
  round: boolean;
}

const between = (low: number, high: number) => low + Math.random() * (high - low);

export interface ConfettiProps {
  /** How many pieces. */
  count: number;
}

/**
 * One burst of confetti from the top centre of the screen (the ui-kit's `Confetti01`, with its physics):
 * one animated value runs 0 → 1 → 2 and every piece reads its flight off it, so the field is one
 * animation on the native thread, not one per piece. Bursts as it mounts; the tile mounts it once, as
 * the page opens, and never with reduce motion on. Takes no touches and is hidden from screen readers.
 * It was a copy of amore-v2's LiveGiveawayDraw01 confetti, as a tile never imports another.
 */
export function Confetti({ count }: ConfettiProps) {
  const { width, height } = useWindowDimensions();
  // Chosen once per burst: new picks on a re-render would make the pieces jump mid-flight.
  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: count }, () => ({
        across: between(0, 1),
        peak: between(LOWEST_PEAK, 1),
        sway: between(0.2, 1),
        turns: { x: between(0.3, 1), y: between(0.3, 1), z: between(0.3, 1) },
        color: COLORS[Math.min(COLORS.length - 1, Math.floor(Math.random() * COLORS.length))],
        width: between(8, 16),
        height: between(6, 12),
        round: Math.random() < 0.5,
      })),
    [count],
  );

  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    // The web has no native thread to hand it to.
    const useNativeDriver = Platform.OS !== "web";
    const burst = Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: RISE_MS, easing: Easing.out(Easing.quad), useNativeDriver }),
      Animated.timing(progress, { toValue: 2, duration: FALL_MS, easing: Easing.quad, useNativeDriver }),
    ]);
    burst.start();
    return () => burst.stop();
  }, [progress]);

  const direction = I18nManager.isRTL ? -1 : 1;
  const start = { x: width / 2, y: 0 };

  return (
    <View testID="order-confetti" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, index) => {
        const left = progress.interpolate({
          inputRange: [0, 1, 2],
          outputRange: [direction * start.x, direction * piece.across * width, direction * piece.across * width],
        });
        // Up to a height of its own, then down past the bottom edge.
        const top = progress.interpolate({
          inputRange: [0, 1, 1 + piece.peak, 2],
          outputRange: [start.y, height * (1 - piece.peak), height, height],
        });
        const turnX = progress.interpolate({ inputRange: [0, 2], outputRange: ["0deg", `${piece.turns.x * 3600}deg`] });
        const turnY = progress.interpolate({ inputRange: [0, 2], outputRange: ["0deg", `${piece.turns.y * 1800}deg`] });
        const turnZ = progress.interpolate({ inputRange: [0, 2], outputRange: ["0deg", `${piece.turns.z * 720}deg`] });
        const swing = progress.interpolate({ inputRange: [0, 0.4, 1.2, 2], outputRange: [0, -piece.sway * 30, piece.sway * 30, 0] });
        const opacity = progress.interpolate({ inputRange: [0, 1.8, 2], outputRange: [1, 1, 0] });
        return (
          <Animated.View key={index} renderToHardwareTextureAndroid style={[styles.piece, { transform: [{ translateX: left }, { translateY: top }] }]}>
            <Animated.View
              renderToHardwareTextureAndroid
              style={[
                piece.round && styles.round,
                {
                  width: piece.width,
                  height: piece.height,
                  backgroundColor: piece.color,
                  opacity,
                  transform: [
                    { rotateX: turnX },
                    { rotateY: turnY },
                    { rotateZ: turnZ },
                    { translateX: swing },
                    ...(Platform.OS === "android" ? [{ perspective: ANDROID_PERSPECTIVE }] : []),
                  ],
                },
              ]}
            />
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: "absolute", left: 0, top: 0 },
  round: { borderRadius: 100 },
});
