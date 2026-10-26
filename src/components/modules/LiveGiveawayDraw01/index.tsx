import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TText } from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from "react-native";
import { LIVE_HAPTICS_TICK_GAP_MS, liveHaptics } from "@tiledev/sdk-apptile-live-selling";
import { useTheme, withAlpha } from "@/core/providers";
import { Confetti } from "./Confetti";

/** A giveaway the host has drawn: who won, and everyone who entered (the winner among them). */
export interface LiveGiveawayDraw {
  winnerName: string;
  /** The entrants' names to roll past; empty when the record had none in time (the reveal then lands at once). */
  entrantNames: string[];
}

export interface LiveGiveawayDraw01Props {
  llPath?: string;
  /** The screen shows draws now (the show is on air). Nothing renders otherwise. */
  visible?: boolean;
  /**
   * The draw to play, or null. Give it once the entrants' names are ready and keep it unchanged: it is
   * played once per winner, and a new one plays only after a null between them.
   */
  draw?: LiveGiveawayDraw | null;
  /** The shopper watching won it: "YOU WON!" in place of "CONGRATS". */
  isWinner?: boolean;
  /** The draw has finished on screen; the screen lets it go (the SDK's `dismissGiveawayResult`). */
  onDone?: () => void;

  /** Over the names while they roll. */
  selectingLabel?: TText;
  /** Over the winner once it lands. */
  congratsLabel?: TText;
  /** Over the winner once it lands, for the shopper who won. */
  youWonLabel?: TText;
  /** Under the winner's name. */
  wonLabel?: TText;

  /** Confetti once the winner lands (never with reduce motion on). */
  showConfetti?: TBoolean;
  /** How many pieces of confetti, 0–40. */
  confettiCount?: TNumber;
  /** Taps on the phone: a tick as each name rolls past, and a success for the shopper who won. */
  withHaptics?: TBoolean;

  /** The card behind the names: its gradient is made from this colour. Default: the theme's primary. */
  cardColor?: TColor;
  /** The names and the line under the winner, on the card. Default: the theme's onPrimary. */
  nameColor?: TColor;
  /** The words over the card. Default: the theme's background. */
  headerColor?: TColor;
}

const DEFAULTS = {
  // The words of the ui-kit's GiveawayCelebration01, and "YOU WON!" for the shopper who won
  // (everyone else reads CONGRATS).
  selectingLabel: "SELECTING WINNER",
  congratsLabel: "CONGRATS",
  youWonLabel: "YOU WON!",
  wonLabel: "won the giveaway",
  confettiCount: 40,
};

// The draw's timings.
/** One name's row, and the window the roll shows through. */
const ROW_HEIGHT = 46;
/** The card while rolling, and once open on the winner. */
const ROLLING_HEIGHT = 46;
const LANDED_HEIGHT = 122;
/** Before the roll starts, so the strip is laid out at its first row before it moves. */
const START_DELAY_MS = 60;
const OPEN_MS = 400;
const FADE_IN_MS = 320;
const CONFETTI_AFTER_MS = 1000;
/** How long the winner stays on screen to be read, before the draw fades away. */
const HOLD_MS = 6000;
const FADE_OUT_MS = 500;
/** The fast leg's longest: a long roster rolls faster, not for longer. */
const LONGEST_FAST_LEG_MS = 3500;
/** The strip is at least this many rows, a short roster repeated to make a roll of it. */
const FEWEST_ROWS = 60;
/** The last rows roll slowly: the part anyone reads. */
const SLOW_ROWS = 16;
const FAST_ROW_MS = 75;
const SLOW_ROW_MS = 175;
/**
 * The strip's most rows. At the fast leg's longest a phone draws about 210 frames, so rows past this
 * would never be on screen in a frame of their own.
 */
const MOST_ROWS = 200;
/** The most confetti at once: 80 pieces, halved (each piece is two moving views). */
const MOST_CONFETTI = 40;
/** The wash behind the draw: the page's ink at three quarters. */
const WASH_OPACITY = 0.75;

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};
/** Words from the Live Layer, or the default when they're empty or not words. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

/**
 * A colour mixed toward white (a positive amount) or black (a negative one), for the card's gradient.
 * Anything but a six-digit hex comes back as it was, so the card is flat rather than broken.
 */
