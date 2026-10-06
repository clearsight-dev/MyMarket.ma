import type { TBoolean, TColor, TText } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Image, Platform, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { liveHaptics } from "@tiledev/sdk-apptile-live-selling";
import { useTheme, withAlpha } from "@/core/providers";
import { FLARE_PICTURE, GAVEL_PICTURE } from "./artwork";

export interface LiveBiddingWar01Props {
  llPath?: string;
  /** A late bid has just pushed the round's deadline out. Turning on plays the banner once; off, nothing is drawn. */
  active?: boolean;
  /** The banner has played: the screen marks this round's war as announced. */
  onDone?: () => void;

  title?: TText;
  subtitle?: TText;
  /** For screen readers: what is said as the banner plays. `{title}` and `{subtitle}` become its words. */
  announcement?: TText;
  /** "BIDDING WAR". */
  titleColor?: TColor;
  /** "STARTS NOW!". */
  subtitleColor?: TColor;
  /** A knock on the phone as the banner plays. */
  withHaptics?: TBoolean;
}

const DEFAULTS = {
  // Old Amore's words (the ui-kit's BiddingWarBanner01).
  title: "BIDDING WAR",
  subtitle: "STARTS NOW!",
  announcement: "{title}, {subtitle}",
};

/** Old Amore's gold title (the engine widget's own, drawn flat). */
const TITLE_GOLD = "#F8DF7A";
/** Old Amore's: lifted 100 above the centre, clear of the bid bar. */
const LIFT = 100;
const GAVEL_SIZE = 80;
const GAVEL_DROP = 50;
/** The flare drawn in a 130 square, as the source: a wide glint, not a band across the words. */
const FLARE_BOX = 130;
// Old Amore's timings: the title slides in, then the gavels drop with the subtitle, then the flares; a
// second's hold; then out in reverse.
const TITLE_IN_MS = 800;
const GAVELS_IN_MS = 600;
const FLARE_IN_MS = 700;
const HOLD_MS = 1000;
const FLARE_OUT_MS = 500;
const GAVELS_OUT_MS = 400;
const TITLE_OUT_MS = 600;
/** Reduce motion: the banner simply shows for this long. */
const STILL_MS = 2500;
/** Old Amore's lean, iOS only (a skew, not an italic face). */
const LEAN = Platform.OS === "ios" ? [{ skewX: "-6deg" }] : [];

/** A colour from the Live Layer, or the default when it isn't one (a bad publish still draws). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
/** Words from the Live Layer, or the default when they're empty or not words. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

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
 * "BIDDING WAR / STARTS NOW!" over the video when a late bid pushes a round's deadline out (old Amore's
 * BiddingWarBanner01): the gold title slides in from the left, the gavels drop either side with the
 * subtitle, gold flares glint at two corners, and after a second it all leaves in reverse. Once a
 * round: the screen turns it on when the war starts and off once it has played (`onDone`).
 *
 * Takes no touch (the bid bar under it stays usable). A screen reader hears it once. Reduce motion: it
 * shows still for a moment instead. A knock on the phone as it plays, once a war (old Amore's; decided
 * 2026-10-06, Head of Engineering: "Draw + auction moments"; `withHaptics`, on by default).
 */
