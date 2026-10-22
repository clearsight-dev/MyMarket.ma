import { useBrandFonts } from "@tiledev/tile-fonts";
import { useCallback, useMemo } from "react";
import { useLL } from "../LiveLayerProvider";
import { COLOUR_NAMES, type ColourName, type Dual } from "./themeConstants";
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

/** A colour written out (`#111`, `#111111`, `#11111180`, `rgb(…)`, `rgba(…)`): what a theme slot may hold. */
const COLOUR = /^(#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\([\d\s.,%]+\))$/i;

/**
 * A published theme colour, or undefined when it isn't one. A slot holds a colour, never a token
 * (`"colors.primary"` in a slot would be read as the colour itself) nor anything else a hand-edited
 * publish might send; a `{ light, dark }` pair keeps the sides that are colours.
 */
function themeColour(value: unknown): string | Partial<Dual> | undefined {
  if (typeof value === "string") return COLOUR.test(value.trim()) ? value.trim() : undefined;
  if (!value || typeof value !== "object") return undefined;
  const pair: Partial<Dual> = {};
  for (const mode of ["light", "dark"] as const) {
    const side = (value as Partial<Record<string, unknown>>)[mode];
    if (typeof side === "string" && COLOUR.test(side.trim())) pair[mode] = side.trim();
  }
  return pair.light || pair.dark ? pair : undefined;
}

const isColourName = (name: string): name is ColourName => (COLOUR_NAMES as readonly string[]).includes(name);

/**
 * The Live Layer brand theme: token overrides (`app.theme`, then `brand` on top) and a font-face
 * resolver. The base's `THEME` is neutral (monochrome ink), so a store's colours are all here: the Theme
 * panel's primary and accent (`brand.colors`) and the other four (`app.theme.colors`), which the dashboard's
 * own Theme UI writes (not a group of the Live Layer schema since 2026-10-22).
 * Only the six colours are read (2026-10-22): a published colour of any other name (`muted`, `border`, …,
 * from before) is left out. A brand bare hex becomes `{ light }` so the base dark value survives; anything
 * that isn't a colour is left out, so the slot keeps the base's.
 */
export function useBrand(): Brand {
  const brand = useLL<BrandPayload>(BRAND);
  const appTheme = useLL<ThemeOverrides>(APP_THEME);
  const { resolve } = useBrandFonts(brand);

  const overrides = useMemo(() => {
    if (!brand && !appTheme) return undefined;
    const colors: Record<string, string | Partial<Dual>> = {};
    for (const [slot, value] of Object.entries(appTheme?.colors ?? {})) {
      const colour = isColourName(slot) ? themeColour(value) : undefined;
      if (colour) colors[slot] = colour;
    }
    for (const [slot, value] of Object.entries(brand?.colors ?? {})) {
      const colour = isColourName(slot) ? themeColour(value) : undefined;
      if (colour) colors[slot] = typeof colour === "string" ? { light: colour } : colour;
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

/** The brand logo published in the Theme panel, if any. */
export function useBrandLogo(): BrandPayload["logo"] | undefined {
  return useLL<BrandPayload["logo"]>(["brand", "logo"]);
}
