import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TImage, TNumber, TShopifyCollection, TSpacing, TText, TTypography } from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface ImageBanner01Props {
  llPath?: string;
  /**
   * The picture: an https:// address, or a picture inside the app's code (a `data:image/…` address, for
   * one that must show with no network and in the web preview). Anything else draws nothing.
   */
  imageUrl?: TImage;
  /** The picture's width over its height, 0.25–4 (default 480/697, a tall portrait). Anything else: the default. */
  aspectRatio?: TNumber;
  /** What screen readers say for the picture. Empty: the words over it, else the default. */
  accessibilityLabel?: TText;
  /** The collection a tap opens, by its Shopify handle. Empty: the banner is a picture, not a link. */
  collectionHandle?: TShopifyCollection;
  /** Default: off. */
  hide?: TBoolean;
  /** Corner radius, 0–24 (default 0, square). */
  cornerRadius?: TNumber;
  /** Padding and margin of the banner. Default: none, edge to edge. */
  spacing?: TSpacing;

  /** Words over the picture, at its foot (a collection's name). Empty: none. */
  title?: TText;
  /** Where the words sit along the foot: `left` (default) or `center`. */
  titleAlign?: TEnum<"left" | "center">;
  /** Default: the colour that sits on the brand colour (white on most themes). */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** How far the words sit from the picture's edges, 0–40 (default 20). */
  titleInset?: TNumber;
  /**
   * A dark fade over the picture's lower third, so the words read on a light photo: its strength at
   * the foot, 0–80 % (default 0, none).
   */
  shadeStrength?: TNumber;

  /** A tap, with the banner's collection: the screen opens it. Only when there is a collection. */
  onPress?: (collectionHandle: string) => void;
}

const DEFAULTS = { accessibilityLabel: "Banner", aspectRatio: 480 / 697, titleInset: 20 };

const SPACING: TSpacing = {};

/** Where the shade starts (transparent) and ends (at full strength), down the picture. */
const SHADE_LOCATIONS = [0.7, 1] as const;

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

/** Only an https:// address or a picture in the code can be drawn; anything else is no picture. */
function drawableAddress(imageUrl: unknown): string | null {
  if (typeof imageUrl !== "string") return null;
  const address = imageUrl.trim();
  return /^https:\/\//i.test(address) || /^data:image\//i.test(address) ? address : null;
}

/**
 * One picture across the screen at its own shape, so nothing below it jumps when it loads, with
 * optional words at its foot over an optional shade. With a collection it is a link that reports the
 * collection, and the screen opens it; without one it is a picture screen readers describe. Without a
 * picture it draws nothing.
 */
export default function ImageBanner01({
  imageUrl,
  aspectRatio,
  accessibilityLabel,
  collectionHandle,
  hide = false,
  cornerRadius,
  spacing,
  title,
  titleAlign = "left",
  titleColor = "colors.onPrimary",
  titleTypography,
  titleInset,
  shadeStrength,
  onPress,
}: ImageBanner01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const address = drawableAddress(imageUrl);
  if (hide || !address) return null;

  const shape = numberInRange(aspectRatio, 0.25, 4, DEFAULTS.aspectRatio);
  const radius = numberInRange(cornerRadius, 0, 24, 0);
  const words = typeof title === "string" ? title.trim() : "";
  const shade = numberInRange(shadeStrength, 0, 80, 0);
  const inset = numberInRange(titleInset, 0, 40, DEFAULTS.titleInset);
  const label =
    (typeof accessibilityLabel === "string" && accessibilityLabel.trim()) || words || DEFAULTS.accessibilityLabel;
  const handle = typeof collectionHandle === "string" ? collectionHandle.trim() : "";
  const image = (
    <Image
      source={{ uri: address }}
      resizeMode="cover"
      style={[styles.picture, { aspectRatio: shape, borderRadius: radius }]}
    />
  );
  // The words and the shade lie over the picture, which keeps its own shape; without them it stands alone.
  const picture =
    words || shade > 0 ? (
      <View>
        {image}
        {shade > 0 ? (
          <LinearGradient
            pointerEvents="none"
            colors={["rgba(0,0,0,0)", `rgba(0,0,0,${shade / 100})`]}
            locations={SHADE_LOCATIONS}
            style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          />
        ) : null}
        {words ? (
          <View
            pointerEvents="none"
            style={[
              styles.words,
              { left: inset, right: inset, bottom: inset, alignItems: titleAlign === "center" ? "center" : "flex-start" },
            ]}
          >
            <Text
              allowFontScaling={fontScaling}
              style={[{ color: getThemeValue(titleColor) }, text("heading", { size: 19, weight: "700" }, titleTypography)]}
            >
              {words}
            </Text>
          </View>
        ) : null}
      </View>
    ) : (
      image
    );

  if (handle && onPress) {
    return (
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={label}
        onPress={() => onPress(handle)}
        style={({ pressed }) => [spacingStyle(spacing, SPACING), pressed && styles.pressed]}
      >
        {picture}
      </Pressable>
    );
  }
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={spacingStyle(spacing, SPACING)}>
      {picture}
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { width: "100%", overflow: "hidden" },
  words: { position: "absolute" },
  pressed: { opacity: 0.85 },
});
