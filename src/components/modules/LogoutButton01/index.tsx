import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { useTheme } from "@/core/providers";
import { ConfirmDialog, type IconName } from "./ConfirmDialog";

export interface LogoutButton01Props {
  llPath?: string;
  /** Someone is signed in. Nothing renders otherwise, the confirmation included. */
  signedIn?: boolean;
  label?: TText;
  /** An Ionicons name. An unknown name falls back to the default icon. */
  icon?: TText;
  showIcon?: TBoolean;
  /** Default: `center`. */
  align?: TEnum<"left" | "center">;
  /** The words and the icon. Default: red, #B3261E. */
  color?: TColor;
  labelTypography?: TTypography;
  /** Padding and margin. Default: 24 above and below, 16 at the sides. */
  spacing?: TSpacing;

  /**
   * The shopper confirmed: the screen signs out (sdk-shopify's `useCustomer().logout`). A tap on the
   * button only opens the confirmation; Cancel, the backdrop and Android's back close it without
   * calling this. While the promise it returns is on its way, Confirm spins (2026-10-13, "Way 1").
   */
  onConfirmLogout?: () => void | Promise<unknown>;
  /** The screen says it is signing out: a spinner on Confirm, and the confirmation takes no tap. */
  loggingOut?: boolean;

  /** The confirmation's heading. Emptied, it draws no heading. */
  confirmTitle?: TText;
  /** Emptied, the confirmation has no message. */
  confirmMessage?: TText;
  /** The confirmation's Confirm button. Emptied, it falls back to the default. */
  confirmLabel?: TText;
  /** The confirmation's Cancel button. Emptied, it falls back to the default. */
  cancelLabel?: TText;
  /** An Ionicons name, in the tinted circle above the confirmation's title. An unknown name falls back to the default. */
  confirmIcon?: TText;
  showConfirmIcon?: TBoolean;
  /** Warning colours: Confirm and the icon red (#B3261E), the circle soft grey. */
  confirmDestructive?: TBoolean;
  /** The confirmation's panel. Default: white, #FFFFFF. */
  confirmBackgroundColor?: TColor;
  /** The confirmation's title. Default: the theme's onBackground. */
  confirmTitleColor?: TColor;
  /** The confirmation's message. Default: grey, #707070. */
  confirmMessageColor?: TColor;
  /** The wash behind the confirmation. Default: black at 20%, rgba(0,0,0,0.2). */
  confirmBackdropColor?: TColor;
  /** Confirm's fill and the icon's colour. Default: the theme's primary (red, #B3261E, with `confirmDestructive`). */
  confirmAccentColor?: TColor;
  /** Confirm's words, and its spinner while signing out, on its fill. Default: the theme's onPrimary. */
  confirmButtonTextColor?: TColor;
  confirmTitleTypography?: TTypography;
  /** The confirmation's corner radius, 0–24. */
  confirmRadius?: TNumber;
  /** The corner radius of the confirmation's Cancel and Confirm, 0–24. */
  confirmButtonRadius?: TNumber;
}

/** The words and icons, as the Account screen set them before the confirmation became part of this tile. */
const DEFAULTS = {
  label: "Logout",
  icon: "log-out-outline",
  confirmTitle: "Confirm Logout",
  confirmMessage: "Are you sure you want to log out? Sign in again to access your orders.",
  confirmLabel: "Logout",
  cancelLabel: "Cancel",
  confirmIcon: "log-out-outline",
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

/** The icon when Ionicons has it, the default otherwise. */
const knownIcon = (name: unknown, fallback: string) => (typeof name === "string" && name in Ionicons.glyphMap ? name : fallback) as IconName;

/**
 * Sign out, shown while someone is signed in. A tap opens the confirmation; Confirm asks the screen
 * to sign out (`onConfirmLogout`), and the tile, confirmation and all, goes once nobody is signed in.
 */
export default function LogoutButton01({
  signedIn = false,
  label = DEFAULTS.label,
  icon = DEFAULTS.icon,
  showIcon = true,
  align = "center",
  color,
  labelTypography,
  spacing,
  onConfirmLogout,
  loggingOut = false,
  confirmTitle = DEFAULTS.confirmTitle,
  confirmMessage = DEFAULTS.confirmMessage,
  confirmLabel,
  cancelLabel,
  confirmIcon,
  showConfirmIcon = true,
  confirmDestructive = false,
  confirmBackgroundColor,
  confirmTitleColor,
  confirmMessageColor,
  confirmBackdropColor,
  confirmAccentColor,
  confirmButtonTextColor,
  confirmTitleTypography,
  confirmRadius,
  confirmButtonRadius,
}: LogoutButton01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  // The sign-out `onConfirmLogout` started, until its promise settles.
  const [signingOut, setSigningOut] = useState(false);
  const confirm = onConfirmLogout
    ? () => {
        const signingOutNow = onConfirmLogout();
        if (!signingOutNow || typeof signingOutNow.then !== "function") return;
        setSigningOut(true);
        signingOutNow.then(
          () => setSigningOut(false),
          () => setSigningOut(false),
        );
      }
    : undefined;

  // Signed out, the confirmation goes with the tile, so signing in again doesn't bring it back open.
  useEffect(() => {
    if (!signedIn) setConfirmationOpen(false);
  }, [signedIn]);

  if (!signedIn || !label) return null;
  const colors = {
    text: getThemeValue(color, "#B3261E"),
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setConfirmationOpen(true)}
        style={({ pressed }) => [
          styles.row,
          spacingStyle(spacing, SPACING),
          align === "left" ? styles.atStart : styles.centred,
          pressed && styles.pressed,
        ]}
      >
        {showIcon ? <Ionicons name={knownIcon(icon, DEFAULTS.icon)} size={22} color={colors.text} /> : null}
        <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, text("body", { size: 14 }, labelTypography)]}>{label}</Text>
      </Pressable>
      <ConfirmDialog
        visible={confirmationOpen}
        busy={loggingOut || signingOut}
        onCancel={() => setConfirmationOpen(false)}
        onConfirm={confirm}
        title={confirmTitle}
        message={confirmMessage}
        confirmLabel={confirmLabel || DEFAULTS.confirmLabel}
        cancelLabel={cancelLabel || DEFAULTS.cancelLabel}
        icon={knownIcon(confirmIcon, DEFAULTS.confirmIcon)}
        showIcon={showConfirmIcon}
        destructive={confirmDestructive}
        backgroundColor={getThemeValue(confirmBackgroundColor, "#FFFFFF")}
        titleColor={getThemeValue(confirmTitleColor, "colors.onBackground")}
        messageColor={getThemeValue(confirmMessageColor, "#707070")}
        backdropColor={getThemeValue(confirmBackdropColor, "rgba(0,0,0,0.2)")}
        accentColor={getThemeValue(confirmAccentColor, confirmDestructive ? "#B3261E" : "colors.primary")}
        confirmTextColor={getThemeValue(confirmButtonTextColor, "colors.onPrimary")}
        titleTypography={confirmTitleTypography}
        borderRadius={confirmRadius}
        buttonRadius={confirmButtonRadius}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  atStart: { justifyContent: "flex-start" },
  centred: { justifyContent: "center", gap: 8 },
  pressed: { opacity: 0.6 },
});
