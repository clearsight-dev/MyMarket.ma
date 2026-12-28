import type { ReactNode } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TImage, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface EmptyState01Props {
  llPath?: string;
  /** The screen shows this state now. Nothing renders otherwise. */
  visible?: boolean;
  onAction?: () => void;

  /** An Ionicons name, in the tinted circle. An unknown name falls back to the default. */
  icon?: TText;
  title?: TText;
  message?: TText;
  /** A button under the message. None without a label. */
  actionLabel?: TText;
  /**
   * Fill the space it's given and centre in it (a whole-screen state), or sit at the top (a header
   * above other content, like search's no-match over its fallback products).
   */
  fill?: TBoolean;
  /** `bold`: 17.5 pt bold. `display`: 30 pt regular, the search page's large heading. */
  titleStyle?: TEnum<"bold" | "display">;

  /** Default: soft grey, #F1F1F1. */
  circleColor?: TColor;
  /** Default: the text's ink (`colors.onBackground`), as the theme's icon colour was (2026-10-22). */
  iconColor?: TColor;
  /** Circle size, 80–200. */
  circleSize?: TNumber;
  /** Icon size, 24–96. */
  iconSize?: TNumber;
  /**
   * A picture in place of the icon and its circle: an https:// address, or a picture inside the app's
   * code (a `data:image/…` address). Empty (the default), or any other address: the icon in its circle.
   */
  image?: TImage;
  /** A drawing from the app's code, in place of the icon. A picture (`image`) takes its place. */
  illustration?: ReactNode;
  /** The picture's width, 40–320 (default 100). It is shown whole inside its width and height. */
  imageWidth?: TNumber;
  /** The picture's height, 40–400 (default 120). */
  imageHeight?: TNumber;
  /**
   * A loading spinner, for a state the screen shows while something loads (the screen decides when, with
   * `visible`). Default: off.
   */
  showSpinner?: TBoolean;
  /**
   * `replacesIcon` (the default): the spinner in place of the icon and its circle, or of the picture.
   * `aboveIcon`: the spinner above them. Anything else: the default.
   */
  spinnerPlacement?: TEnum<"replacesIcon" | "aboveIcon">;
  /** Default: the theme's primary. */
  spinnerColor?: TColor;
  /** The spinner's name for screen readers. Empty keeps the default, "Loading". */
  loadingLabel?: TText;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Default: grey, #707070. */
  messageColor?: TColor;
  messageTypography?: TTypography;
  /** Default: the theme's primary. */
  buttonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /**
   * Button corner radius, 0–24. Default: a pill (23, half the button's 46 height), like the app's other buttons
   * (ENG-955, 2026-10-22: "Only the button should be pill shaped like the rest of the app"; it was 8).
   */
  buttonRadius?: TNumber;
  /** Padding and margin. Default: 24 at the sides; at the top, 64 above and 24 below. */
  spacing?: TSpacing;
}

const DEFAULTS = { icon: "cube-outline", title: "", message: "", loadingLabel: "Loading" };

const SPACING: TSpacing = { paddingRight: 24, paddingLeft: 24 };
const SPACING_TOP: TSpacing = { paddingTop: 64, paddingRight: 24, paddingBottom: 24, paddingLeft: 24 };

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
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** Only an https:// address or a picture in the code can be drawn; anything else is no picture. */
function drawableAddress(image: unknown): string | null {
  if (typeof image !== "string") return null;
  const address = image.trim();
  return /^https:\/\//i.test(address) || /^data:image\//i.test(address) ? address : null;
}

/**
 * An icon in a tinted circle (or a picture in its place), a title, a message and an optional button: a
 * list or page with nothing to show. With no words at all it still draws its icon (decided 2026-10-04,
 * Head of Engineering). For a state shown while something loads, a spinner above the icon or picture, or
 * in its place (`showSpinner`).
 */
export default function EmptyState01({
  visible = true,
  onAction,
  icon = DEFAULTS.icon,
  title = DEFAULTS.title,
  message = DEFAULTS.message,
  actionLabel,
  fill = true,
  titleStyle = "bold",
  circleColor,
  iconColor,
  circleSize,
  iconSize,
  image,
  illustration,
  imageWidth,
  imageHeight,
  showSpinner = false,
  spinnerPlacement = "replacesIcon",
  spinnerColor,
  loadingLabel = DEFAULTS.loadingLabel,
  titleColor,
  titleTypography,
  messageColor,
  messageTypography,
  buttonColor,
  buttonTextColor,
  buttonRadius,
  spacing,
}: EmptyState01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (!visible) return null;
  const circle = clamp(circleSize, 80, 200, 134);
  const pictureAddress = drawableAddress(image);
  const iconName = (typeof icon === "string" && icon in Ionicons.glyphMap ? icon : DEFAULTS.icon) as IconName;
  const titleBase =
    titleStyle === "display"
      ? text("display", { size: 30, weight: "400", lineHeight: 36 }, titleTypography)
      : text("heading", { size: 17.5, weight: "700" }, titleTypography);

  // Only a PM's "on" draws the spinner (a bad publish keeps the state still), and only "above" keeps the
  // icon or picture with it.
  const spinnerShown = showSpinner === true;
  const spinnerAbove = spinnerShown && spinnerPlacement === "aboveIcon";
  const spinner = spinnerShown ? (
    <ActivityIndicator
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={typeof loadingLabel === "string" && loadingLabel.trim() ? loadingLabel : DEFAULTS.loadingLabel}
      size="large"
      color={getThemeValue(spinnerColor, "colors.primary")}
      style={spinnerAbove ? styles.spinnerAbove : null}
    />
  ) : null;

  return (
    <View style={[fill ? styles.fill : null, styles.block, spacingStyle(spacing, fill ? SPACING : SPACING_TOP)]}>
      {spinner}
      {spinnerShown && !spinnerAbove ? null : pictureAddress ? (
        // Decoration, as the icon is: the title and message say what the state is.
        <Image
          source={{ uri: pictureAddress }}
          resizeMode="contain"
          style={{ width: clamp(imageWidth, 40, 320, 100), height: clamp(imageHeight, 40, 400, 120) }}
        />
      ) : illustration ? (
        illustration
      ) : (
        <View style={[styles.circle, { width: circle, height: circle, borderRadius: circle / 2, backgroundColor: getThemeValue(circleColor, "#F1F1F1") }]}>
          <Ionicons name={iconName} size={clamp(iconSize, 24, 96, 58)} color={getThemeValue(iconColor, "colors.onBackground")} />
        </View>
      )}
      {title ? (
        <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[styles.title, { color: getThemeValue(titleColor, "colors.onBackground") }, titleBase]}>
          {title}
        </Text>
      ) : null}
      {message ? (
        <Text allowFontScaling={fontScaling} style={[styles.message, { color: getThemeValue(messageColor, "#707070") }, text("body", { size: 14, lineHeight: 22 }, messageTypography)]}>
          {message}
        </Text>
      ) : null}
      {actionLabel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onAction}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: getThemeValue(buttonColor, "colors.primary"), borderRadius: clamp(buttonRadius, 0, 24, 23) },
            pressed && styles.pressed,
          ]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(buttonTextColor, "colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "center" },
  block: { alignItems: "center" },
  circle: { alignItems: "center", justifyContent: "center" },
  spinnerAbove: { marginBottom: 16 },
  title: { marginTop: 24, textAlign: "center" },
  message: { marginTop: 10, textAlign: "center" },
  button: { marginTop: 28, width: "100%", maxWidth: 340, height: 46, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.8 },
});
