import { Ionicons } from "@expo/vector-icons";
import type { LivePinnedComment } from "@tiledev/sdk-apptile-live-selling";
import type { TBoolean, TColor, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface LivePinnedComment01Props {
  llPath?: string;
  /** The screen shows it now (the show is on air). Nothing renders otherwise. */
  visible?: boolean;
  /** What the host or a moderator pinned (the SDK's `session.pinnedComment`). None, or blank: nothing. */
  pinnedComment?: LivePinnedComment | null;

  /** A tap on it: the screen shows the pinned line in the chat (ENG-969). None: nothing to tap. */
  onPress?: () => void;

  /** For screen readers: read before the pinned words ("Pinned comment: …"). */
  pinnedLabel?: TText;
  /** For screen readers: what a tap does. */
  showInChatLabel?: TText;
  /** The pin before the words. */
  showIcon?: TBoolean;

  /** Default: see-through black, #00000073, as the chat's lines. */
  backgroundColor?: TColor;
  /** Default: white. */
  textColor?: TColor;
  /** Default: white. */
  iconColor?: TColor;
  textTypography?: TTypography;
  /** Padding and margin. Default: 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  // The banner's words.
  pinnedLabel: "Pinned comment",
  showInChatLabel: "Shows it in the chat",
};

/** The chat's look over the video (LiveComments01's, ENG-969): see-through black, white on it. */
const LOOK = { seeThrough: "#00000073", onSeeThrough: "#FFFFFF" } as const;

const SPACING: TSpacing = { marginRight: 12, marginLeft: 12 };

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

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/**
 * The comment the host or a moderator pinned for the room, as a banner over the chat: two lines at most, with a pin. The SDK keeps it current (pinned,
 * replaced, unpinned, re-read after a reconnect) and drops it once the show has ended. A screen reader
 * reads it whole, as "Pinned comment: …". A tap shows the pinned line in the chat (`onPress`, the
 * screen's; ENG-969, 2026-10-26).
 *
 * It is drawn as the chat's lines are (LiveComments01): see-through black with white words at 14 on 19,
 * across the chat's width, with the pin in front. It was the page's solid ink until 2026-10-26: ENG-969's
 * see-through pass (2026-10-22) changed the parts the ticket named and missed this one.
 */
export default function LivePinnedComment01({
  visible = true,
  pinnedComment = null,
  onPress,
  pinnedLabel,
  showInChatLabel,
  showIcon = true,
  backgroundColor,
  textColor,
  iconColor,
  textTypography,
  spacing,
}: LivePinnedComment01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const words = typeof pinnedComment?.text === "string" ? pinnedComment.text.trim() : "";
  if (!visible || !words) return null;

  return (
    <Pressable
      accessible
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${textOr(pinnedLabel, DEFAULTS.pinnedLabel)}: ${words}`}
      accessibilityHint={onPress ? textOr(showInChatLabel, DEFAULTS.showInChatLabel) : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.banner,
        spacingStyle(spacing, SPACING),
        { backgroundColor: getThemeValue(backgroundColor, LOOK.seeThrough) },
        pressed ? styles.pressed : null,
      ]}
    >
      {showIcon !== false ? <Ionicons name="pin" size={14} color={getThemeValue(iconColor, LOOK.onSeeThrough)} style={styles.icon} /> : null}
      {/* Two lines: a longer pin would push the chat down the video. */}
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={2}
        style={[styles.words, { color: getThemeValue(textColor, LOOK.onSeeThrough) }, text("body", { size: 14, lineHeight: 19 }, textTypography)]}
      >
        {words}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // A chat line's bubble (LiveComments01's): 10 round, 10 by 6 inside.
  banner: { flexDirection: "row", alignItems: "flex-start", gap: 8, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  icon: { marginTop: 2 },
  words: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
});
