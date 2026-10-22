export type Mode = "light" | "dark";

/** A colour slot, one value per mode. */
export interface Dual {
  light: string;
  dark: string;
}

/**
 * The theme's six colours, and the only names a colour value may give (`"colors.primary"`): three
 * colours, and the colour drawn on each (decided 2026-10-22, Head of Engineering: "It should always have
 * 6 colors"). Any other colour is written out as a hex (docs/ARCHITECTURE.md §7.3.1).
 */
export const COLOUR_NAMES = ["primary", "accent", "background", "onPrimary", "onAccent", "onBackground"] as const;
export type ColourName = (typeof COLOUR_NAMES)[number];

/**
 * The base's neutral look: monochrome ink (decided 2026-10-19, ENG-928, Head of Engineering). Every store's
 * own colours are its Live Layer's, laid over these: primary and accent from the Theme panel
 * (`brand.colors`), the other four from `app.theme.colors`, which the dashboard's own Theme UI writes
 * (not a group of the Live Layer schema since 2026-10-22; docs/ARCHITECTURE.md §7.3). So a store with nothing published looks finished but unbranded, and no
 * store's colours live in the code. The type is the system font.
 *
 * Each colour stays a `{ light, dark }` pair: the dashboard reads this file and skips a colour written any
 * other way. Only `light` is drawn (app.json's `userInterfaceStyle` is "light").
 */
export const THEME = {
  colors: {
    primary: { light: "#111111", dark: "#F5F5F5" },
    // The same as primary until a store sets its own.
    accent: { light: "#111111", dark: "#F5F5F5" },
    background: { light: "#FFFFFF", dark: "#121212" },
    onPrimary: { light: "#FFFFFF", dark: "#111111" },
    onAccent: { light: "#FFFFFF", dark: "#111111" },
    // Words and icons on the page: what `text` was until 2026-10-22.
    onBackground: { light: "#111111", dark: "#F5F5F5" },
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
  colors: Record<ColourName, string>;
};
