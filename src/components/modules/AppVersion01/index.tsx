import type { TBoolean, TColor, TSpacing, TText, TTypography } from "@tiledev/types";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface AppVersion01Props {
  llPath?: string;
  /** The store version, e.g. "6.1.1". Nothing renders without it. */
  version?: string | null;
  /** The build's QA reference, shown under the version. */
  refNumber?: string | null;
  versionLabel?: TText;
  refNumberLabel?: TText;
  showRefNumber?: TBoolean;
  /** Default: grey, #707070. */
  textColor?: TColor;
  textTypography?: TTypography;
  /** Padding and margin. Default: 16 above, 16 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = { versionLabel: "App Ver:", refNumberLabel: "Ref Number:" };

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

/** The app's version and build reference, centred, at the foot of a settings screen. */
export default function AppVersion01({
  version,
  refNumber,
  versionLabel = DEFAULTS.versionLabel,
  refNumberLabel = DEFAULTS.refNumberLabel,
  showRefNumber = true,
  textColor,
  textTypography,
  spacing,
}: AppVersion01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (!version) return null;
  const line = [styles.line, { color: getThemeValue(textColor, "#707070") }, text("body", { size: 10.5 }, textTypography)];
  return (
    <View style={[styles.block, spacingStyle(spacing, SPACING)]}>
      <Text allowFontScaling={fontScaling} style={line}>{`${versionLabel} ${version}`.trim()}</Text>
      {showRefNumber && refNumber ? <Text allowFontScaling={fontScaling} style={line}>{`${refNumberLabel} ${refNumber}`.trim()}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 2 },
  line: { textAlign: "center" },
});
