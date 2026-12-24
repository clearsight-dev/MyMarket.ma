import type { FloatingReaction, ReactionStyle } from "@tiledev/sdk-apptile-live-selling";
import { Image } from "@tiledev/react-native-performant-image";
import type { TList, TNumber } from "@tiledev/types";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Dimensions, Easing, Platform, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { useTheme } from "@/core/providers";

/** A reaction this app sends: the picture the room gets, and the emoji drawn for it. */
export interface LiveReactionEmoji {
  emoji: string;
  reactionUrl: string;
}

export interface LiveReactions01Props {
  llPath?: string;
  /** The screen shows reactions now (the show is on air). Nothing renders otherwise. */
  visible?: boolean;
  /** The room's reactions, the shopper's own included (the SDK's `session.reactions`, which expire on their own). */
  reactions?: TList<FloatingReaction>;
  /**
   * One emoji a reaction, or a burst: the host's choice for this show, live (the SDK's
   * `session.reactionStyle`). One by default, as the host's dashboard does when a show has no setting.
   */
  reactionStyle?: ReactionStyle;
  /**
   * The reactions this app sends (the Live screen passes `LiveReactionButton01`'s, from
   * `reactionChoicesOf`): one whose picture is among them is drawn as its emoji, as text with nothing
   * to download. A reaction from elsewhere (the host's dashboard, the web) draws its picture, and one that
   * is an emoji already (others' on a Cloudflare or Bunny show) is drawn as it is.
   */
  choices?: TList<LiveReactionEmoji>;
  /** How big an emoji is, 20–48. */
  emojiSize?: TNumber;
}

const DEFAULTS = {
  emojiSize: 30,
};

/** A burst, under `multiple` (the engine app's six, so a tap looks the same in both apps). */
const BURST = 6;
/**
 * The most emoji in the air at once, however busy the room. A new reaction gets what is left of it
 * (none when the air is full, until earlier ones land), so a hundred people reacting never puts
 * hundreds of moving views on a phone that is also playing video.
 */
const MOST_IN_THE_AIR = 40;
/** Only the newest reactions are looked at; the SDK drops each after 4 s. */
const MOST_REACTIONS = 18;
/** Shorter than the SDK's 4 s, so a reaction finishes before it is dropped. */
const SHORTEST_FLIGHT_MS = 2400;
const LONGEST_FLIGHT_MS = 3200;
/** Between the emoji of one burst, so they rise as a scatter, not a block. */
const STAGGER_MS = 70;
/** With reduce motion on: how long an emoji shows, fading in and out where it is. */
const STILL_MS = 1600;
/**
 * Where the emoji start, above the bottom of the screen: clear of the comment box and most of the
 * chat, so the flight is seen.
 */
const START_ABOVE_BOTTOM = 104;

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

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

interface EmojiProps {
  reaction: FloatingReaction;
  /** The emoji to draw; none draws the reaction's picture. */
  emoji: string | null;
  size: number;
  /** How far up it flies: the layer's height. */
  travel: number;
  /** Its place in the burst, which delays its start. */
  index: number;
  /** Reduce motion: it fades in and out where it is, without moving. */
  still: boolean;
  fontScaling: boolean;
}

/** One emoji: up, swaying, growing and fading, on the native thread. */
function FlyingEmoji({ reaction, emoji, size, travel, index, still, fontScaling }: EmojiProps) {
  const progress = useRef(new Animated.Value(0)).current;
  // Chosen once: a new pick on a re-render would make the emoji jump mid-flight.
  const path = useMemo(
    () => ({
      leftPercent: 6 + Math.random() * 78,
      // Where a still emoji shows, in the lower half of the layer.
      stillPercent: 4 + Math.random() * 40,
      drift: 10 + Math.random() * 26,
      duration: SHORTEST_FLIGHT_MS + Math.random() * (LONGEST_FLIGHT_MS - SHORTEST_FLIGHT_MS),
      tilt: 5 + Math.random() * 10,
      reach: 0.72 + Math.random() * 0.28,
      scale: 0.75 + Math.random() * 0.5,
    }),
    [],
  );

  useEffect(() => {
    const flight = Animated.timing(progress, {
      toValue: 1,
      duration: still ? STILL_MS : path.duration,
      delay: still ? 0 : index * STAGGER_MS,
      easing: Easing.bezier(0.25, 0.46, 0.45, 0.94),
      // The web has no native thread to hand it to.
      useNativeDriver: Platform.OS !== "web",
    });
    flight.start();
    return () => flight.stop();
  }, [progress, still, path.duration, index]);

  const opacity = progress.interpolate({ inputRange: [0, 0.12, 0.65, 1], outputRange: [0, 1, 0.85, 0] });
  const moving = still
    ? null
    : {
        transform: [
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -travel * path.reach] }) },
          // A sway, three half-turns of a sine.
          { translateX: progress.interpolate({ inputRange: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1], outputRange: [0, path.drift, 0, -path.drift, 0, path.drift, 0] }) },
          { scale: progress.interpolate({ inputRange: [0, 0.18, 0.5, 0.8, 1], outputRange: [0.3, 1, 1, 0.85, 0.45] }) },
          { rotate: progress.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ["0deg", `${path.tilt}deg`, `${-path.tilt}deg`, `${path.tilt * 0.6}deg`, "0deg"] }) },
        ],
      };
  const glyphSize = size * path.scale;

  return (
    <Animated.View
      testID={`reaction-${reaction.id}-${index}`}
      style={[styles.emoji, { left: `${path.leftPercent}%`, bottom: still ? `${path.stillPercent}%` : 0, opacity }, moving]}
    >
      {emoji ? (
        <Text allowFontScaling={fontScaling} style={{ fontSize: glyphSize, lineHeight: glyphSize * 1.2 }}>
          {emoji}
        </Text>
      ) : (
        <Image source={{ uri: reaction.reactionUrl }} resizeMode="contain" style={{ width: glyphSize, height: glyphSize }} />
      )}
    </Animated.View>
  );
}

