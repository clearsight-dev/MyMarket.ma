import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography, TUrl } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface SocialLinks01Props {
  llPath?: string;
  /** The heading above the icons. Empty shows no heading. */
  title?: TText;
  /** Default: on. */
  showTitle?: TBoolean;
  /** Default: left. */
  titleAlign?: TEnum<"left" | "center">;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  /** Over the default: heading, size 16, semibold. */
  titleTypography?: TTypography;

  /**
   * Each network's page: an https:// address. Empty, or anything else, hides that network's icon. The
   * icons always show in this order.
   */
  facebookUrl?: TUrl;
  /** X, which was Twitter. */
  xUrl?: TUrl;
  instagramUrl?: TUrl;
  youtubeUrl?: TUrl;
  tiktokUrl?: TUrl;
  discordUrl?: TUrl;
  pinterestUrl?: TUrl;
  threadsUrl?: TUrl;
  snapchatUrl?: TUrl;
  whatsappUrl?: TUrl;
  linkedinUrl?: TUrl;
  redditUrl?: TUrl;
  twitchUrl?: TUrl;
  vimeoUrl?: TUrl;
  tumblrUrl?: TUrl;

  /** `spread` (the default): the icons evenly across the band. `left` or `center`: together, `gap` apart. */
  align?: TEnum<"spread" | "left" | "center">;
  /** Between the icons when they sit together, 8–48 (default 24). */
  gap?: TNumber;
  /** 16–48 (default 28). */
  iconSize?: TNumber;
  /** Default: the theme's onBackground. */
  iconColor?: TColor;
  /** The band behind the icons. Default: soft grey, #F1F1F1. */
  bandColor?: TColor;
  /** Each icon's name for screen readers; `{network}` is the network's name. Default: "{network}". */
  linkAccessibilityLabel?: TText;
  /** Padding and margin round the tile. Default: 16 all round. */
  spacing?: TSpacing;

  /** A tap on an icon: the screen opens the page. */
  onPressUrl?: (url: string) => void;
}

const DEFAULTS = {
  title: "",
  linkAccessibilityLabel: "{network}",
  iconSize: 28,
  gap: 24,
  /** The networks' own names, for screen readers. */
  networkNames: {
    facebookUrl: "Facebook",
    xUrl: "X",
    instagramUrl: "Instagram",
    youtubeUrl: "YouTube",
    tiktokUrl: "TikTok",
    discordUrl: "Discord",
    pinterestUrl: "Pinterest",
    threadsUrl: "Threads",
    snapchatUrl: "Snapchat",
    whatsappUrl: "WhatsApp",
    linkedinUrl: "LinkedIn",
    redditUrl: "Reddit",
    twitchUrl: "Twitch",
    vimeoUrl: "Vimeo",
    tumblrUrl: "Tumblr",
  },
};

type NetworkLink = keyof typeof DEFAULTS.networkNames;

/** The networks in the order their icons show, each with its logo from Ionicons. */
const NETWORKS: { link: NetworkLink; icon: IconName }[] = [
  { link: "facebookUrl", icon: "logo-facebook" },
  { link: "xUrl", icon: "logo-x" },
  { link: "instagramUrl", icon: "logo-instagram" },
  { link: "youtubeUrl", icon: "logo-youtube" },
  { link: "tiktokUrl", icon: "logo-tiktok" },
  { link: "discordUrl", icon: "logo-discord" },
  { link: "pinterestUrl", icon: "logo-pinterest" },
  { link: "threadsUrl", icon: "logo-threads" },
  { link: "snapchatUrl", icon: "logo-snapchat" },
  { link: "whatsappUrl", icon: "logo-whatsapp" },
  { link: "linkedinUrl", icon: "logo-linkedin" },
  { link: "redditUrl", icon: "logo-reddit" },
  { link: "twitchUrl", icon: "logo-twitch" },
  { link: "vimeoUrl", icon: "logo-vimeo" },
  { link: "tumblrUrl", icon: "logo-tumblr" },
];

