import type { TSpacing } from "@tiledev/types";
import type { TextBlock01Props } from "./index";

const logo = "https://cdn.example.com/brand/logo.png";
// A 1×1 picture inside the code, as an app may bundle a picture so it shows with no network.
const logoInCode =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const paragraph =
  "Every piece is made by hand in our own workshop, from materials chosen to last. Thank you for being part of it.";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // The three parts, left, with nothing else set.
  words: { heading: "Made with care", subheading: "for every day", body: paragraph },
  // The logo the screen passes (the Theme panel's), just after the heading, at the shape measured from it.
  withLogo: { heading: "Made with care", subheading: "for every day", body: paragraph, showLogo: true, logo },
  // A picture inside the app's code.
  logoInCode: { heading: "Made with care", showLogo: true, logo: logoInCode },
  // The screen passes the logo, but the PM leaves it off.
  logoOff: { heading: "Made with care", logo },
  // A logo and nothing else.
  logoOnly: { showLogo: true, logo },
  // A designed look: the line in the heading's style, letter-spaced, more room below for a tab bar.
  designed: {
    heading: "Made with care",
    subheading: "for every day",
    body: paragraph,
    showLogo: true,
    logo,
    logoWidth: 100,
    logoLabel: "Our shop",
    textColor: "colors.onBackground",
    headingTypography: { fontSize: 18, fontWeight: "700", letterSpacing: 1 },
    subheadingTypography: { fontSize: 18, fontWeight: "700", letterSpacing: 1 },
    bodyTypography: { fontSize: 14 },
    gap: 4,
    spacing: { paddingTop: 16, paddingRight: 16, paddingBottom: 50, paddingLeft: 16 },
  },
  centred: { heading: "Made with care", body: paragraph, textAlign: "center", showLogo: true, logo },
  colouredAndSpaced: { heading: "Made with care", body: paragraph, textColor: "colors.accent", gap: 12, logoWidth: 160, spacing: { marginTop: 8 } },
  // A colour written out.
  ownColour: { heading: "Made with care", body: paragraph, textColor: "#6C5444" },
  // What a bad publish could send to the colour: a hex cut short, words, a name cut short.
  badColours: { heading: "Made with care", subheading: "for every day", body: paragraph, textColor: "#12" },
  badColourWords: { heading: "Made with care", body: paragraph, textColor: "grey-ish" },
  badColourName: { heading: "Made with care", body: paragraph, textColor: "colors." },
  headingOnly: { heading: "Made with care" },
  bodyOnly: { body: paragraph },
  noLogoLabel: { heading: "Made with care", showLogo: true, logo, logoLabel: "   " },
  hidden: { heading: "Made with care", body: paragraph, hide: true },
  // No words and no logo: nothing to draw.
  empty: { heading: "", subheading: "   ", body: "" },

  // What a bad publish could send: words in the number fields, an unknown alignment, bad spacing,
  // numbers out of range, a number for words, an empty colour, and a logo that isn't an address.
  badLiveLayerValues: {
    heading: "Made with care",
    body: 42 as unknown as string,
    textAlign: "justify" as unknown as "left",
    textColor: "",
    gap: "lots" as unknown as number,
    logoWidth: 900,
    showLogo: true,
    logo,
    spacing: { paddingTop: "lots", paddingLeft: -4, paddingBottom: "30" } as unknown as TSpacing,
  },
  gapOutOfRange: { heading: "Made with care", body: paragraph, gap: 90, logoWidth: 10, showLogo: true, logo },
  logoNotAnAddress: { heading: "Made with care", showLogo: true, logo: "logo.png" },
  insecureLogo: { heading: "Made with care", showLogo: true, logo: "http://cdn.example.com/brand/logo.png" },
  showLogoInWords: { heading: "Made with care", showLogo: "yes" as unknown as boolean, logo },
} satisfies Record<string, TextBlock01Props>;
