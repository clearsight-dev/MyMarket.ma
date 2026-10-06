import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface ReplayHeader01Props {
  llPath?: string;
  /** The screen shows the header now. Nothing renders otherwise. */
  visible?: boolean;
  /** The recording's title: the show's own, not a Live Layer field. */
  title?: string | null;
  /** The recording's sound is off. */
  muted?: boolean;
  /** There is a video to silence (not on the "no recording" state): the mute button can show. */
  canMute?: boolean;
  /** There is a video to shrink into the floating bubble: the picture-in-picture button can show. */
  canPip?: boolean;
  /** The items in the cart: the cart button's badge (none at 0, "99+" above 99). */
  cartCount?: number;
  onClose?: () => void;
  onToggleMute?: () => void;
  /** The picture-in-picture button: the video shrinks into the floating bubble. */
  onPip?: () => void;
  onCart?: () => void;

  /** For screen readers: the close button. */
  closeLabel?: TText;
  /** For screen readers: the mute button while the sound is on. */
  muteLabel?: TText;
  /** For screen readers: the mute button while the sound is off. */
  unmuteLabel?: TText;
  /** For screen readers: the picture-in-picture button. */
  pipLabel?: TText;
  /** For screen readers: the cart button, read with the count ("Cart, 3"). */
  cartLabel?: TText;
  showTitle?: TBoolean;
  showMute?: TBoolean;
  showPip?: TBoolean;
  showCart?: TBoolean;
  /** An Ionicons name: the close button's icon. */
  closeIcon?: TText;
  /** An Ionicons name: the picture-in-picture button's icon. None, or one Ionicons doesn't have: production Amber's picture-in-picture mark. */
  pipIcon?: TText;
  /** An Ionicons name: the cart button's icon. None, or one Ionicons doesn't have: the cart. */
  cartIcon?: TText;

  /** The round buttons' fill. */
  buttonColor?: TColor;
  iconColor?: TColor;
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The cart count's badge. */
  badgeColor?: TColor;
  badgeTextColor?: TColor;
  /** Button size, 32–48. */
  buttonSize?: TNumber;
  /** Padding and margin. Default: 8 above, 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  closeLabel: "Close",
  muteLabel: "Mute recording",
  unmuteLabel: "Unmute recording",
  // Production Amber's words for its picture-in-picture button.
  pipLabel: "Shrink to mini player",
  cartLabel: "Cart",
  closeIcon: "close" as IconName,
  cartIcon: "cart-outline" as IconName,
};

/**
 * Production Amber's picture-in-picture mark, from Material Icons: Ionicons has none (its
 * `contract-outline` reads as leaving full screen). The PM's `pipIcon` is an Ionicons name.
 */
const PIP_MARK = "picture-in-picture-alt" as const;

/** An Ionicons name the app can draw, or null (an empty field, a typo, a bad publish). */
const ionicon = (value: unknown): IconName | null =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, value) ? (value as IconName) : null;

const SPACING: TSpacing = { paddingTop: 8, paddingRight: 12, paddingLeft: 12 };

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

/**
 * The bar over a recording: close, the show's title, the sound on or off, picture-in-picture and the
 * cart with its count. It sits on the video, so each button is a round chip of its own, and the cart
 * keeps the right edge, as on every header. The buttons stay while the playback controls fade:
 * silencing a show or shrinking it is wanted at any moment. Picture-in-picture and the cart are
 * production Amber's (decided 2026-10-05, Head of Engineering): the screen shrinks the show into a
 * floating bubble and goes back, or opens the cart under it.
 */
