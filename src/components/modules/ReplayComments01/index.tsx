import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useTheme } from "@/core/providers";

/** One comment from the show's chat. */
export interface ReplayCommentItem {
  id: string;
  /** The name it was said under. */
  author: string;
  text: string;
  /** Said by the host: drawn under `hostName`. */
  fromHost?: boolean;
}

export interface ReplayComments01Props {
  llPath?: string;
  /** The screen shows the chat now. Nothing renders otherwise. */
  visible?: boolean;
  /** What has been said up to this point of the recording, oldest first. */
  comments?: TList<ReplayCommentItem>;
  /** The recording has a chat at all: the show and hide button can appear. */
  hasChat?: boolean;
  /** The shopper put the chat away. */
  hidden?: boolean;
  onToggleHidden?: () => void;

  /** The name on the host's own comments (the chat file says "You"). The screen gives the store's name. */
  hostName?: TText;
  hideLabel?: TText;
  showLabel?: TText;
  /** The button that puts the chat away and brings it back. */
  showToggle?: TBoolean;
  /** The chat's height at most, as a share of the screen, 10–40 (%). */
  maxHeightPercent?: TNumber;

  bubbleColor?: TColor;
  /** The host's own comments. Empty: `bubbleColor`, as everyone's. */
  hostBubbleColor?: TColor;
  /** The host's own comments sit on the right, everyone else's on the left. Default: off, all on the left. */
  hostOnRight?: TBoolean;
  authorColor?: TColor;
  textColor?: TColor;
  toggleColor?: TColor;
  toggleTextColor?: TColor;
  authorTypography?: TTypography;
  textTypography?: TTypography;
  /** Padding and margin. Default: 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  hostName: "Host",
  hideLabel: "Hide Comments",
  showLabel: "Show Comments",
  maxHeightPercent: 22,
};

const SPACING: TSpacing = { paddingRight: 12, paddingLeft: 12 };
/** Points from the bottom that still count as "at the bottom": a resting thumb mustn't stop the chat following. */
const AT_BOTTOM = 24;
/** A scroll of our own reports on its way down; those reports aren't the shopper scrolling up. */
const OWN_SCROLL_MS = 400;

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
 * A recorded show's chat, revealed as the video plays: the screen passes what had been said up to
 * that point, and the pane keeps the newest in view unless the shopper has scrolled up to read back.
 * It takes at most a share of the screen (22% by default), so the video stays the show. The host's own
 * comments are drawn under the store's name; they can have a colour of their own and sit on the right
 * (both off by default: drawn like everyone's). A button puts the chat away and brings it back; it shows
 * only when the recording has a chat, and not over an empty pane before anyone has spoken. Read only:
 * nobody is here to reply to.
 */
export default function ReplayComments01({
  visible = true,
  comments = [],
  hasChat = false,
  hidden = false,
  onToggleHidden,
  hostName = DEFAULTS.hostName,
  hideLabel = DEFAULTS.hideLabel,
  showLabel = DEFAULTS.showLabel,
  showToggle = true,
  maxHeightPercent,
  bubbleColor = "colors.scrim",
  hostBubbleColor,
  hostOnRight = false,
  authorColor = "#FFFFFF",
  textColor = "#FFFFFF",
  toggleColor = "colors.scrim",
  toggleTextColor = "#FFFFFF",
  authorTypography,
  textTypography,
  spacing,
}: ReplayComments01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { height: screenHeight } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const scroller = useRef<ScrollView>(null);
  // Following the newest comment: true at the bottom, false once the shopper scrolls up to read back.
  const following = useRef(true);
  const ownScrollUntil = useRef(0);

  const scrollToNewest = useCallback(() => {
    ownScrollUntil.current = Date.now() + OWN_SCROLL_MS;
    scroller.current?.scrollToEnd({ animated: !reduceMotion });
  }, [reduceMotion]);
  const onContentSizeChange = useCallback(() => {
    if (following.current) scrollToNewest();
  }, [scrollToNewest]);
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (Date.now() < ownScrollUntil.current) return;
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    following.current = contentSize.height - contentOffset.y - layoutMeasurement.height <= AT_BOTTOM;
  }, []);
  // A list that is already full stays the same size as comments come in: scroll for them too.
  const newestId = comments[comments.length - 1]?.id;
  useEffect(() => {
    if (newestId && following.current) scrollToNewest();
  }, [newestId, scrollToNewest]);

  if (!visible) return null;
  const paneShown = !hidden && comments.length > 0;
  // Nothing to hide over an empty pane; once put away, the button stays to bring it back.
  const toggleShown = showToggle !== false && hasChat && (comments.length > 0 || hidden);
  if (!paneShown && !toggleShown) return null;

  const host = hostName || DEFAULTS.hostName;
  const maxHeight = Math.round((screenHeight * clamp(maxHeightPercent, 10, 40, DEFAULTS.maxHeightPercent)) / 100);
  const bubble = getThemeValue(colorOr(bubbleColor, "colors.scrim"));
  // The host's own comments: their own colour when the PM gave one, else everyone's.
  const hostBubble = getThemeValue(colorOr(hostBubbleColor, colorOr(bubbleColor, "colors.scrim")));
  const authorInk = getThemeValue(colorOr(authorColor, "#FFFFFF"));
  const textInk = getThemeValue(colorOr(textColor, "#FFFFFF"));
  const toggleInk = getThemeValue(colorOr(toggleTextColor, "#FFFFFF"));
  const toggleWords = hidden ? showLabel || DEFAULTS.showLabel : hideLabel || DEFAULTS.hideLabel;

  return (
    <View style={[styles.root, spacingStyle(spacing, SPACING)]}>
      {paneShown ? (
        <ScrollView
          ref={scroller}
          style={{ maxHeight }}
          contentContainerStyle={styles.pane}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={onContentSizeChange}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {comments.map((comment) => {
            const author = comment.fromHost ? host : comment.author;
            return (
              <View
                key={comment.id}
                accessible
                accessibilityLabel={`${author}: ${comment.text}`}
                style={[
                  styles.bubble,
                  { backgroundColor: comment.fromHost ? hostBubble : bubble },
                  comment.fromHost && hostOnRight === true && styles.onTheRight,
                ]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: authorInk }, text("body", { size: 14, weight: "700", lineHeight: 19 }, authorTypography)]}>
                  {author}
                </Text>
                <Text allowFontScaling={fontScaling} style={[{ color: textInk }, text("body", { size: 14, lineHeight: 19 }, textTypography)]}>
                  {comment.text}
                </Text>
              </View>
            );
          })}
        </ScrollView>
      ) : null}
      {toggleShown ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={toggleWords}
          accessibilityState={{ expanded: !hidden }}
          hitSlop={6}
          onPress={onToggleHidden}
          style={({ pressed }) => [styles.toggle, { backgroundColor: getThemeValue(colorOr(toggleColor, "colors.scrim")) }, pressed && styles.pressed]}
        >
          <Ionicons name={hidden ? "chevron-up" : "chevron-down"} size={15} color={toggleInk} />
          <Text allowFontScaling={fontScaling} style={[{ color: toggleInk }, text("body", { size: 13, weight: "600" })]}>
            {toggleWords}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  pane: { gap: 6, paddingVertical: 4 },
  bubble: { maxWidth: "70%", alignSelf: "flex-start", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  onTheRight: { alignSelf: "flex-end" },
  toggle: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 6 },
  pressed: { opacity: 0.7 },
});
