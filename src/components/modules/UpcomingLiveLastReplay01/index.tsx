import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type { Replay } from "@tiledev/sdk-apptile-live-selling";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface UpcomingLiveLastReplay01Props {
  llPath?: string;
  /** The store's newest recording (sdk-apptile-live-selling's `useReplays({ pageSize: 1, playableOnly: true }).replays[0]`). None: nothing drawn. */
  replay?: Replay | null;
  /** The card was tapped: open the recording. */
  onOpenReplay?: (replay: Replay) => void;

  hide?: TBoolean;
  /** The heading. */
  title?: TText;
  showTitle?: TBoolean;
  /** The first words under the recording's title. */
  replayLabel?: TText;
  /** How many products it has: `{count}` is the number. */
  itemsLabel?: TText;
  /** The same for one product. */
  oneItemLabel?: TText;
  /** For screen readers: the card, `{title}` is the recording's. */
  openLabel?: TText;

  /** The picture's size, 56–100 (default 76). */
  imageSize?: TNumber;
  /** The card's corners, 0–20 (default 12). */
  cardRadius?: TNumber;
  /** Padding and margin. Default: 24 above, 16 at the sides, 24 below. */
  spacing?: TSpacing;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The card. Default: light grey, #F6F6F6. */
  cardColor?: TColor;
  /** The recording's title on the card. Default: the theme's onBackground. */
  cardTextColor?: TColor;
  /** "Replay · date · n items" on the card. Default: grey, #707070. */
  cardDetailsColor?: TColor;
  /** The play mark on the picture. Default: white, #FFFFFF. */
  playIconColor?: TColor;
}

const DEFAULTS = {
  title: "Can't wait? Catch the last one",
  replayLabel: "Replay",
  itemsLabel: "{count} items",
  oneItemLabel: "1 item",
  openLabel: "Watch the replay: {title}",
};

const SPACING: TSpacing = { paddingTop: 24, paddingRight: 16, paddingBottom: 24, paddingLeft: 16 };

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

/** The PM's words, or the default when they're empty or not words at all (a bad publish). */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** "Nov 24" in the phone's own reading; nothing for a date that isn't one. */
function shortDate(published: string | null | undefined): string | null {
  if (!published) return null;
  const date = new Date(published);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * "Can't wait? Catch the last one" (ENG-1065): on a scheduled show's page, a card for the store's newest
 * recording, its picture with a play mark, its title, and "Replay · Nov 24 · 6 items" under it. The card
 * opens the recording. Nothing at all when the store has none.
 */
export default function UpcomingLiveLastReplay01({
  replay,
  onOpenReplay,
  hide = false,
  title,
  showTitle = true,
  replayLabel,
  itemsLabel,
  oneItemLabel,
  openLabel,
  imageSize = 76,
  cardRadius = 12,
  spacing,
  titleColor,
  titleTypography,
  cardColor,
  cardTextColor,
  cardDetailsColor,
  playIconColor,
}: UpcomingLiveLastReplay01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (hide === true || !replay || typeof replay !== "object" || !replay.id) return null;

  const size = clamp(imageSize, 56, 100, 76);
  const corners = clamp(cardRadius, 0, 20, 12);
  const pictureUrl = replay.coverUrl || replay.thumbnailUrl || null;
  const productCount = Array.isArray(replay.productIds) ? replay.productIds.length : 0;
  const details = [
    textOr(replayLabel, DEFAULTS.replayLabel),
    shortDate(replay.publishedAt),
    productCount === 1
      ? textOr(oneItemLabel, DEFAULTS.oneItemLabel)
      : productCount > 1
        ? textOr(itemsLabel, DEFAULTS.itemsLabel).split("{count}").join(String(productCount))
        : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const replayTitle = typeof replay.title === "string" ? replay.title : "";

  return (
    <View style={[styles.section, spacingStyle(spacing, SPACING)]}>
      {showTitle !== false ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[{ color: getThemeValue(titleColor, "colors.onBackground") }, text("heading", { size: 18, weight: "700", lineHeight: 24 }, titleTypography)]}
        >
          {textOr(title, DEFAULTS.title)}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={textOr(openLabel, DEFAULTS.openLabel).split("{title}").join(replayTitle)}
        onPress={() => onOpenReplay?.(replay)}
        style={({ pressed }) => [
          styles.card,
          { borderRadius: corners, backgroundColor: getThemeValue(cardColor, "#F6F6F6") },
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.picture, { width: size, height: size, borderRadius: Math.min(corners, size / 2) }]}>
          {pictureUrl ? <Image source={{ uri: pictureUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} transition={0} /> : null}
          <View style={styles.playMark}>
            <Ionicons name="play" size={18} color={getThemeValue(playIconColor, "#FFFFFF")} />
          </View>
        </View>
        <View style={styles.words}>
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={2}
            style={[{ color: getThemeValue(cardTextColor, "colors.onBackground") }, text("body", { size: 14, weight: "700", lineHeight: 19 })]}
          >
            {replayTitle}
          </Text>
          {details ? (
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={1}
              style={[{ color: getThemeValue(cardDetailsColor, "#707070") }, text("caption", { size: 12, weight: "400", lineHeight: 16 })]}
            >
              {details}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10 },
  pressed: { opacity: 0.85 },
  picture: { overflow: "hidden", backgroundColor: "#E2E2E2", alignItems: "center", justifyContent: "center" },
  // A dark disc behind the play mark, so it shows on a light picture too.
  playMark: { width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" },
  words: { flex: 1, gap: 4 },
});
