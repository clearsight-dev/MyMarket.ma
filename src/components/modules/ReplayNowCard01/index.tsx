import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Image } from "@tiledev/react-native-performant-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

/** The product on screen, ready to draw: the screen formats the price. */
export interface ReplayNowProduct {
  id: string;
  title: string;
  /** Formatted ("$58.00"). */
  price: string;
  imageUrl?: string | null;
  /**
   * A link the host added (a lot that is a web address, not a product of the store; 2026-10-19): the
   * photo's strip says `openLabel`, there is no star, and a tap opens its page.
   */
  isLink?: boolean;
  /**
   * False: the card is words, not a button, and has no strip (a link the app can't open: the app's web
   * page loads https only). Default: a button.
   */
  canOpen?: boolean;
}

export interface ReplayNowCard01Props {
  llPath?: string;
  /** The screen shows the card now. Nothing renders otherwise, or without a product. */
  visible?: boolean;
  /** What the host is showing at this point in the recording. None: nothing renders. */
  product?: ReplayNowProduct | null;
  /** The product is in the shopper's favourites. */
  favorite?: boolean;
  /** The card: buy the product (the screen opens the variant page), or open the link. */
  onOpen?: () => void;
  onToggleFavorite?: () => void;
  onShare?: () => void;

  /** The word on the photo's strip. */
  buyLabel?: TText;
  /** The word on the photo's strip when the host's lot on screen is a link: a tap opens its page. */
  openLabel?: TText;
  /** For screen readers: the card. `{buyLabel}`, `{title}` and `{price}` become its words. */
  openAccessibilityLabel?: TText;
  /** For screen readers: the star on a product that isn't a favourite yet. */
  addFavoriteLabel?: TText;
  /** For screen readers: the star on a favourite. */
  removeFavoriteLabel?: TText;
  /** For screen readers: the share button. `{title}` becomes the product. */
  shareLabel?: TText;
  /** An Ionicons name: the star on a favourite. */
  favoriteSavedIcon?: TText;
  /** An Ionicons name: the star on a product that isn't a favourite yet. */
  favoriteNotSavedIcon?: TText;
  showBuyLabel?: TBoolean;
  /** How the product's photo fills its square: `cover` (the default) fills it, cropping the edges; `contain` shows it whole. */
  imageFit?: TEnum<"cover" | "contain">;
  showFavorite?: TBoolean;
  showShare?: TBoolean;

