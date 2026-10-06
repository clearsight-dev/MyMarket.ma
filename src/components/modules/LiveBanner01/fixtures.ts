import type { LiveBanner01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  onAir: { visible: true },
  offAir: { visible: false },
  hiddenByPM: { visible: true, hide: true },
  notDismissible: { visible: true, dismissible: false },
  storeWording: {
    visible: true,
    title: "Amber is live!",
    message: "Shop the holiday ornaments drop with Marie.",
    dismissLabel: "Close the live banner",
  },
  squareCorners: { visible: true, radius: 0 },
  dismissButtonInStoreColors: { visible: true, dismissIconColor: "#1a1a1a", dismissButtonColor: "#ffffffcc" },

  // What a bad publish could send: words and out-of-range numbers in the corner radius.
  badRadiusInWords: { visible: true, radius: "round" as unknown as number },
  badRadiusTooBig: { visible: true, radius: 99 },
  badRadiusNegative: { visible: true, radius: -5 },
} satisfies Record<string, LiveBanner01Props>;
