import { Ionicons } from "@expo/vector-icons";
import type { LivePinnedComment } from "@tiledev/sdk-apptile-live-selling";
import type { TBoolean, TColor, TSpacing, TText, TTypography } from "@tiledev/types";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface LivePinnedComment01Props {
  llPath?: string;
  /** The screen shows it now (the show is on air). Nothing renders otherwise. */
  visible?: boolean;
  /** What the host or a moderator pinned (the SDK's `session.pinnedComment`). None, or blank: nothing. */
  pinnedComment?: LivePinnedComment | null;

  /** For screen readers: read before the pinned words ("Pinned comment: …"). */
  pinnedLabel?: TText;
  /** The pin before the words. */
  showIcon?: TBoolean;

  backgroundColor?: TColor;
  textColor?: TColor;
  iconColor?: TColor;
  textTypography?: TTypography;
  /** Padding and margin. Default: 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  // Freckled Poppy's words (its `PinnedCommentBanner01`).
  pinnedLabel: "Pinned comment",
};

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

/** A colour from the Live Layer, or the default when it isn't one (a bad publish still draws). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

/**
 * The comment the host or a moderator pinned for the room (Freckled Poppy's `PinnedCommentBanner01`),
 * as a banner over the chat: two lines at most, with a pin. The SDK keeps it current (pinned,
 * replaced, unpinned, re-read after a reconnect) and drops it once the show has ended. A screen reader
 * reads it whole, as "Pinned comment: …". Nothing to tap.
 *
 * Old Amore had no pinned comment, so it is drawn as its chat lines are: a dark bubble (the page's
 * ink) with light words at 14 on 19, across the chat's width, with the pin in front.
 */
export default function LivePinnedComment01({
  visible = true,
  pinnedComment = null,
  pinnedLabel,
  showIcon = true,
  backgroundColor = "colors.text",
  textColor = "colors.background",
  iconColor = "colors.background",
  textTypography,
  spacing,
}: LivePinnedComment01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const words = typeof pinnedComment?.text === "string" ? pinnedComment.text.trim() : "";
  if (!visible || !words) return null;

  return (
    <View
      accessible
      accessibilityLabel={`${textOr(pinnedLabel, DEFAULTS.pinnedLabel)}: ${words}`}
      style={[styles.banner, spacingStyle(spacing, SPACING), { backgroundColor: getThemeValue(colorOr(backgroundColor, "colors.text")) }]}
    >
      {showIcon !== false ? <Ionicons name="pin" size={14} color={getThemeValue(colorOr(iconColor, "colors.background"))} style={styles.icon} /> : null}
      {/* Two lines: a longer pin would push the chat down the video. */}
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={2}
        style={[styles.words, { color: getThemeValue(colorOr(textColor, "colors.background")) }, text("body", { size: 14, lineHeight: 19 }, textTypography)]}
      >
        {words}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // A chat line's bubble (LiveComments01's, old Amore's): 10 round, 10 by 6 inside.
  banner: { flexDirection: "row", alignItems: "flex-start", gap: 8, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  icon: { marginTop: 2 },
  words: { flexShrink: 1 },
});
