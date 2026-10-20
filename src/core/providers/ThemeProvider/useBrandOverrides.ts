import { useBrandFonts } from "@tiledev/tile-fonts";
import { useCallback, useMemo } from "react";
import { WORDMARK_ASPECT_RATIO, WORDMARK_URI } from "@/config/wordmark";
import { useLL } from "../LiveLayerProvider";
import type { Dual } from "./themeConstants";
import type { ThemeOverrides } from "./themeTokens";

/** What the dashboard's Brand panel publishes under `brand`. */
export interface BrandPayload {
  /** `size` is the logo WIDTH in px (the Theme panel's 40–200 slider). */
  logo?: { uri?: string; size?: number };
  /** family → weight → font-file URL. */
  fonts?: Record<string, Record<string, string> | undefined>;
  colors?: Record<string, string | Partial<Dual>>;
  typography?: Record<string, Record<string, string | number>>;
}

export type TypographySlot = "display" | "heading" | "subheading" | "body" | "caption";

const BRAND = ["brand"] as const;
const APP_THEME = ["app", "theme"] as const;

function numericWeight(weight?: string | number): number | null {
  if (weight === "bold") return 700;
  if (weight === "normal") return 400;
  const weightNumber = typeof weight === "number" ? weight : Number(weight);
  return Number.isFinite(weightNumber) && weightNumber > 0 ? weightNumber : null;
}

interface Brand {
  overrides: ThemeOverrides | undefined;
  /**
   * The loaded brand face for a text slot at the nearest published weight (e.g. `Poppins-600`),
   * or null while it loads or when the brand sets no family for the slot.
   */
  resolveFace: (slot: TypographySlot, weight?: string | number, family?: string) => string | null;
}

/**
 * The Live Layer brand theme: token overrides (`app.theme`, then `brand` on top) and a font-face
 * resolver. A bare hex becomes `{ light }` so the base dark value survives.
 */
export function useBrand(): Brand {
  const brand = useLL<BrandPayload>(BRAND);
  const appTheme = useLL<ThemeOverrides>(APP_THEME);
  const { resolve } = useBrandFonts(brand);

  const overrides = useMemo(() => {
    if (!brand && !appTheme) return undefined;
    const colors: Record<string, string | Partial<Dual>> = { ...appTheme?.colors };
    for (const [slot, value] of Object.entries(brand?.colors ?? {})) {
      colors[slot] = typeof value === "string" ? { light: value } : value;
    }
    // Typography families stay as published; `font()` turns them into loaded faces.
    const typography = { ...appTheme?.typography, ...brand?.typography };
    return { ...appTheme, colors, typography } as ThemeOverrides;
  }, [brand, appTheme]);

  const resolveFace = useCallback(
    (slot: TypographySlot, weight?: string | number, family?: string) => {
      const slots = brand?.typography;
      // A slot the brand doesn't style inherits the body family; an explicit family wins.
      const style = slots?.[slot] ?? slots?.body;
      const name = family ?? (typeof style?.fontFamily === "string" ? style.fontFamily : undefined);
      return resolve(name, numericWeight(weight ?? style?.fontWeight));
    },
    [brand, resolve],
  );

  return { overrides, resolveFace };
}

/** A logo to draw: its image, and either its width (the Theme panel's) or its shape (the wordmark's). */
export interface BrandLogo {
  uri: string;
  /** The Theme panel's width in px, for a logo published there. */
  size?: number;
  /** Width ÷ height, for the bundled wordmark, so it fits whatever height the tile draws it at. */
  aspectRatio?: number;
}

/**
 * The brand's logo: the one published in the Theme panel (`brand.logo`), else the app's own wordmark
 * bundled in the build (src/config/wordmark.ts). One brand, one logo, wherever a tile draws it. A tile's
 * wiring reads it here, never from an app file, so a tile dropped into another app shows that app's
 * (2026-10-21, the SDK-only wiring).
 */
export function useBrandLogo(): BrandLogo {
  const logo = useLL<BrandPayload["logo"]>(["brand", "logo"]);
  const uri = logo?.uri;
  const size = logo?.size;
  return useMemo(() => (uri ? { uri, size } : { uri: WORDMARK_URI, aspectRatio: WORDMARK_ASPECT_RATIO }), [uri, size]);
}