/**
 * Reactions rising over the live show: everyone's, the shopper's own included, from the bottom of the
 * video up.
 *
 * - **The host's setting, live:** one emoji a reaction, or a burst of six (`session.reactionStyle`,
 *   which follows the host changing it during the show).
 * - **A hard limit** of 40 emoji in the air: in a busy room a new reaction gets what is left, and
 *   none until earlier ones land. Only the newest 18 reactions are looked at.
 * - **Reduce motion:** one emoji a reaction, fading in and out where it appears, not moving.
 * - Drawn under the chat and the buttons, never taking a tap, and hidden from screen readers: it is
 *   decoration, and each one would be read out.
 */
export default function LiveReactions01({
  visible = true,
  reactions = [],
  reactionStyle = "single",
  choices = [],
  emojiSize,
}: LiveReactions01Props) {
  const { fontScaling } = useTheme();
  const reduceMotion = useReduceMotion();
  // Measured once laid out; the window's height until then, so the first emoji doesn't fly a guess.
  const [travel, setTravel] = useState(() => Dimensions.get("window").height - START_ABOVE_BOTTOM);
  /** How many emoji each reaction on screen was given when it arrived: fixed, so a burst never changes mid-flight. */
  const given = useRef(new Map<string, number>());

  const list = Array.isArray(reactions) ? reactions.slice(-MOST_REACTIONS) : [];
  // Forget reactions the SDK has dropped, then give each new one what is left of the limit.
  const onScreen = new Set(list.map((reaction) => reaction.id));
  for (const id of given.current.keys()) if (!onScreen.has(id)) given.current.delete(id);
  let inTheAir = [...given.current.values()].reduce((total, count) => total + count, 0);
  const one = reduceMotion || reactionStyle === "single";
  for (const reaction of list) {
    if (given.current.has(reaction.id)) continue;
    const count = Math.max(0, Math.min(one ? 1 : BURST, MOST_IN_THE_AIR - inTheAir));
    given.current.set(reaction.id, count);
    inTheAir += count;
  }

  if (!visible) return null;
  const size = clamp(emojiSize, 20, 48, DEFAULTS.emojiSize);
  const lookup: Record<string, string> = {};
  for (const choice of Array.isArray(choices) ? choices : []) {
    if (typeof choice?.reactionUrl === "string" && typeof choice.emoji === "string" && choice.emoji) lookup[choice.reactionUrl] = choice.emoji;
  }

  const onLayout = (event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout;
    if (height > 0) setTravel(height);
  };

  return (
    // Mounted with no reactions too, so its height is known when the first one lands.
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={onLayout}
      style={styles.layer}
    >
      {list.flatMap((reaction) => {
        const isPicture = /^https?:\/\//i.test(reaction.reactionUrl);
        const emoji = !isPicture ? reaction.reactionUrl : typeof lookup[reaction.reactionUrl] === "string" ? lookup[reaction.reactionUrl] : null;
        const count = given.current.get(reaction.id) ?? 0;
        // A burst given before the phone said "less motion" shows one, too.
        return Array.from({ length: reduceMotion ? Math.min(1, count) : count }, (_, index) => (
          <FlyingEmoji
            key={`${reaction.id}-${index}`}
            reaction={reaction}
            emoji={emoji}
            size={size}
            travel={travel}
            index={index}
            still={reduceMotion}
            fontScaling={fontScaling}
          />
        ));
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute", top: 0, left: 0, right: 0, bottom: START_ABOVE_BOTTOM },
  emoji: { position: "absolute", alignItems: "center", justifyContent: "center" },
});
