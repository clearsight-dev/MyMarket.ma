import type { LiveBanner01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  onAir: { visible: true },
  offAir: { visible: false },
  hiddenByPM: { visible: true, hide: true },
  notDismissible: { visible: true, dismissible: false },
  storeWording: {
    visible: true,
    title: "Jamie is live!",
    message: "Shop the holiday ornaments drop with Sam.",
    dismissLabel: "Close the live banner",
  },
  squareCorners: { visible: true, radius: 0 },
  dismissButtonInStoreColors: { visible: true, dismissIconColor: "#1a1a1a", dismissButtonColor: "#ffffffcc" },
  // A full-width bar in one colour with the title only, as a store pins over its tab bar.
  strip: {
    visible: true,
    layout: "strip",
    title: "We are LIVE NOW! Tap to watch",
    fromColor: "colors.primary",
    textColor: "colors.onPrimary",
    titleTypography: { fontSize: 15, fontWeight: "400" },
  },
  centredCard: { visible: true, textAlign: "center", spacing: { marginLeft: 0, marginRight: 0, paddingTop: 16, paddingBottom: 16 } },

  // What a bad publish could send: words and out-of-range numbers in the corner radius.
  badRadiusInWords: { visible: true, radius: "round" as unknown as number },
  badRadiusTooBig: { visible: true, radius: 99 },
  badRadiusNegative: { visible: true, radius: -5 },
} satisfies Record<string, LiveBanner01Props>;
