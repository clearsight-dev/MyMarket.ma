import { useAuctionCountdown } from "@tiledev/sdk-apptile-live-selling";
import type { TColor, TNumber } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface LiveFinalCountdown01Props {
  llPath?: string;
  /** A round is open on an auction show that is on air. Nothing renders otherwise. */
  visible?: boolean;
  /** When bidding closes, on the phone's clock (like `Date.now()`). The tile counts down to it on its own. */
  closesAt?: number | null;

  /** How many of the last seconds are counted large, 1–10. */
  seconds?: TNumber;
  /** The number and the ring. */
  color?: TColor;
}

const DEFAULTS = {
  // Old Amore's `AUCTION_COUNTDOWN_SECONDS`.
  seconds: 5,
};

// Old Amore's FinalCountdown01: a 120 dial, a 6 ring, the digit 66 bold (its fs(78)), lifted 100 above the centre.
const DIAL = 120;
const HALF = DIAL / 2;
const RING_WIDTH = 6;
const LIFT = 100;
const SECOND_MS = 1000;

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, Math.floor(asNumber))) : fallback;
};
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
 * The last seconds of a bidding round, counted large over the video (old Amore's FinalCountdown01): a
 * white digit in a ring that empties clockwise over each second, the digit springing in as the second
 * starts. From 5 (a Live Layer field) down to 1, then gone; gone too once the round closes.
 *
 * - **Its own clock:** it counts down to `closesAt` (the SDK's `useAuctionCountdown`) and is drawn
 *   again only as the second changes, so the countdown never draws the screen. The bid bar counts down
 *   to the same moment the same way, so the two agree.
 * - **The ring empties** (old Amore's never did: its two halves were whole circles, so turning them
 *   changed nothing). Each half is a half-ring in a half-width window, turned out of it as the second
 *   runs; it runs on the native thread.
 * - Takes no touch (the bid bar under it stays usable) and is hidden from screen readers: the bar's
 *   clock says the time, and a digit read out every second would drown everything else.
 * - **Reduce motion:** the digit changes in place, the ring stays whole.
 */
export default function LiveFinalCountdown01({ visible = true, closesAt = null, seconds, color = "colors.background" }: LiveFinalCountdown01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const reduceMotion = useReduceMotion();
  // The second shown, rounded up (400 ms left is still 1); the SDK's countdown draws this tile again as it changes.
  const second = Math.ceil(useAuctionCountdown(visible ? closesAt : null) / SECOND_MS);
  const countFrom = clamp(seconds, 1, 10, DEFAULTS.seconds);
  const shown = visible && second > 0 && second <= countFrom;

  const scale = useRef(new Animated.Value(1)).current;
  /** 0 → 1 over the second: the ring's two halves turn off this one value. */
  const run = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    scale.setValue(1);
    run.setValue(0);
    if (!shown || reduceMotion) return;
    scale.setValue(0.5);
    const animation = Animated.parallel([
      Animated.sequence([
        Animated.spring(scale, { toValue: 1.1, friction: 3, tension: 100, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 5, tension: 100, useNativeDriver: true }),
      ]),
      Animated.timing(run, { toValue: 1, duration: SECOND_MS, easing: Easing.linear, useNativeDriver: true }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [shown, second, reduceMotion, scale, run]);

  if (!shown) return null;
  const ink = getThemeValue(colorOr(color, "colors.background"));
  // The right half empties over the first half second, the left over the second: each half-ring starts
  // covering its window and turns clockwise out of it.
  const rightTurn = run.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["45deg", "225deg", "225deg"] });
  const leftTurn = run.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["45deg", "45deg", "225deg"] });

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.layer}>
      <View style={styles.dial}>
        {/* The right window shows the ring's right half: its top and right borders, turned 45°, cover it. */}
        <View style={[styles.window, styles.rightWindow]}>
          <Animated.View
            testID="final-countdown-right-half"
            style={[styles.halfRing, styles.rightHalfRing, { borderTopColor: ink, borderRightColor: ink, transform: [{ rotate: rightTurn }] }]}
          />
        </View>
        {/* The left window shows the left half: the bottom and left borders, turned 45°. */}
        <View style={[styles.window, styles.leftWindow]}>
          <Animated.View
            testID="final-countdown-left-half"
            style={[styles.halfRing, { borderBottomColor: ink, borderLeftColor: ink, transform: [{ rotate: leftTurn }] }]}
          />
        </View>
        <Animated.Text allowFontScaling={fontScaling} style={[styles.digit, { color: ink, transform: [{ scale }] }, text("display", { size: 66, weight: "700", lineHeight: 66 })]}>
          {second}
        </Animated.Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The whole screen, centred and lifted 100 (old Amore's), clear of the bid bar and the comment box.
  layer: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", paddingBottom: LIFT * 2 },
  dial: { width: DIAL, height: DIAL, alignItems: "center", justifyContent: "center" },
  window: { position: "absolute", top: 0, width: HALF, height: DIAL, overflow: "hidden" },
  rightWindow: { right: 0 },
  leftWindow: { left: 0 },
  // A whole circle's border with two sides coloured: half a ring. Its centre is the dial's, so it turns about it.
  halfRing: {
    position: "absolute",
    top: 0,
    left: 0,
    width: DIAL,
    height: DIAL,
    borderRadius: HALF,
    borderWidth: RING_WIDTH,
    borderColor: "transparent",
  },
  rightHalfRing: { left: -HALF },
  // The digit's box is its own height, so it sits in the middle of the ring (old Amore's).
  digit: { textAlign: "center", includeFontPadding: false, textAlignVertical: "center" },
});