  cardColor?: TColor;
  /** The title, price and icons. */
  textColor?: TColor;
  buyStripColor?: TColor;
  buyLabelColor?: TColor;
  /** The star on a favourite. */
  favoriteColor?: TColor;
  titleTypography?: TTypography;
  priceTypography?: TTypography;
  /** Card corner radius, 0–24. */
  cardRadius?: TNumber;
  /** Padding and margin. Default: 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  buyLabel: "Buy",
  openLabel: "Open",
  openAccessibilityLabel: "{buyLabel} {title}, {price}",
  addFavoriteLabel: "Add to favorites",
  removeFavoriteLabel: "Remove from favorites",
  shareLabel: "Share {title}",
  favoriteSavedIcon: "star" as IconName,
  favoriteNotSavedIcon: "star-outline" as IconName,
};

const THUMB = 64;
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

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** A colour from the Live Layer, or the default when it isn't one (a bad publish still draws). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
const iconOr = (value: unknown, fallback: IconName) => (typeof value === "string" && value in Ionicons.glyphMap ? (value as IconName) : fallback);
const fill = (template: string, words: Record<string, string>) =>
  Object.entries(words).reduce((filled, [key, value]) => filled.split(`{${key}}`).join(value), template);

/**
 * The product the host is showing at this point in a recording: as the video moves through the show,
 * this follows the host's running order. The photo with its Buy strip, the title and the price are
 * one button that buys it (the screen opens the variant page); the favourite star and share sit
 * beside it, never inside it. It sits on the video, so it is a dark card with light words. A link the
 * host added (2026-10-19, `product.isLink`) is drawn the same with "Open" on its strip (`openLabel`) and
 * no star: a tap opens its page, and share shares its address. One the app can't open (`canOpen` false)
 * is words, not a button, with no strip.
 */
export default function ReplayNowCard01({
  visible = true,
  product,
  favorite = false,
  onOpen,
  onToggleFavorite,
  onShare,
  buyLabel = DEFAULTS.buyLabel,
  openLabel = DEFAULTS.openLabel,
  openAccessibilityLabel = DEFAULTS.openAccessibilityLabel,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  shareLabel = DEFAULTS.shareLabel,
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  showBuyLabel = true,
  imageFit = "cover",
  showFavorite = true,
  showShare = true,
  cardColor = "colors.scrim",
  textColor = "#FFFFFF",
  buyStripColor = "rgba(255,255,255,0.9)",
  buyLabelColor = "colors.text",
  favoriteColor = "colors.accent",
  titleTypography,
  priceTypography,
  cardRadius,
  spacing,
}: ReplayNowCard01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (!visible || !product) return null;
  const ink = getThemeValue(colorOr(textColor, "#FFFFFF"));
  // A link the host added is opened, not bought: "Open" on its strip, and nothing to keep in favourites.
  const isLink = product.isLink === true;
  const opens = product.canOpen !== false;
  const buyWord = isLink ? openLabel || DEFAULTS.openLabel : buyLabel || DEFAULTS.buyLabel;
  const words = { buyLabel: buyWord, title: product.title, price: product.price };
  const cardName = opens
    ? fill(openAccessibilityLabel || DEFAULTS.openAccessibilityLabel, words)
        .replace(/,\s*,/g, ",")
        .replace(/[,\s]+$/, "")
    : [product.title, product.price].filter(Boolean).join(", ");
  const starShown = showFavorite !== false && !isLink;
  // A link that opens nothing has no address worth sharing either.
  const shareShown = showShare !== false && opens;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: getThemeValue(colorOr(cardColor, "colors.scrim")), borderRadius: clamp(cardRadius, 0, 24, 14) },
        spacingStyle(spacing, SPACING),
      ]}
    >
      <Pressable
        accessibilityRole={opens ? "button" : "text"}
        accessibilityLabel={cardName}
        disabled={!opens}
        onPress={onOpen}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={[styles.thumb, { backgroundColor: getThemeValue("colors.surface") }]}>
          {product.imageUrl ? (
            <Image
            source={{ uri: product.imageUrl }}
            style={StyleSheet.absoluteFill}
            // Anything but "contain" (a bad publish included) fills the square.
            resizeMode={imageFit === "contain" ? "contain" : "cover"}
            transition={0}
          />
          ) : null}
          {showBuyLabel !== false && opens ? (
            <View style={[styles.buyStrip, { backgroundColor: getThemeValue(colorOr(buyStripColor, "rgba(255,255,255,0.9)")) }]}>
              <Text
                allowFontScaling={fontScaling}
                style={[{ color: getThemeValue(colorOr(buyLabelColor, "colors.text")) }, text("body", { size: 10, weight: "700" })]}
              >
                {buyWord}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.words}>
          <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: ink }, text("body", { size: 13, lineHeight: 18 }, titleTypography)]}>
            {product.title}
          </Text>
          <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 14, weight: "700" }, priceTypography)]}>
            {product.price}
          </Text>
        </View>
      </Pressable>

      {starShown || shareShown ? (
        <View style={styles.actions}>
          {starShown ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={favorite ? removeFavoriteLabel || DEFAULTS.removeFavoriteLabel : addFavoriteLabel || DEFAULTS.addFavoriteLabel}
              accessibilityState={{ selected: favorite }}
              hitSlop={6}
              onPress={onToggleFavorite}
              style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            >
              <Ionicons
                name={favorite ? iconOr(favoriteSavedIcon, DEFAULTS.favoriteSavedIcon) : iconOr(favoriteNotSavedIcon, DEFAULTS.favoriteNotSavedIcon)}
                size={19}
                color={favorite ? getThemeValue(colorOr(favoriteColor, "colors.accent")) : ink}
              />
            </Pressable>
          ) : null}
          {shareShown ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={fill(shareLabel || DEFAULTS.shareLabel, words)}
              hitSlop={6}
              onPress={onShare}
              style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            >
              <Ionicons name="share-outline" size={19} color={ink} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10 },
  open: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: { width: THUMB, height: THUMB, borderRadius: 8, overflow: "hidden", justifyContent: "flex-end" },
  buyStrip: { alignItems: "center", paddingVertical: 2 },
  words: { flex: 1, gap: 2 },
  actions: { flexDirection: "row", alignItems: "center", gap: 10 },
  action: { padding: 2 },
  pressed: { opacity: 0.8 },
});