/** The smallest a finger can reliably tap; a smaller icon reaches it with an invisible margin. */
const SMALLEST_TAP = 44;

const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 };

const JUSTIFY = { spread: "space-evenly", left: "flex-start", center: "center" } as const;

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

/** A number in range, or the fallback when it isn't a number (a publish may send "2" or words). */
function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

/** Words the PM set, trimmed; anything else is none. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * A row of social icons on a band, each opening its network's page, under an optional heading. The PM
 * fills one link per network (Facebook, X, Instagram, YouTube, TikTok, Discord, Pinterest, Threads,
 * Snapchat, WhatsApp, LinkedIn, Reddit, Twitch, Vimeo, Tumblr); an empty one hides that icon, and the icons keep this order. A tap reports the
 * page and the screen opens it. Without a network that has an https link it draws nothing.
 */
export default function SocialLinks01({
  title = DEFAULTS.title,
  showTitle = true,
  titleAlign = "left",
  titleColor,
  titleTypography,
  facebookUrl,
  xUrl,
  instagramUrl,
  youtubeUrl,
  tiktokUrl,
  discordUrl,
  pinterestUrl,
  threadsUrl,
  snapchatUrl,
  whatsappUrl,
  linkedinUrl,
  redditUrl,
  twitchUrl,
  vimeoUrl,
  tumblrUrl,
  align = "spread",
  gap,
  iconSize,
  iconColor,
  bandColor,
  linkAccessibilityLabel = DEFAULTS.linkAccessibilityLabel,
  spacing,
  onPressUrl,
}: SocialLinks01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();

  const pages: Record<NetworkLink, unknown> = {
    facebookUrl,
    xUrl,
    instagramUrl,
    youtubeUrl,
    tiktokUrl,
    discordUrl,
    pinterestUrl,
    threadsUrl,
    snapchatUrl,
    whatsappUrl,
    linkedinUrl,
    redditUrl,
    twitchUrl,
    vimeoUrl,
    tumblrUrl,
  };
  const links = NETWORKS.flatMap(({ link, icon }) => {
    const page = wordsOf(pages[link]);
    return /^https:\/\/\S+$/i.test(page) ? [{ link, icon, page, name: DEFAULTS.networkNames[link] }] : [];
  });
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (links.length === 0) return <EmptyTilePlaceholder tileName="SocialLinks01" height={64} message="Add the store's pages in the dashboard" />;

  const heading = showTitle !== false ? wordsOf(title) : "";
  const size = numberInRange(iconSize, 16, 48, DEFAULTS.iconSize);
  const reach = Math.max(0, (SMALLEST_TAP - size) / 2);
  const together = align === "left" || align === "center";
  const label = wordsOf(linkAccessibilityLabel) || DEFAULTS.linkAccessibilityLabel;

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {heading ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[
            styles.heading,
            titleAlign === "center" ? styles.centred : null,
            { color: getThemeValue(titleColor, "colors.onBackground") },
            text("heading", { size: 16, weight: "600" }, titleTypography),
          ]}
        >
          {heading}
        </Text>
      ) : null}
      <View
        testID="social-links-band"
        style={[
          styles.band,
          {
            backgroundColor: getThemeValue(bandColor, "#F1F1F1"),
            justifyContent: together ? JUSTIFY[align] : JUSTIFY.spread,
            columnGap: together ? numberInRange(gap, 8, 48, DEFAULTS.gap) : 0,
          },
        ]}
      >
        {links.map(({ link, icon, page, name }) => (
          <Pressable
            key={link}
            accessibilityRole="link"
            accessibilityLabel={label.split("{network}").join(name)}
            hitSlop={reach}
            onPress={() => onPressUrl?.(page)}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Ionicons name={icon} size={size} color={getThemeValue(iconColor, "colors.onBackground")} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { marginBottom: 12 },
  centred: { textAlign: "center" },
  band: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", rowGap: 16, paddingVertical: 16, paddingHorizontal: 16 },
  pressed: { opacity: 0.6 },
});
