import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { ConfirmDialog } from "./ConfirmDialog";

export interface SettingToggle01Props {
  llPath?: string;
  /** Empty hides the setting, its confirmation included. */
  label?: TText;
  /** The explanation under the label. Empty draws none. */
  description?: TText;
  /** The setting is on. */
  value: boolean;
  /** The switch takes no tap, e.g. until the screen knows the setting's real state. */
  disabled?: boolean;
  /** The shopper turned the setting on (`true`) or off (`false`). With `confirmTurnOff`, off only comes after Confirm. */
  onChange?: (next: boolean) => void;
  /** For screen readers: the switch. `{label}` becomes the label. Emptied, it falls back to the default. */
  accessibilityLabel?: TText;

  /** Default: the theme's onBackground. */
  labelColor?: TColor;
  labelTypography?: TTypography;
  /** Default: grey, #707070. */
  descriptionColor?: TColor;
  descriptionTypography?: TTypography;
  /** The switch's track when on. Default: the theme's primary. */
  switchOnColor?: TColor;
  /** The switch's track when off. Default: grey, #D4D4D4. */
  switchOffColor?: TColor;
  /** Padding and margin. Default: 16 above and at the sides. */
  spacing?: TSpacing;

  /**
   * Turning the switch off asks first: the dialog opens instead of `onChange(false)`, Confirm calls
   * `onChange(false)`, and the dialog closes once `value` is false. Turning it on never asks.
   */
  confirmTurnOff?: TBoolean;
  /** The screen is turning the setting off: a spinner on Confirm, and the dialog takes no tap. */
  turningOff?: boolean;
  /** The dialog's question. Emptied, the dialog has no message. */
  confirmMessage?: TText;
  /** The dialog's Confirm button. Emptied, it falls back to the default. */
  confirmLabel?: TText;
  /** The dialog's Cancel button. Emptied, it falls back to the default. */
  cancelLabel?: TText;
  /** For screen readers: the spinner on Confirm. Emptied, it falls back to the default. */
  turningOffLabel?: TText;
  /** The dialog's panel. Default: white, #FFFFFF. */
  confirmBackgroundColor?: TColor;
  /** The dialog's question. Default: the theme's onBackground. */
  confirmMessageColor?: TColor;
  /** The wash behind the dialog. Default: black at 20%, rgba(0,0,0,0.2). */
  confirmBackdropColor?: TColor;
  /** Confirm's fill. Default: the theme's primary. */
  confirmAccentColor?: TColor;
  /** Confirm's words, and its spinner while turning off, on its fill. Default: the theme's onPrimary. */
  confirmButtonTextColor?: TColor;
  confirmMessageTypography?: TTypography;
  /** The dialog's corner radius, 0–24. */
  confirmRadius?: TNumber;
  /** The corner radius of the dialog's buttons, 0–24. */
  confirmButtonRadius?: TNumber;
}

/** The dialog's words are production's Notifications screen's, the one setting it asked about. */
const DEFAULTS = {
  label: "",
  description: "",
  accessibilityLabel: "{label}",
  confirmMessage: "Do you want to disable general notifications?",
  confirmLabel: "Disable General Notifications",
  cancelLabel: "Cancel",
  turningOffLabel: "Turning off",
};

const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingLeft: 16 };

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
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

/**
 * One setting: its label and a switch on one line, the explanation under them. The screen keeps the
 * setting and passes `value` in; the tile says what the shopper asked for (`onChange`). With
 * `confirmTurnOff`, turning it off first asks in a dialog that is part of this tile.
 */
export default function SettingToggle01({
  label = DEFAULTS.label,
  description = DEFAULTS.description,
  value,
  disabled = false,
  onChange,
  accessibilityLabel,
  labelColor,
  labelTypography,
  descriptionColor,
  descriptionTypography,
  switchOnColor,
  switchOffColor,
  spacing,
  confirmTurnOff = false,
  turningOff = false,
  confirmMessage = DEFAULTS.confirmMessage,
  confirmLabel,
  cancelLabel,
  turningOffLabel,
  confirmBackgroundColor,
  confirmMessageColor,
  confirmBackdropColor,
  confirmAccentColor,
  confirmButtonTextColor,
  confirmMessageTypography,
  confirmRadius,
  confirmButtonRadius,
}: SettingToggle01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const isOn = value === true;

  // The screen closes the dialog by turning the setting off.
  useEffect(() => {
    if (!isOn) setConfirmationOpen(false);
  }, [isOn]);

  // After every hook, so hiding never changes the hook order.
  if (!label) return null;

  const switchName = textOr(accessibilityLabel, DEFAULTS.accessibilityLabel).split("{label}").join(label);
  const changeSwitch = (next: boolean) => {
    if (disabled) return;
    if (!next && confirmTurnOff) setConfirmationOpen(true);
    else onChange?.(next);
  };

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      <View style={styles.row}>
        <Text allowFontScaling={fontScaling} style={[styles.label, { color: getThemeValue(labelColor, "colors.onBackground") }, text("body", { size: 17.5, weight: "600" }, labelTypography)]}>{label}</Text>
        <Switch
          value={isOn}
          disabled={disabled}
          onValueChange={changeSwitch}
          accessibilityLabel={switchName}
          accessibilityHint={typeof description === "string" && description ? description : undefined}
          accessibilityState={{ checked: isOn, disabled }}
          trackColor={{ true: getThemeValue(switchOnColor, "colors.primary"), false: getThemeValue(switchOffColor, "#D4D4D4") }}
        />
      </View>
      {description ? (
        <Text allowFontScaling={fontScaling} style={[styles.description, { color: getThemeValue(descriptionColor, "#707070") }, text("body", { size: 14, lineHeight: 26 }, descriptionTypography)]}>
          {description}
        </Text>
      ) : null}
      {confirmTurnOff ? (
        <ConfirmDialog
          visible={confirmationOpen}
          busy={turningOff}
          onCancel={() => setConfirmationOpen(false)}
          onConfirm={() => onChange?.(false)}
          message={confirmMessage}
          confirmLabel={textOr(confirmLabel, DEFAULTS.confirmLabel)}
          cancelLabel={textOr(cancelLabel, DEFAULTS.cancelLabel)}
          busyLabel={textOr(turningOffLabel, DEFAULTS.turningOffLabel)}
          backgroundColor={getThemeValue(confirmBackgroundColor, "#FFFFFF")}
          messageColor={getThemeValue(confirmMessageColor, "colors.onBackground")}
          backdropColor={getThemeValue(confirmBackdropColor, "rgba(0,0,0,0.2)")}
          accentColor={getThemeValue(confirmAccentColor, "colors.primary")}
          confirmTextColor={getThemeValue(confirmButtonTextColor, "colors.onPrimary")}
          messageTypography={confirmMessageTypography}
          borderRadius={confirmRadius}
          buttonRadius={confirmButtonRadius}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  label: { flexShrink: 1 },
  description: { marginTop: 8 },
});
