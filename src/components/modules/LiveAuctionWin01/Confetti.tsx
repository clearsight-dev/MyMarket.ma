import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, I18nManager, Platform, StyleSheet, View, useWindowDimensions } from "react-native";

/** Rise: fast out of the origin, slowing into the peak. */
const EXPLOSION_MS = 350;
/** Fall: speeding up, all the way to the bottom edge. */
const FALL_MS = 3000;
/** Every piece peaks at least this far up the screen, so the field never stays bunched. */
const TOP_MIN = 0.7;
/** Android needs a perspective for the tumbling turns to read as tumbling rather than squashing. */
const ANDROID_PERSPECTIVE = 100;
/** The engine widget's own colours (old Amore's): confetti is the one thing meant not to match the brand. */
const COLORS = ["#eb0004", "#fef308", "#0674cb", "#a50308"];
/** Old Amore's: 80 pieces, all moved by one native animation. */
const PIECES = 80;

interface Piece {
  across: number;
  peak: number;
  swing: number;
  turns: { x: number; y: number; z: number };
  color: string;
  width: number;
  height: number;
  rounded: boolean;
}

const between = (min: number, max: number) => Math.random() * (max - min) + min;

/**
 * Old Amore's confetti (the ui-kit's Confetti01, from the engine widget), part of LiveAuctionWin01: a
 * burst from the top centre that rises, then tumbles down past the bottom edge and fades. Every piece
 * reads its flight off one value, so the field is one animation on the native thread.
 */
export function Confetti() {
  const { width, height } = useWindowDimensions();
  // Rolled once: rolling again on a redraw would move pieces mid-flight.
  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: PIECES }, () => ({
        across: between(0, 1),
        peak: between(TOP_MIN, 1),
        swing: between(0.2, 1),
        turns: { x: between(0.3, 1), y: between(0.3, 1), z: between(0.3, 1) },
        color: COLORS[Math.min(COLORS.length - 1, Math.floor(Math.random() * COLORS.length))],
        width: between(8, 16),
        height: between(6, 12),
        rounded: Math.random() >= 0.5,
      })),
    [],
  );
  const flight = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.sequence([
      Animated.timing(flight, { toValue: 1, duration: EXPLOSION_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(flight, { toValue: 2, duration: FALL_MS, easing: Easing.quad, useNativeDriver: true }),
    ]);
    run.start();
    return () => run.stop();
  }, [flight]);

  const direction = I18nManager.isRTL ? -1 : 1;
  const originX = width / 2;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, index) => {
        const left = flight.interpolate({ inputRange: [0, 1, 2], outputRange: [direction * originX, direction * piece.across * width, direction * piece.across * width] });
        const top = flight.interpolate({ inputRange: [0, 1, 1 + piece.peak, 2], outputRange: [0, height * (1 - piece.peak), height, height] });
        const turnX = flight.interpolate({ inputRange: [0, 2], outputRange: ["0deg", `${piece.turns.x * 3600}deg`] });
        const turnY = flight.interpolate({ inputRange: [0, 2], outputRange: ["0deg", `${piece.turns.y * 1800}deg`] });
        const turnZ = flight.interpolate({ inputRange: [0, 2], outputRange: ["0deg", `${piece.turns.z * 720}deg`] });
        const swing = flight.interpolate({ inputRange: [0, 0.4, 1.2, 2], outputRange: [0, -(piece.swing * 30), piece.swing * 30, 0] });
        const opacity = flight.interpolate({ inputRange: [0, 1, 1.8, 2], outputRange: [1, 1, 1, 0] });
        return (
          <Animated.View key={index} pointerEvents="none" renderToHardwareTextureAndroid style={[styles.piece, { transform: [{ translateX: left }, { translateY: top }] }]}>
            <Animated.View
              pointerEvents="none"
              renderToHardwareTextureAndroid
              style={[
                piece.rounded && styles.rounded,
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
  rounded: { borderRadius: 100 },
});
