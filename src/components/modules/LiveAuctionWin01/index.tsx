import type { TBoolean, TColor, TText } from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { liveHaptics } from "@tiledev/sdk-apptile-live-selling";
import { useTheme, withAlpha } from "@/core/providers";
import { CROWN_PICTURE, STARS_PICTURE } from "./artwork";
import { Confetti } from "./Confetti";

/** A round's winner, ready to draw: the screen formats the money and knows whether it is the shopper. */
export interface LiveAuctionWinner {
  /** Tells one win from the next: a new key plays the celebration again. */
  key: string;
  /** The winner's name as the room shows it (never an email). */
  name: string;
  /** The winning bid, formatted ("$45.00"). */
  amount: string;
  /** The shopper won: the celebration says "You". */
  isYou: boolean;
}

export interface LiveAuctionWin01Props {
  llPath?: string;
  /** The round just won. None: nothing is drawn. */
  winner?: LiveAuctionWinner | null;
  /** The celebration has played: the screen clears the win. */
  onDone?: () => void;

  /** After the name, before the amount. */
  wonLabel?: TText;
  /** The name, when the shopper won. */
  youLabel?: TText;
  /** For screen readers: what is said as it plays. `{name}`, `{wonLabel}` and `{amount}` become its words. */
  announcement?: TText;
  /** The ring round the disc. */
  ringColor?: TColor;
  /** The disc. */
  discColor?: TColor;
  /** The initial on the disc. */
  initialColor?: TColor;
  /** The name and the amount under the disc. */
  captionColor?: TColor;
  /** A success tap on the phone as it plays, for the shopper who won. */
  withHaptics?: TBoolean;
}

const DEFAULTS = {
  // Old Amore's words (the ui-kit's AuctionWinCelebration01; "You" as its leader chip says it).
  wonLabel: "won the auction for",
  youLabel: "You",
  announcement: "{name} {wonLabel} {amount}",
};

/** Old Amore's winner gold, matched to the crown (not a theme colour: the crown is a gold picture). */
const WIN_GOLD = "#EBAE06";
// Old Amore's: a 130 disc under a 200×115 crown, the stars the window's 80% by 40%.
const DISC = 130;
const CROWN_WIDTH = 200;
const CROWN_HEIGHT = 115;
const STARS_WIDTH_SHARE = 0.8;
const STARS_HEIGHT_SHARE = 0.4;
/** How far the disc's shading darkens toward its far corner. */
const DISC_SHADE = -0.14;
/** Barely there: the show stays watchable through it. */
const SCRIM_ALPHA = 0.1;
// Old Amore's timings: the disc spins in, the crown drops, the stars and words grow, a 4 s hold, out in half a second.
const SPIN_MS = 800;
const GROW_DELAY_MS = 200;
const CONFETTI_AT_MS = 3000;
const HOLD_MS = 4000;
const EXIT_MS = 500;
/** Reduce motion: the celebration simply shows for this long. */
const STILL_MS = 4500;

