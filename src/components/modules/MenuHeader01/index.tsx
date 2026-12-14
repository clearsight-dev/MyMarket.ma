import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TImage, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

export interface MenuHeader01Props {
  llPath?: string;
  title?: TText;
  align?: TEnum<"left" | "center">;
  /** Default: the theme's onBackground. */
  textColor?: TColor;
  titleTypography?: TTypography;
  /** Padding and margin around the heading. Default: 24 above, 8 below, 16 at the sides. */
  spacing?: TSpacing;

  // A slide-out menu's top row (fleet-lift-2 story 24, from Resort to Style's RtsMenuHeader01): a × at the left,
  // the brand logo in the middle, a line under it. Drawn in place of the heading only when the screen passes
  // `onClose`; without it the props below do nothing.
  /** The × calls it: the screen closes the menu. */
  onClose?: () => void;
  /** The brand logo, passed in by the screen (the Theme panel's `brand.logo`); never a per-tile field. */
  logo?: TImage;
  /** Logo width in px (the Theme panel's logo size, 40–200). Default: three times its height. */
  logoWidth?: TNumber;
  /** How tall the logo draws, 24–48. Default: 32. */
  logoHeight?: TNumber;
  /** Default: on. */
  showLogo?: TBoolean;
  /** A line under the row. Default: on. */
  showDivider?: TBoolean;
  /** What screen readers hear for the ×. Empty: the default. */
  closeLabel?: TText;
  /** The row's fill. Default: the theme's background. */
  backgroundColor?: TColor;
  /** Default: the theme's onBackground. */
  closeIconColor?: TColor;
  /** Default: light grey, #E2E2E2. */
  borderColor?: TColor;
}

const DEFAULTS = { title: "", closeLabel: "Close menu" };

const LOGO_HEIGHT = { min: 24, max: 48, default: 32 };
const LOGO_WIDTH = { min: 40, max: 200 };

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

const SPACING: TSpacing = { paddingTop: 24, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 };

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

/**
 * A heading over a group of menu rows ("Account", "Settings", "Links"). Renders nothing without a title.
 * Given `onClose`, a slide-out menu's top row instead (see the props).
 */
export default function MenuHeader01({
  title = DEFAULTS.title,
  align = "left",
  textColor,
  titleTypography,
  spacing,
  onClose,
  logo,
  logoWidth,
  logoHeight = LOGO_HEIGHT.default,
  showLogo = true,
  showDivider = true,
  closeLabel = DEFAULTS.closeLabel,
  backgroundColor,
  closeIconColor,
  borderColor,
}: MenuHeader01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (onClose) {
    const uri = typeof logo === "string" && logo.trim() !== "" ? logo : undefined;
    const height = clamp(logoHeight, LOGO_HEIGHT.min, LOGO_HEIGHT.max, LOGO_HEIGHT.default);
    const width = clamp(logoWidth, LOGO_WIDTH.min, LOGO_WIDTH.max, height * 3);
    return (
      <SafeAreaView
        edges={["top"]}
        style={{
          backgroundColor: getThemeValue(backgroundColor, "colors.background"),
          borderBottomWidth: showDivider === false ? 0 : StyleSheet.hairlineWidth,
          borderBottomColor: getThemeValue(borderColor, "#E2E2E2"),
        }}
      >
        <View style={styles.row}>
          {/* The logo is centred on the whole row, under the ×, so the × side needs no twin. */}
          {showLogo !== false && uri ? (
            <View pointerEvents="none" style={styles.center}>
              <Image testID="menu-header-logo" source={{ uri }} resizeMode="contain" style={{ height, width }} />
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel || DEFAULTS.closeLabel}
            hitSlop={10}
            onPress={onClose}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          >
            <Ionicons name="close" size={24} color={getThemeValue(closeIconColor, "colors.onBackground")} />
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }
  if (!title) return <EmptyTilePlaceholder tileName="MenuHeader01" height={48} message="Add a heading in the dashboard" />;
  return (
    <Text
      allowFontScaling={fontScaling}
      accessibilityRole="header"
      style={[
        spacingStyle(spacing, SPACING),
        { color: getThemeValue(textColor, "colors.onBackground"), textAlign: align === "center" ? "center" : "left" },
        text("subheading", { size: 15.75, weight: "700" }, titleTypography),
      ]}
    >
      {title}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 8 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  button: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.5 },
});