export default function ReplayHeader01({
  visible = true,
  title,
  muted = false,
  canMute = true,
  canPip = true,
  cartCount = 0,
  onClose,
  onToggleMute,
  onPip,
  onCart,
  closeLabel = DEFAULTS.closeLabel,
  muteLabel = DEFAULTS.muteLabel,
  unmuteLabel = DEFAULTS.unmuteLabel,
  pipLabel = DEFAULTS.pipLabel,
  cartLabel = DEFAULTS.cartLabel,
  showTitle = true,
  showMute = true,
  showPip = true,
  showCart = true,
  closeIcon = DEFAULTS.closeIcon,
  pipIcon,
  cartIcon = DEFAULTS.cartIcon,
  buttonColor = "colors.scrim",
  iconColor = "#FFFFFF",
  titleColor = "#FFFFFF",
  titleTypography,
  badgeColor = "colors.primary",
  badgeTextColor = "colors.onPrimary",
  buttonSize,
  spacing,
}: ReplayHeader01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (!visible) return null;
  const size = clamp(buttonSize, 32, 48, 36);
  const chip = { width: size, height: size, borderRadius: size / 2, backgroundColor: getThemeValue(colorOr(buttonColor, "colors.scrim")) };
  const icon = getThemeValue(colorOr(iconColor, "#FFFFFF"));
  const closeIconName = ionicon(closeIcon) ?? DEFAULTS.closeIcon;
  const pipIconName = ionicon(pipIcon);
  const cartIconName = ionicon(cartIcon) ?? DEFAULTS.cartIcon;
  const shownTitle = showTitle !== false && typeof title === "string" ? title.trim() : "";
  const count = Math.max(0, Math.floor(Number(cartCount) || 0));
  // A label the PM cleared falls back to the default: a button is never unlabelled, or read as ", 2".
  const cartButtonLabel = cartLabel || DEFAULTS.cartLabel;

  return (
    <View style={[styles.row, spacingStyle(spacing, SPACING)]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={closeLabel || DEFAULTS.closeLabel}
        hitSlop={10}
        onPress={onClose}
        style={({ pressed }) => [styles.chip, chip, pressed && styles.pressed]}
      >
        <Ionicons name={closeIconName} size={Math.round(size * 0.6)} color={icon} />
      </Pressable>

      {/* Takes the room between the buttons either way, so the buttons stay at the right. */}
      <View style={styles.titleBox}>
        {shownTitle ? (
          <Text
            allowFontScaling={fontScaling}
            accessibilityRole="header"
            numberOfLines={1}
            style={[{ color: getThemeValue(colorOr(titleColor, "#FFFFFF")) }, text("body", { size: 15, weight: "600" }, titleTypography)]}
          >
            {shownTitle}
          </Text>
        ) : null}
      </View>

      {showMute !== false && canMute ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={muted ? unmuteLabel || DEFAULTS.unmuteLabel : muteLabel || DEFAULTS.muteLabel}
          hitSlop={10}
          onPress={onToggleMute}
          style={({ pressed }) => [styles.chip, chip, pressed && styles.pressed]}
        >
          <Ionicons name={muted ? "volume-mute" : "volume-high"} size={Math.round(size * 0.55)} color={icon} />
        </Pressable>
      ) : null}

      {showPip !== false && canPip ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={pipLabel || DEFAULTS.pipLabel}
          hitSlop={10}
          onPress={onPip}
          style={({ pressed }) => [styles.chip, chip, pressed && styles.pressed]}
        >
          {pipIconName ? (
            <Ionicons name={pipIconName} size={Math.round(size * 0.5)} color={icon} />
          ) : (
            <MaterialIcons name={PIP_MARK} size={Math.round(size * 0.5)} color={icon} />
          )}
        </Pressable>
      ) : null}

      {showCart !== false ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={count > 0 ? `${cartButtonLabel}, ${count}` : cartButtonLabel}
          hitSlop={10}
          onPress={onCart}
          style={({ pressed }) => [styles.chip, chip, pressed && styles.pressed]}
        >
          <Ionicons name={cartIconName} size={Math.round(size * 0.55)} color={icon} />
          {/* SettingsHeader01's badge, on the chip's corner. */}
          {count > 0 ? (
            <View style={[styles.badge, { backgroundColor: getThemeValue(colorOr(badgeColor, "colors.primary")) }]}>
              <Text
                allowFontScaling={fontScaling}
                style={[{ color: getThemeValue(colorOr(badgeTextColor, "colors.onPrimary")) }, text("body", { size: 10, weight: "700" })]}
              >
                {count > 99 ? "99+" : String(count)}
              </Text>
            </View>
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  chip: { alignItems: "center", justifyContent: "center" },
  titleBox: { flex: 1 },
  pressed: { opacity: 0.7 },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
});
