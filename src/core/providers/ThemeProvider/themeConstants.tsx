export type Mode = "light" | "dark";

/** A colour slot, one value per mode. */
export interface Dual {
  light: string;
  dark: string;
}

/**
 * Amore Fashion's design tokens, from the UI Kit Amore app (amore-ui-kit, `themeConstants.tsx`). Amore
 * has six colours: primary, accent, background and the three "on" colours. Every other slot here takes
 * the colour Amore draws that role in, or is Amore's ink (`text`) set over the page at the strength
 * Amore uses for it, flattened to a solid colour. Amore's type is the system font; its 0.85 text scale
 * is app-wide there and is not a token, so the sizes are Amore's sizes before that scale.
 */
export const THEME = {
  colors: {
    primary: { light: "#6C5444", dark: "#A3866E" },
    // Amore folded `secondary` into `accent` (its brand mapping sends `secondary` there).
    secondary: { light: "#A94D62", dark: "#D98BA0" },
    accent: { light: "#A94D62", dark: "#D98BA0" },
    background: { light: "#FFFFFF", dark: "#141110" },
    // Ink at 6%: Amore's soft panels, placeholders and empty-state circles.
    surface: { light: "#F1F1F1", dark: "#221E1D" },
    // Amore draws cards, sheets and the header on the page colour.
    elevated: { light: "#FFFFFF", dark: "#141110" },
    // Ink at 12%: Amore's rules and outlines.
    border: { light: "#E4E3E3", dark: "#2F2C2A" },
    text: { light: "#1C1714", dark: "#F5F0EC" },
    // Ink at 60%: Amore's secondary text.
    muted: { light: "#777472", dark: "#9B9794" },
    onPrimary: { light: "#FFFFFF", dark: "#1C1714" },
    // Amore sets savings and free gifts in ink.
    success: { light: "#1C1714", dark: "#F5F0EC" },
    // Amore fills a product card's flag with ink.
    warning: { light: "#1C1714", dark: "#F5F0EC" },
    // Amore's one failure colour (its update screen).
    destructive: { light: "#B3261E", dark: "#E4736B" },
    // Amore has no info colour: its primary.
    info: { light: "#6C5444", dark: "#A3866E" },
    // Primary at 12%: the circle in Amore's confirm dialog.
    brandSoft: { light: "#EDEAE9", dark: "#251F1B" },
    // Amore draws header, row and control icons in ink.
    icon: { light: "#1C1714", dark: "#F5F0EC" },
    // Ink at 18%: Amore's control outlines and switch tracks.
    control: { light: "#D6D5D5", dark: "#3C3938" },
    // Ink at 8%: a lighter rule than `border`.
    hairline: { light: "#EDECEC", dark: "#262322" },
    // Amore's empty-state icon is ink, in a `surface` circle.
    emptyIcon: { light: "#1C1714", dark: "#F5F0EC" },
    // Ink at 30%: Amore's inactive slider dots.
    dotInactive: { light: "#BBB9B8", dark: "#585452" },
    // Ink at 70%: Amore's log-out row.
    logout: { light: "#605D5A", dark: "#B2ADAA" },
    // Ink at 45%: Amore's controls over video.
    scrim: { light: "rgba(28,23,20,0.45)", dark: "rgba(28,23,20,0.45)" },
    // Black at 20%: Amore's wash behind every modal and sheet.
    backdrop: { light: "rgba(0,0,0,0.2)", dark: "rgba(0,0,0,0.2)" },
    // Ink at 40%: Amore's heavier dialog wash.
    backdropStrong: { light: "rgba(28,23,20,0.4)", dark: "rgba(28,23,20,0.4)" },
    // Amore's video badge on a product card is solid ink.
    overlay: { light: "#1C1714", dark: "#F5F0EC" },
    // Amore draws the photo slider's control icons in ink.
    videoIcon: { light: "#1C1714", dark: "#F5F0EC" },
  },
  typography: {
    display: { fontFamily: "System", fontSize: 30, fontWeight: "600", lineHeight: 1.2 },
    heading: { fontFamily: "System", fontSize: 28, fontWeight: "600", lineHeight: 1.2 },
    subheading: { fontFamily: "System", fontSize: 20, fontWeight: "600", lineHeight: 1.3 },
    body: { fontFamily: "System", fontSize: 15, fontWeight: "400", lineHeight: 1.5 },
    caption: { fontFamily: "System", fontSize: 12, fontWeight: "400", lineHeight: 1.4 },
  },
} as const;

export type ThemeTokens = typeof THEME;

/** The token tree with every colour collapsed to one value for the active mode. */
export type ResolvedTheme = Omit<ThemeTokens, "colors"> & {
  colors: { [K in keyof ThemeTokens["colors"]]: string };
};
