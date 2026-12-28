import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { TTypography } from "@tiledev/types";
import type { TextStyle } from "react-native";
import { readFontScaling, saveFontScaling } from "./fontScaling";
import { THEME, type Mode, type ResolvedTheme } from "./themeConstants";
import { applyThemeOverrides, resolveColour, resolveTokens, type ThemeOverrides } from "./themeTokens";
import { useBrand, type TypographySlot } from "./useBrandOverrides";

type FontWeight = NonNullable<TextStyle["fontWeight"]>;

/** A tile's designed text size and weight — what a PM override is measured against. */
export interface TextBase {
  size: number;
  weight?: FontWeight;
  /** Absolute line height at `size`; scales with the size. */
  lineHeight?: number;
}

/** A PM's font & size override: the Live Layer `typography` control (`TTypography`). */
export type TextOverride = TTypography;

const SLOTS = new Set<TypographySlot>(["display", "heading", "subheading", "body", "caption"]);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const TRANSFORMS = new Set(["none", "uppercase", "lowercase", "capitalize"]);

interface ThemeContextValue {
  mode: Mode;
  /**
   * The colour to draw for a colour value: one of the theme's six (`"colors.primary"`) or a colour written
   * out (`"#E2E2E2"`, `"rgba(0,0,0,0.2)"`). Anything else (unset, blank, words, an old name like
   * `"colors.muted"`) draws `fallback`, the tile's own default given the same way; with no fallback,
   * nothing (undefined). Wrap every colour before it reaches a style: `getThemeValue(dividerColor,
   * "#E2E2E2")` (docs/ARCHITECTURE.md §7.3.1).
   */
  getThemeValue: (value?: unknown, fallback?: string) => string;
  /** The token tree, colours collapsed to the active mode. */
  theme: ResolvedTheme;
  /**
   * The text style for a typography slot at a weight: the brand's loaded face when there is one
   * (weight baked into the face, so `fontWeight` resets), else the weight on the system font.
   * Put it LAST in a style array. Tiles keep their own sizes; only the face comes from here.
   */
  font: (slot?: TypographySlot, weight?: FontWeight) => TextStyle;
  /**
   * The full text style for a tile's text: its designed size and weight, the brand face, and a
   * PM override kept inside safe bounds (size 0.75–1.5× the design, letter spacing −1…3).
   * Put it LAST in a style array.
   */
  text: (slot: TypographySlot, base: TextBase, override?: TextOverride) => TextStyle;
  /**
   * Whether text follows the phone's text size: the Accessibility screen's "Dynamic Font Size", off by
   * default as in production. Every `Text` and `TextInput` in a tile passes it as `allowFontScaling`
   * (docs/ARCHITECTURE.md §6.2 rule 9; `check:tiles` refuses one that doesn't). Android's "Bold text"
   * is always ignored, for the same reason, by plugins/withBaseFontWeight.js (native, not here).
   */
  fontScaling: boolean;
  /** Turns it on or off and saves it on the phone. Every text follows at once; no restart. */
  setFontScaling: (next: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  children: ReactNode;
  /** Light only for v1, matching production (`userInterfaceStyle: "light"`). */
  mode?: Mode;
  /** Extra overrides applied after the Live Layer brand theme (tests, previews). */
  overrides?: ThemeOverrides;
}

/** Code tokens ⊕ the Live Layer brand theme. Must sit inside `LiveLayerProvider`. */
export function ThemeProvider({ children, mode = "light", overrides }: ThemeProviderProps) {
  const { overrides: brand, resolveFace } = useBrand();

  const tokens = useMemo(
    () => applyThemeOverrides(applyThemeOverrides(THEME, brand), overrides),
    [brand, overrides],
  );

  // The six colours for the mode.
  const colors = useMemo(() => (resolveTokens(tokens, mode) as unknown as ResolvedTheme).colors, [tokens, mode]);
  // Typed a string for the styles it goes into; it is undefined when neither value is a colour, which a
  // style draws as nothing.
  const getThemeValue = useCallback(
    (value?: unknown, fallback?: string): string => resolveColour(colors, value, fallback) as string,
    [colors],
  );

  const font = useCallback(
    (slot: TypographySlot = "body", weight?: FontWeight): TextStyle => {
      const face = resolveFace(slot, weight);
      if (face) return { fontFamily: face, fontWeight: "normal" };
      return weight ? { fontWeight: weight } : {};
    },
    [resolveFace],
  );

  const text = useCallback(
    (slot: TypographySlot, base: TextBase, override?: TextOverride): TextStyle => {
      // `$ref: "typography.heading"` picks the slot; `overrides` layer on top of the override.
      const requestedOverride = override && typeof override === "object" ? override : undefined;
      const mergedOverride = requestedOverride ? { ...requestedOverride, ...(requestedOverride.overrides ?? {}) } : undefined;
      const ref = typeof requestedOverride?.$ref === "string" ? requestedOverride.$ref.replace(/^typography\./, "") : "";
      if (SLOTS.has(ref as TypographySlot)) slot = ref as TypographySlot;
      const requested = Number(mergedOverride?.fontSize);
      const size = Number.isFinite(requested) && requested > 0
        ? clamp(requested, base.size * 0.75, base.size * 1.5)
        : base.size;
      const weight = (mergedOverride?.fontWeight != null ? String(mergedOverride.fontWeight) : base.weight) as FontWeight | undefined;
      const family = typeof mergedOverride?.fontFamily === "string" && mergedOverride.fontFamily ? mergedOverride.fontFamily : undefined;
      const face = resolveFace(slot, weight, family);
      // The brand's own spacing for the slot (`brand.typography.<slot>.letterSpacing`), unless the tile sets one.
      const brandSpacing = (tokens.typography?.[slot] as { letterSpacing?: number } | undefined)?.letterSpacing;
      const spacing = Number(mergedOverride?.letterSpacing ?? brandSpacing);
      const transform =
        typeof mergedOverride?.textTransform === "string" && TRANSFORMS.has(mergedOverride.textTransform)
          ? (mergedOverride.textTransform as TextStyle["textTransform"])
          : undefined;
      const style: TextStyle = {
        fontSize: size,
        ...(base.lineHeight ? { lineHeight: (base.lineHeight * size) / base.size } : {}),
        ...(face ? { fontFamily: face, fontWeight: "normal" } : weight ? { fontWeight: weight } : {}),
        ...(Number.isFinite(spacing) ? { letterSpacing: clamp(spacing, -1, 3) } : {}),
        ...(transform ? { textTransform: transform } : {}),
      };
      return style;
    },
    [resolveFace, tokens],
  );

  const [fontScaling, setFontScalingState] = useState(false);
  useEffect(() => {
    let mounted = true;
    void readFontScaling().then((stored) => {
      if (mounted) setFontScalingState(stored);
    });
    return () => {
      mounted = false;
    };
  }, []);
  const setFontScaling = useCallback((next: boolean) => {
    setFontScalingState(next);
    saveFontScaling(next);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      getThemeValue,
      font,
      text,
      fontScaling,
      setFontScaling,
      theme: { ...tokens, colors } as unknown as ResolvedTheme,
    }),
    [mode, getThemeValue, font, text, fontScaling, setFontScaling, tokens, colors],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const themeContext = useContext(ThemeContext);
  if (!themeContext) throw new Error("useTheme must be used inside ThemeProvider");
  return themeContext;
}

export { useBrandLogo, type BrandPayload, type TypographySlot } from "./useBrandOverrides";
export type { TextBase as ThemeTextBase, TextOverride as ThemeTextOverride };
export { COLOUR_NAMES, THEME, type ColourName, type Dual, type Mode, type ResolvedTheme, type ThemeTokens } from "./themeConstants";
export { withAlpha, type ThemeOverrides } from "./themeTokens";
