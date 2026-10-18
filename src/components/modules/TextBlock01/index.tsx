import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TImage, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface TextBlock01Props {
  llPath?: string;
  /** The first line. Empty: none. */
  heading?: TText;
  /** The line under the heading. Empty: none. */
  subheading?: TText;
  /** The paragraph under them. Empty: none. */
  body?: TText;
  /** The brand logo just after the heading, on the same line. Default: off. */
  showLogo?: TBoolean;
  /**
   * The brand logo, passed in by the screen (the Theme panel's logo); never a per-tile field. An
   * https:// address or a picture inside the app's code (a `data:image/…` address); anything else draws no logo.
   */
  logo?: TImage;
  /** The logo's width over its height (¼ to 10), passed in with it. Measured from the picture when not. */
  logoAspectRatio?: TNumber;
  /** How wide the logo draws, 40–200 (default 100). Its height follows from its shape. */
  logoWidth?: TNumber;
  /** What screen readers say for the logo. Empty: the default. */
  logoLabel?: TText;
  /** `left` (default) or `center`, for every line. */
  textAlign?: TEnum<"left" | "center">;
  /** Every line's colour. Default: "colors.text". */
  textColor?: TColor;
  /** Default: the heading font, 18, bold. */
  headingTypography?: TTypography;
  /** Default: as the heading's default, so the two lines read as one heading. */
  subheadingTypography?: TTypography;
  /** Default: the body font, 14. */
  bodyTypography?: TTypography;
  /** Between the heading, the line and the paragraph, 0–24 (default 4). */
  gap?: TNumber;
  /** Padding and margin of the block. Default: 16 all round. */
  spacing?: TSpacing;
  /** Default: off. */
  hide?: TBoolean;
}

const DEFAULTS = { logoLabel: "Store logo" };

const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 };

/** The logo's width: the Theme panel's logo size range. */
const LOGO_WIDTH = { min: 40, max: 200, default: 100 };
/** From a logo four times taller than wide to one ten times wider than tall. */
const LOGO_SHAPE = { min: 0.25, max: 10 };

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

/** A number, or nothing when it isn't one (a publish may send "2" or words). */
function numberOrNothing(value: unknown): number | undefined {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? asNumber : undefined;
}

/** A number in range, or the fallback when it isn't a number. */
function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = numberOrNothing(value);
  return asNumber === undefined ? fallback : Math.min(max, Math.max(min, asNumber));
}

/** Only an https:// address or a picture in the code can be drawn; anything else is no logo. */
function drawableAddress(address: unknown): string | null {
  if (typeof address !== "string") return null;
  const trimmed = address.trim();
  return /^https:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed) ? trimmed : null;
}

/** Words the PM set, trimmed; anything else is none. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** A colour from the Live Layer, or the default when it isn't one (a bad publish still draws). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);

/**
 * The logo's width over its height: the one the screen passed, else measured from the picture. Nothing
 * until it is known, so the logo never draws at a wrong size and then jumps.
 */
function useLogoShape(address: string | null, givenShape: number | undefined): number | null {
  const [measuredShape, setMeasuredShape] = useState<{ address: string; shape: number } | null>(null);
  useEffect(() => {
    if (!address || givenShape !== undefined) return;
    let stillMounted = true;
    Image.getSize(
      address,
      (pictureWidth, pictureHeight) => {
        if (stillMounted && pictureWidth > 0 && pictureHeight > 0) setMeasuredShape({ address, shape: pictureWidth / pictureHeight });
      },
      () => undefined,
    );
    return () => {
      stillMounted = false;
    };
  }, [address, givenShape]);
  if (!address) return null;
  const shape = givenShape ?? (measuredShape?.address === address ? measuredShape.shape : undefined);
  return shape === undefined || shape <= 0 ? null : Math.min(LOGO_SHAPE.max, Math.max(LOGO_SHAPE.min, shape));
}

/**
 * A block of words: a heading, with the brand logo just after it on the same line if the PM wants it,
 * a line under it and a paragraph. Each is left out when empty; with none of them it draws nothing.
 * The logo comes from the screen, never from a field, and draws once its shape is known.
 */
export default function TextBlock01({
  heading,
  subheading,
  body,
  showLogo = false,
  logo,
  logoAspectRatio,
  logoWidth,
  logoLabel,
  textAlign = "left",
  textColor,
  headingTypography,
  subheadingTypography,
  bodyTypography,
  gap,
  spacing,
  hide = false,
}: TextBlock01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const logoAddress = showLogo === true && hide !== true ? drawableAddress(logo) : null;
  const logoShape = useLogoShape(logoAddress, numberOrNothing(logoAspectRatio));
  if (hide === true) return null;

  const headingWords = wordsOf(heading);
  const lineWords = wordsOf(subheading);
  const bodyWords = wordsOf(body);
  const logoShown = !!logoAddress && logoShape !== null;
  if (!headingWords && !lineWords && !bodyWords && !logoShown) return null;

  const centred = textAlign === "center";
  const alignment = { textAlign: centred ? ("center" as const) : ("left" as const) };
  const ink = { color: getThemeValue(colorOr(textColor, "colors.text")) };
  const width = numberInRange(logoWidth, LOGO_WIDTH.min, LOGO_WIDTH.max, LOGO_WIDTH.default);
  const headingStyle = text("heading", { size: 18, weight: "700", lineHeight: 27 }, headingTypography);

  return (
    <View style={[spacingStyle(spacing, SPACING), { gap: numberInRange(gap, 0, 24, 4) }]}>
      {headingWords || logoShown ? (
        <View style={[styles.headingRow, centred && styles.headingRowCentred]}>
          {headingWords ? (
            <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[styles.heading, alignment, ink, headingStyle]}>
              {headingWords}
            </Text>
          ) : null}
          {logoShown ? (
            <Image
              accessible
              accessibilityRole="image"
              accessibilityLabel={wordsOf(logoLabel) || DEFAULTS.logoLabel}
              source={{ uri: logoAddress }}
              resizeMode="contain"
              style={{ width, height: width / logoShape }}
            />
          ) : null}
        </View>
      ) : null}
      {lineWords ? (
        <Text
          allowFontScaling={fontScaling}
          style={[alignment, ink, text("heading", { size: 18, weight: "700", lineHeight: 27 }, subheadingTypography)]}
        >
          {lineWords}
        </Text>
      ) : null}
      {bodyWords ? (
        <Text allowFontScaling={fontScaling} style={[alignment, ink, text("body", { size: 14, lineHeight: 20 }, bodyTypography)]}>
          {bodyWords}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The heading takes its words' width and the logo sits right against it; a long heading wraps.
  headingRow: { flexDirection: "row", alignItems: "center" },
  headingRowCentred: { justifyContent: "center" },
  heading: { flexShrink: 1 },
});