export default function LiveBiddingWar01({
  active = false,
  onDone,
  title,
  subtitle,
  announcement,
  titleColor = TITLE_GOLD,
  subtitleColor = "colors.background",
  withHaptics = true,
}: LiveBiddingWar01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const titleIn = useRef(new Animated.Value(0)).current;
  const gavelsIn = useRef(new Animated.Value(0)).current;
  const flaresIn = useRef(new Animated.Value(0)).current;
  const onDoneNow = useRef(onDone);
  onDoneNow.current = onDone;
  const titleWords = wordsOr(title, DEFAULTS.title);
  const subtitleWords = wordsOr(subtitle, DEFAULTS.subtitle);
  const spoken = wordsOr(announcement, DEFAULTS.announcement).split("{title}").join(titleWords).split("{subtitle}").join(subtitleWords);
  const spokenNow = useRef(spoken);
  spokenNow.current = spoken;
  const withHapticsNow = useRef(withHaptics);
  withHapticsNow.current = withHaptics;
  /** This war has knocked: a Reduce Motion change mid-banner replays the effect, not the knock. */
  const knocked = useRef(false);

  useEffect(() => {
    if (!active) {
      knocked.current = false;
      titleIn.setValue(0);
      gavelsIn.setValue(0);
      flaresIn.setValue(0);
      return;
    }
    AccessibilityInfo.announceForAccessibility(spokenNow.current);
    if (!knocked.current && withHapticsNow.current !== false) {
      knocked.current = true;
      liveHaptics.knock();
    }
    if (reduceMotion) {
      titleIn.setValue(1);
      gavelsIn.setValue(1);
      flaresIn.setValue(1);
      const timer = setTimeout(() => onDoneNow.current?.(), STILL_MS);
      return () => clearTimeout(timer);
    }
    const show = Animated.sequence([
      Animated.timing(titleIn, { toValue: 1, duration: TITLE_IN_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(gavelsIn, { toValue: 1, duration: GAVELS_IN_MS, easing: Easing.out(Easing.back(1.2)), useNativeDriver: true }),
      Animated.timing(flaresIn, { toValue: 1, duration: FLARE_IN_MS, easing: Easing.out(Easing.back(1)), useNativeDriver: true }),
      Animated.delay(HOLD_MS),
      Animated.timing(flaresIn, { toValue: 0, duration: FLARE_OUT_MS, easing: Easing.in(Easing.back(1)), useNativeDriver: true }),
      Animated.timing(gavelsIn, { toValue: 0, duration: GAVELS_OUT_MS, easing: Easing.in(Easing.back(1.2)), useNativeDriver: true }),
      Animated.timing(titleIn, { toValue: 0, duration: TITLE_OUT_MS, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]);
    show.start(({ finished }) => {
      if (finished) onDoneNow.current?.();
    });
    return () => show.stop();
  }, [active, reduceMotion, titleIn, gavelsIn, flaresIn]);

  if (!active) return null;
  const shadow = withAlpha(getThemeValue("colors.text"), 0.75);
  const flareStyle = { opacity: flaresIn, transform: [{ scale: flaresIn }] };

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.layer}>
      <View style={styles.stack}>
        <Animated.View style={[styles.flareTop, flareStyle]}>
          <Image source={{ uri: FLARE_PICTURE }} resizeMode="contain" style={styles.flare} />
        </Animated.View>
        <Animated.View
          style={{
            opacity: titleIn,
            transform: [
              { translateX: titleIn.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }) },
              { scale: titleIn.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) },
              ...LEAN,
            ],
          }}
        >
          {/* One line, shrinking if it must: a wrapped title would break the interlock with the line under it. */}
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[styles.title, { color: getThemeValue(colorOr(titleColor, TITLE_GOLD)), textShadowColor: shadow }, text("display", { size: 40, weight: "900" })]}
          >
            {titleWords}
          </Text>
        </Animated.View>
        <Animated.View
          style={[
            styles.gavels,
            { opacity: gavelsIn, transform: [{ translateY: gavelsIn.interpolate({ inputRange: [0, 1], outputRange: [-GAVEL_DROP, 0] }) }] },
          ]}
        >
          <Image source={{ uri: GAVEL_PICTURE }} resizeMode="contain" style={[styles.gavel, styles.mirrored]} />
          <Image source={{ uri: GAVEL_PICTURE }} resizeMode="contain" style={styles.gavel} />
        </Animated.View>
        <Animated.View style={{ opacity: gavelsIn }}>
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[
              styles.subtitle,
              { color: getThemeValue(colorOr(subtitleColor, "colors.background")), textShadowColor: shadow, transform: LEAN },
              text("display", { size: 26, weight: "900" }),
            ]}
          >
            {subtitleWords}
          </Text>
        </Animated.View>
        <Animated.View style={[styles.flareBottom, flareStyle]}>
          <Image source={{ uri: FLARE_PICTURE }} resizeMode="contain" style={styles.flare} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, justifyContent: "center", paddingBottom: LIFT * 2 },
  stack: { alignItems: "center", justifyContent: "center" },
  flareTop: { position: "absolute", top: 0, right: 0 },
  flareBottom: { position: "absolute", bottom: 20, left: 0 },
  flare: { width: FLARE_BOX, height: FLARE_BOX },
  // Old Amore's: 40 (its fs(47)), the heaviest weight, a soft dark shadow 2 down and right.
  title: { textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 5 },
  gavels: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 30,
  },
  gavel: { width: GAVEL_SIZE, height: GAVEL_SIZE },
  mirrored: { transform: [{ scaleX: -1 }] },
  // Lifted 20 over the title's tail so the two lines interlock (a relative offset, so the stack keeps its height).
  subtitle: { bottom: 20, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 5 },
});