function shade(color: string, amount: number): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(color).trim());
  if (!match) return color;
  const value = parseInt(match[1], 16);
  const target = amount > 0 ? 255 : 0;
  const weight = Math.min(1, Math.abs(amount));
  const channel = (shift: number) => {
    const base = (value >> shift) & 0xff;
    return Math.round(base + (target - base) * weight)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

/**
 * The names the roll passes, ending on the winner: everyone who entered,
 * shuffled, the winner among them; a short roster repeated until the strip is long enough to roll, a
 * long one cut to `MOST_ROWS`; never the winner's own name in the row just before the landing, which
 * would read as the strip stuttering.
 */
export function namesToRoll(entrantNames: string[], winnerName: string): string[] {
  const shuffled = entrantNames.filter((name) => typeof name === "string" && name.trim());
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  const rows = shuffled.slice(0, MOST_ROWS - 1);
  for (let index = 0; rows.length < FEWEST_ROWS - 1; index += 1) rows.push(shuffled[index % shuffled.length]);
  const last = rows.length - 1;
  if (rows[last] === winnerName) {
    const someoneElse = rows.findIndex((name) => name !== winnerName);
    if (someoneElse >= 0) [rows[last], rows[someoneElse]] = [rows[someoneElse], rows[last]];
  }
  rows.push(winnerName);
  return rows;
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
 * The giveaway's draw on a live show: the screen dims, the entrants' names roll past in a card, fast
 * then slowing, and stop on the winner; the card opens on "won the giveaway", confetti falls, and after six seconds
 * it fades away. The shopper who won reads "YOU WON!" over their name, everyone else "CONGRATS".
 *
 * - **Plays each draw once, as given:** the screen hands it over once the entrants' names are ready
 *   (the SDK's latched roster), and a draw is known by its winner, so a later read can't restart it.
 *   With nobody else to roll past, it lands on the winner at once rather than rolling one name past itself.
 * - **Fixed:** with reduce motion on, nothing rolls or falls (the winner shows at once); at most 40
 *   pieces of confetti (not 80); a strip of at most 200 names; the result read out once it lands.
 * - **Taps** (decided 2026-10-06, Head of Engineering; `withHaptics`, on by default): a tick as each
 *   name rolls past, at most 20 a second (the old app buzzed about 13 times a second on Android for
 *   the whole roll, one long rattle), slowing with the roll; a success tap for
 *   the shopper who won, as it lands. The roll runs on the native driver, so the ticks follow the legs'
 *   own timing on the draw's timers, and stop with it.
 * - Over everything, takes no touches, so the controls under it keep working.
 */
export default function LiveGiveawayDraw01({
  visible = true,
  draw = null,
  isWinner = false,
  onDone,
  selectingLabel = DEFAULTS.selectingLabel,
  congratsLabel = DEFAULTS.congratsLabel,
  youWonLabel = DEFAULTS.youWonLabel,
  wonLabel = DEFAULTS.wonLabel,
  showConfetti = true,
  confettiCount = DEFAULTS.confettiCount,
  withHaptics = true,
  cardColor,
  nameColor,
  headerColor,
}: LiveGiveawayDraw01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const reduceMotion = useReduceMotion();

  const [rows, setRows] = useState<string[]>([]);
  const [landed, setLanded] = useState(false);
  const [confettiFalling, setConfettiFalling] = useState(false);
  /** The draw has played to its end, though the screen may still be holding it. */
  const [finished, setFinished] = useState(false);

  const stripOffset = useRef(new Animated.Value(0)).current;
  const cardHeight = useRef(new Animated.Value(ROLLING_HEIGHT)).current;
  const landedOpacity = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(1)).current;
  const running = useRef<Animated.CompositeAnimation | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Read when a draw starts, not depended on: a new callback, draw object or setting mustn't restart it.
  const latest = useRef({ draw, onDone, reduceMotion, isWinner, withHaptics });
  latest.current = { draw, onDone, reduceMotion, isWinner, withHaptics };

  /** Stops what is running (the animations and the timers) and leaves the picture as it is. */
  const stopRunning = useCallback(() => {
    running.current?.stop();
    running.current = null;
    for (const timer of timers.current) clearTimeout(timer);
    timers.current = [];
  }, []);

  /** Stops what is running and puts everything back to a draw's start. */
  const stopEverything = useCallback(() => {
    stopRunning();
    setRows([]);
    setLanded(false);
    setConfettiFalling(false);
    stripOffset.setValue(0);
    cardHeight.setValue(ROLLING_HEIGHT);
    landedOpacity.setValue(0);
    contentOpacity.setValue(1);
  }, [stopRunning, stripOffset, cardHeight, landedOpacity, contentOpacity]);

  /** A draw is known by its winner: the same draw handed over again (a rebuilt object) doesn't restart. */
  const winner = draw && typeof draw.winnerName === "string" && draw.winnerName.trim() ? draw.winnerName : null;

  useEffect(() => {
    const current = latest.current.draw;
    if (!winner || !current) {
      stopEverything();
      setFinished(false);
      return;
    }
    const still = latest.current.reduceMotion;
    const useNativeDriver = Platform.OS !== "web";
    const roster = Array.isArray(current.entrantNames) ? current.entrantNames : [];
    const someoneElse = roster.some((name) => typeof name === "string" && name.trim() && name !== winner);
    // Reduce motion, or nobody else to roll past: the winner alone, landing at once.
    const strip = someoneElse && !still ? namesToRoll(roster, winner) : [winner];
    stopEverything();
    setFinished(false);
    setRows(strip);

    const later = (action: () => void, afterMs: number) => {
      timers.current.push(setTimeout(action, afterMs));
    };
    // Nothing is put back here: the faded draw goes as it is, and the next draw resets as it starts. Putting
    // the opacity back first drew the card at full strength for a frame before it went (ENG-969, the
    // winner's name flickering back; since 2026-10-06).
    const end = () => {
      stopRunning();
      setFinished(true);
      latest.current.onDone?.();
    };
    const holdThenGo = () => {
      later(() => {
        if (still) {
          end();
          return;
        }
        const fade = Animated.timing(contentOpacity, { toValue: 0, duration: FADE_OUT_MS, easing: Easing.out(Easing.quad), useNativeDriver });
        running.current = fade;
        fade.start(({ finished: faded }) => {
          if (faded) end();
        });
      }, HOLD_MS);
    };
    const land = () => {
      setLanded(true);
      if (latest.current.withHaptics !== false && latest.current.isWinner) liveHaptics.success();
      if (still) {
        cardHeight.setValue(LANDED_HEIGHT);
        landedOpacity.setValue(1);
        holdThenGo();
        return;
      }
      // Height isn't a native-thread property, so the card opens on the JavaScript thread.
      const open = Animated.parallel([
        Animated.timing(cardHeight, { toValue: LANDED_HEIGHT, duration: OPEN_MS, useNativeDriver: false }),
        Animated.timing(landedOpacity, { toValue: 1, duration: FADE_IN_MS, useNativeDriver: false }),
      ]);
      running.current = open;
      open.start(() => {
        later(() => setConfettiFalling(true), CONFETTI_AFTER_MS);
        holdThenGo();
      });
    };

    later(() => {
      if (strip.length === 1) {
        land();
        return;
      }
      // Two legs at steady speeds read as slowing down, and land exactly on the winner, the last row.
      const rowsToPass = strip.length - 1;
      const slowRows = Math.min(SLOW_ROWS, rowsToPass);
      const fastRows = rowsToPass - slowRows;
      const fastLegMs = Math.min(FAST_ROW_MS * fastRows, LONGEST_FAST_LEG_MS);
      const fastLeg = Animated.timing(stripOffset, {
        toValue: -ROW_HEIGHT * fastRows,
        duration: fastLegMs,
        easing: Easing.linear,
        useNativeDriver,
      });
      const slowLeg = Animated.timing(stripOffset, {
        toValue: -ROW_HEIGHT * rowsToPass,
        duration: SLOW_ROW_MS * slowRows,
        easing: Easing.linear,
        useNativeDriver,
      });
      const roll = Animated.sequence([fastLeg, slowLeg]);
      running.current = roll;
      roll.start(({ finished: rolled }) => {
        if (rolled) land();
      });
      if (latest.current.withHaptics !== false) {
        // A tick as each name passes: every row of the slow leg, and on the fast leg every row that is
        // at least the SDK's tick gap (`LIVE_HAPTICS_TICK_GAP_MS`) after the last (a long roster rolls past faster than ticks can follow).
        const fastRowMs = fastRows > 0 ? fastLegMs / fastRows : 0;
        const everyNthRow = fastRowMs > 0 ? Math.max(1, Math.ceil(LIVE_HAPTICS_TICK_GAP_MS / fastRowMs)) : 1;
        for (let row = everyNthRow; row <= fastRows; row += everyNthRow) later(() => liveHaptics.tick(), row * fastRowMs);
        for (let row = 1; row <= slowRows; row += 1) later(() => liveHaptics.tick(), fastLegMs + row * SLOW_ROW_MS);
      }
    }, START_DELAY_MS);
  }, [winner, stopRunning, stopEverything, stripOffset, cardHeight, landedOpacity, contentOpacity]);

  // Gone with the screen: nothing left running.
  useEffect(
    () => () => {
      running.current?.stop();
      for (const timer of timers.current) clearTimeout(timer);
    },
    [],
  );

  const headerWords = landed ? (isWinner ? wordsOr(youWonLabel, DEFAULTS.youWonLabel) : wordsOr(congratsLabel, DEFAULTS.congratsLabel)) : wordsOr(selectingLabel, DEFAULTS.selectingLabel);
  const wonWords = wordsOr(wonLabel, DEFAULTS.wonLabel);
  const result = winner ? `${headerWords}, ${winner}, ${wonWords}` : "";
  // The result read out once it lands: the draw takes no touches, so a screen reader never lands on it.
  useEffect(() => {
    if (visible && landed && result && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(result);
  }, [visible, landed, result]);

  if (!visible || !winner || finished || rows.length === 0) return null;

  const base = getThemeValue(cardColor, "colors.primary");
  const onCard = getThemeValue(nameColor, "colors.onPrimary");
  const onWash = getThemeValue(headerColor, "colors.background");
  const ink = getThemeValue("colors.onBackground");
  const gradient: [string, string, ...string[]] = [shade(base, 0.55), base, shade(base, -0.22), shade(base, -0.22), shade(base, 0.55)];
  const pieces = showConfetti === false || reduceMotion ? 0 : Math.round(clamp(confettiCount, 0, MOST_CONFETTI, DEFAULTS.confettiCount));

  return (
    <View pointerEvents="none" style={[styles.wash, { backgroundColor: withAlpha(ink, WASH_OPACITY) }]}>
      {confettiFalling && pieces > 0 ? <Confetti count={pieces} /> : null}
      {/* Only the draw fades away; the wash behind it stays until the end. */}
      <Animated.View style={[styles.content, { opacity: contentOpacity }]}>
        <View style={styles.header}>
          <Ionicons name="gift" size={12} color={onWash} />
          <Text
            allowFontScaling={fontScaling}
            style={[styles.headerWords, { color: onWash, textShadowColor: withAlpha(ink, 0.5) }, text("heading", { size: 18, weight: "700" })]}
          >
            {headerWords}
          </Text>
          <Ionicons name="gift" size={12} color={onWash} />
        </View>
        <Animated.View style={[styles.card, { height: cardHeight }]}>
          <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.cardFill, { shadowColor: ink }]}>
            {landed ? (
              <Animated.View style={{ opacity: landedOpacity }}>
                <Ionicons name="gift" size={22} color={onCard} />
              </Animated.View>
            ) : null}
            {/* A 46-point window over the strip, read as one element: a screen reader working through
                the rows of a roll that has already stopped would be noise. */}
            <View
              testID="giveaway-draw-window"
              accessible
              accessibilityLabel={landed ? result : headerWords}
              accessibilityLiveRegion="polite"
              style={styles.window}
            >
              <Animated.View style={{ transform: [{ translateY: stripOffset }] }}>
                {rows.map((name, index) => (
                  <View key={`${name}-${index}`} style={styles.row}>
                    <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.name, { color: onCard }, text("heading", { size: 25, weight: "700" })]}>
                      {name}
                    </Text>
                  </View>
                ))}
              </Animated.View>
            </View>
            {landed ? (
              <Animated.View style={{ opacity: landedOpacity }}>
                <Text allowFontScaling={fontScaling} style={[styles.won, { color: onCard }, text("body", { size: 15, weight: "400" })]}>
                  {wonWords}
                </Text>
              </Animated.View>
            ) : null}
          </LinearGradient>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wash: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  content: { alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 20 },
  headerWords: { textAlign: "center", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 },
  // The card: 280 to 320 wide, 20 corners, its gradient inside at 12, with a shadow.
  card: { minWidth: 280, maxWidth: 320, borderRadius: 20, overflow: "hidden", alignItems: "center" },
  cardFill: {
    flex: 1,
    minWidth: 280,
    maxWidth: 320,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 12,
  },
  window: { height: ROW_HEIGHT, overflow: "hidden", alignSelf: "stretch", alignItems: "center", justifyContent: "flex-start" },
  row: { height: ROW_HEIGHT, alignItems: "center", justifyContent: "center" },
  name: { textAlign: "center" },
  won: { textAlign: "center", opacity: 0.9 },
});
