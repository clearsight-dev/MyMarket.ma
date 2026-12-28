import type { RewardsBubble01Props } from "./index";

const url = "https://example-store.myshopify.com/#smile-home";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  bubble: { url },
  noLink: { url: "" },
  // A published link that isn't https: never opened.
  plainHttpLink: { url: "http://example-store.myshopify.com/#smile-home" },
  scriptLink: { url: "javascript:alert('rewards')" },
  hidden: { url, hide: true },
  storeWording: {
    url,
    title: "Example Store Rewards",
    icon: "star",
    closeLabel: "Close Example Store Rewards",
    loadingLabel: "Opening Example Store Rewards",
  },
  loadingLabelCleared: { url, loadingLabel: "" },
  unknownIcon: { url, icon: "not-an-icon" },
  biggerBubble: { url, size: 60 },

  // The PM's colours: one of the six theme colours, or a colour written out.
  ownColours: { url, backgroundColor: "colors.accent", iconColor: "#FFF8E1" },
  // What a bad publish could send to the colours: a hex cut short, words.
  badColours: { url, backgroundColor: "#12", iconColor: "gold-ish" },

  // What a bad publish could send: words and out-of-range numbers for the size, a number for the icon.
  badLiveLayerValues: { url, size: "big" as unknown as number, icon: 42 as unknown as string },
  badSizeTooBig: { url, size: 200 },
  badSizeTooSmall: { url, size: 10 },
} satisfies Record<string, RewardsBubble01Props>;
