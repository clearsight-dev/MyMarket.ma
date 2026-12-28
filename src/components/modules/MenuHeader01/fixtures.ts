import type { TSpacing } from "@tiledev/types";
import type { MenuHeader01Props } from "./index";

const LOGO = "https://cdn.example.com/logo.png";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  heading: { title: "Account" },
  centred: { title: "Settings", align: "center" },
  noTitle: { title: "" },
  // The PM's colours: one of the six theme colours, or a colour written out.
  themeColour: { title: "Account", textColor: "colors.primary" },
  ownColour: { title: "Settings", textColor: "#6C5444" },
  // What a bad publish could send to the colour: a hex cut short.
  badColours: { title: "Account", textColor: "#12" },
  // What a bad publish could send: an alignment that doesn't exist, and words and negatives in the spacing.
  badLiveLayerValues: {
    title: "Links",
    align: "middle" as "left",
    spacing: { paddingTop: "lots", paddingLeft: -2, marginTop: "12" } as unknown as TSpacing,
  },
  // A slide-out menu's top row (the screen adds onClose; the logo is the Theme panel's, passed in by the screen).
  closeRow: { closeLabel: "sentinel-close" },
  emptyCloseLabel: { closeLabel: "" },
  withLogo: { title: "Menu", logo: LOGO, logoWidth: 120 },
  logoHidden: { logo: LOGO, showLogo: false },
  // What a bad publish could send: words for numbers, a width out of bounds.
  badLogoValues: { logo: LOGO, logoHeight: "tall" as unknown as number, logoWidth: 999 },
} satisfies Record<string, MenuHeader01Props>;
