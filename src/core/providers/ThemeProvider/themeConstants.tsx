export type Mode = "light" | "dark";

/** A colour slot, one value per mode. */
export interface Dual {
  light: string;
  dark: string;
}

/**
 * The base's neutral look: monochrome ink (decided 2026-10-19, ENG-928, Head of Engineering). Every store's
 * own colours are its Live Layer's, laid over these: primary and accent from the Theme panel
 * (`brand.colors`), every other slot from the Settings panel's Theme Colours (`app.theme.colors`,
 * docs/ARCHITECTURE.md §7.3). So a store with nothing published looks finished but unbranded, and no
 * store's colours live in the code. Ink is #111111; the greys are ink over the page at the strength each
 * role needs, flattened to a solid colour. The type is the system font.
 */
export const THEME = {
  colors: {
    primary: { light: "#111111", dark: "#F5F5F5" },
    secondary: { light: "#111111", dark: "#F5F5F5" },
    accent: { light: "#111111", dark: "#F5F5F5" },
    background: { light: "#FFFFFF", dark: "#121212" },
    // Ink at 6%: soft panels, placeholders and empty-state circles.
    surface: { light: "#F1F1F1", dark: "#1F1F1F" },
    // Cards, sheets and the header on the page colour.
    elevated: { light: "#FFFFFF", dark: "#121212" },
    // Ink at 12%: rules and outlines.
    border: { light: "#E2E2E2", dark: "#2E2E2E" },
    text: { light: "#111111", dark: "#F5F5F5" },
    // Ink at 60%: secondary text.
    muted: { light: "#707070", dark: "#A3A3A3" },
    onPrimary: { light: "#FFFFFF", dark: "#111111" },
    // Savings and free gifts in ink.
    success: { light: "#111111", dark: "#F5F5F5" },
    // A product card's flag in ink.
    warning: { light: "#111111", dark: "#F5F5F5" },
    // The one colour that isn't ink: a failure must read as one.
    destructive: { light: "#B3261E", dark: "#E4736B" },
    info: { light: "#111111", dark: "#F5F5F5" },
    // Primary at 12%: the circle in the confirm dialog.
    brandSoft: { light: "#E2E2E2", dark: "#2A2A2A" },
    // Header, row and control icons in ink.
    icon: { light: "#111111", dark: "#F5F5F5" },
    // Ink at 18%: control outlines and switch tracks.
    control: { light: "#D4D4D4", dark: "#3A3A3A" },
    // Ink at 8%: a lighter rule than `border`.
    hairline: { light: "#ECECEC", dark: "#262626" },
    // The empty-state icon, in a `surface` circle.
    emptyIcon: { light: "#111111", dark: "#F5F5F5" },
    // Ink at 30%: inactive slider dots.
    dotInactive: { light: "#B8B8B8", dark: "#5C5C5C" },
    // Ink at 70%: the log-out row.
    logout: { light: "#585858", dark: "#B3B3B3" },
    // Ink at 45%: controls over video.
    scrim: { light: "rgba(17,17,17,0.45)", dark: "rgba(17,17,17,0.45)" },
    // Black at 20%: the wash behind every modal and sheet.
    backdrop: { light: "rgba(0,0,0,0.2)", dark: "rgba(0,0,0,0.2)" },
    // Ink at 40%: the heavier dialog wash.
    backdropStrong: { light: "rgba(17,17,17,0.4)", dark: "rgba(17,17,17,0.4)" },
    // A product card's video badge, solid ink.
    overlay: { light: "#111111", dark: "#F5F5F5" },
    // The photo slider's control icons in ink.
    videoIcon: { light: "#111111", dark: "#F5F5F5" },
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