/** A colour from the Live Layer, or the default when it isn't one (a bad publish still draws). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
/** Words from the Live Layer, or the default when they're empty or not words. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

/** A #RRGGBB colour made darker (a negative share) or lighter; any other colour as it is. */
function shade(color: string, share: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return color;
  const value = parseInt(match[1], 16);
  const channel = (shift: number) => {
    const part = (value >> shift) & 255;
    const moved = share < 0 ? part * (1 + share) : part + (255 - part) * share;
    return Math.round(Math.min(255, Math.max(0, moved))).toString(16).padStart(2, "0");
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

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
 * The hammer: who won the lot, over the video (old Amore's AuctionWinCelebration01, which Freckled
 * Poppy's has too). The winner's initial on a white disc spins in under a gold crown, stars spread
 * behind it, and under it "Jane won the auction for $45.00"; confetti falls, and after a few seconds it
 * all shrinks away. Everyone in the room sees it; **the winner sees "You won the auction for $45.00"**
 * (the screen says who: the shopper held the highest bid when the round closed). Once a win: the
 * screen clears it when it has played (`onDone`).
 *
 * Takes no touch, and a screen reader hears it once. Reduce motion: it shows still, without confetti.
 * A success tap on the phone as it plays, for the shopper who won only, once a win (old Amore's knock;
 * decided 2026-10-06, Head of Engineering: "Draw + auction moments"; `withHaptics`, on by default).
 */
export default function LiveAuctionWin01({
  winner = null,
  onDone,
  wonLabel,
  youLabel,
  announcement,
  ringColor = WIN_GOLD,
  discColor = "colors.background",
  initialColor = "colors.text",
  captionColor = "colors.background",
  withHaptics = true,
}: LiveAuctionWin01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const [confetti, setConfetti] = useState(false);
  const spin = useRef(new Animated.Value(0)).current;
  const discSize = useRef(new Animated.Value(0)).current;
  const crownSize = useRef(new Animated.Value(0)).current;
  const crownDrop = useRef(new Animated.Value(-100)).current;
  const starsSize = useRef(new Animated.Value(0)).current;
  const wordsSize = useRef(new Animated.Value(0)).current;
  const wordsRise = useRef(new Animated.Value(100)).current;
  const onDoneNow = useRef(onDone);
  onDoneNow.current = onDone;

  const name = winner ? (winner.isYou ? wordsOr(youLabel, DEFAULTS.youLabel) : winner.name) : "";
  const won = wordsOr(wonLabel, DEFAULTS.wonLabel);
  const spoken = winner
    ? wordsOr(announcement, DEFAULTS.announcement).split("{name}").join(name).split("{wonLabel}").join(won).split("{amount}").join(winner.amount)
    : "";
  const spokenNow = useRef(spoken);
  spokenNow.current = spoken;
  const key = winner?.key ?? null;
  const tapNow = useRef({ isYou: !!winner?.isYou, withHaptics });
  tapNow.current = { isYou: !!winner?.isYou, withHaptics };
  /** The win that has tapped: a Reduce Motion change mid-celebration replays the effect, not the tap. */
  const tappedFor = useRef<string | null>(null);

  useEffect(() => {
    const all = [spin, discSize, crownSize, starsSize, wordsSize];
    const reset = () => {
      all.forEach((value) => value.setValue(0));
      crownDrop.setValue(-100);
      wordsRise.setValue(100);
      setConfetti(false);
    };
    if (!key) {
      reset();
      return;
    }
    AccessibilityInfo.announceForAccessibility(spokenNow.current);
    if (tappedFor.current !== key && tapNow.current.isYou && tapNow.current.withHaptics !== false) {
      tappedFor.current = key;
      liveHaptics.success();
    }
    if (reduceMotion) {
      [discSize, crownSize, starsSize, wordsSize].forEach((value) => value.setValue(1));
      crownDrop.setValue(0);
      wordsRise.setValue(0);
      const timer = setTimeout(() => onDoneNow.current?.(), STILL_MS);
      return () => {
        clearTimeout(timer);
        reset();
      };
    }
    reset();
    const grow = (value: Animated.Value) => Animated.spring(value, { toValue: 1, tension: 40, useNativeDriver: true });
    const shrink = (value: Animated.Value) => Animated.timing(value, { toValue: 0, duration: EXIT_MS, useNativeDriver: true });
    const show = Animated.sequence([
      Animated.parallel([
        Animated.timing(spin, { toValue: 1, duration: SPIN_MS, easing: Easing.bezier(0.42, 0, 0.58, 1), useNativeDriver: true }),
        Animated.timing(discSize, { toValue: 1, delay: GROW_DELAY_MS, duration: SPIN_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]),
      Animated.parallel([grow(crownSize), Animated.spring(crownDrop, { toValue: 0, tension: 40, useNativeDriver: true })]),
      Animated.parallel([grow(starsSize), grow(wordsSize), Animated.spring(wordsRise, { toValue: 0, tension: 40, useNativeDriver: true })]),
      Animated.delay(HOLD_MS),
      Animated.parallel([shrink(discSize), shrink(crownSize), shrink(starsSize), shrink(wordsSize)]),
    ]);
    const confettiTimer = setTimeout(() => setConfetti(true), CONFETTI_AT_MS);
    show.start(({ finished }) => {
      if (!finished) return;
      setConfetti(false);
      onDoneNow.current?.();
    });
    return () => {
      show.stop();
      clearTimeout(confettiTimer);
      reset();
    };
  }, [key, reduceMotion, spin, discSize, crownSize, crownDrop, starsSize, wordsSize, wordsRise]);

  if (!winner) return null;
  const surface = getThemeValue(colorOr(discColor, "colors.background"));
  const ink = getThemeValue(colorOr(initialColor, "colors.text"));
  const caption = getThemeValue(colorOr(captionColor, "colors.background"));
  // The winner's own initial, the shopper's too when it is them.
  const initial = (winner.name.trim() || name).charAt(0).toUpperCase();
  const starsWidth = width * STARS_WIDTH_SHARE;
  const starsHeight = height * STARS_HEIGHT_SHARE;
  const turn = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "720deg"] });

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.layer, { backgroundColor: withAlpha(getThemeValue("colors.text"), SCRIM_ALPHA) }]}
    >
      {confetti ? <Confetti /> : null}
      {/* Lifted off the centre: the bid bar and the comment box own the bottom of the screen. */}
      <View style={styles.stage}>
        <View style={[styles.stars, { top: DISC / 2 - starsHeight / 2 }]}>
          <Animated.View style={{ transform: [{ scale: starsSize }] }}>
            <Image source={{ uri: STARS_PICTURE }} resizeMode="contain" style={{ width: starsWidth, height: starsHeight }} />
          </Animated.View>
        </View>
        <View style={styles.winnerColumn}>
          <Animated.View style={[styles.discShadow, { shadowColor: ink, transform: [{ rotateY: turn }, { scale: discSize }] }]}>
            <LinearGradient
              colors={[surface, shade(surface, DISC_SHADE)]}
              start={{ x: 0.2, y: 0.2 }}
              end={{ x: 0.5, y: 0.5 }}
              style={[styles.disc, { borderColor: getThemeValue(colorOr(ringColor, WIN_GOLD)) }]}
            >
              <Text allowFontScaling={fontScaling} style={[styles.initial, { color: ink }]}>
                {initial}
              </Text>
            </LinearGradient>
          </Animated.View>
          <Animated.View style={[styles.caption, { transform: [{ translateY: wordsRise }, { scale: wordsSize }] }]}>
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: caption }, text("heading", { size: 22, weight: "700" })]}>
              {name}
            </Text>
            <Text allowFontScaling={fontScaling} style={[styles.amount, { color: caption }, text("body", { size: 14, weight: "500" })]}>
              {`${won} ${winner.amount}`}
            </Text>
          </Animated.View>
        </View>
        {/* Beside the disc, not on it: the disc spins and the crown mustn't. */}
        <Animated.View style={[styles.crown, { transform: [{ scale: crownSize }, { translateY: crownDrop }] }]}>
          <Image source={{ uri: CROWN_PICTURE }} resizeMode="contain" style={styles.crownPicture} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { alignItems: "center", justifyContent: "center" },
  stage: { alignItems: "center", justifyContent: "center", top: -120 },
  stars: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  winnerColumn: { alignItems: "center", justifyContent: "center", marginBottom: 20 },
  discShadow: { shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.8, shadowRadius: 20, elevation: 24 },
  disc: { width: DISC, height: DISC, borderRadius: 9999, alignItems: "center", justifyContent: "center", borderWidth: 3, overflow: "hidden" },
  // One capital in a fixed disc, in the platform's face (old Amore's): 77 bold (its fs(91)), its box the
  // letter's own height, nudged 8 down so it reads as centred (a capital has nothing below the line).
  initial: { fontSize: 77, lineHeight: 77, fontWeight: "700", textAlign: "center", textAlignVertical: "center", width: "100%", includeFontPadding: false, top: 8 },
  caption: { marginTop: 10, alignItems: "center" },
  amount: { marginTop: 2 },
  crown: { position: "absolute", top: -57, left: 0, right: 0, alignItems: "center" },
  crownPicture: { width: CROWN_WIDTH, height: CROWN_HEIGHT },
});
