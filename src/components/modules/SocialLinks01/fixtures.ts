import type { TSpacing } from "@tiledev/types";
import type { SocialLinks01Props } from "./index";

const PAGES = {
  facebookUrl: "https://www.facebook.com/examplestore",
  xUrl: "https://x.com/examplestore",
  instagramUrl: "https://www.instagram.com/examplestore",
  youtubeUrl: "https://www.youtube.com/@examplestore",
  tiktokUrl: "https://www.tiktok.com/@examplestore",
  discordUrl: "https://discord.gg/examplestore",
};

/** Props for each state the tile can be in: what its tests render, and the Store's preview pictures. */
export const fixtures = {
  // Six networks spread evenly across a grey band under a heading at the left (the old Social Media Link).
  spreadOnBand: { title: "Follow Us", ...PAGES },
  // Four networks together in the middle, in the brand colour, with no band, under a centred heading.
  centredNoBand: {
    title: "Join the Community",
    titleAlign: "center",
    instagramUrl: PAGES.instagramUrl,
    tiktokUrl: PAGES.tiktokUrl,
    pinterestUrl: "https://www.pinterest.com/examplestore",
    threadsUrl: "https://www.threads.net/@examplestore",
    align: "center",
    gap: 20,
    iconSize: 24,
    iconColor: "colors.primary",
    bandColor: "colors.background",
  },
  // Icons together at the left, no heading.
  leftNoHeading: { ...PAGES, showTitle: false, align: "left", iconSize: 22, gap: 16 },
  // The first ten networks, large: the icons wrap onto a second line.
  everyNetwork: {
    title: "Find Us Everywhere",
    ...PAGES,
    pinterestUrl: "https://www.pinterest.com/examplestore",
    threadsUrl: "https://www.threads.net/@examplestore",
    snapchatUrl: "https://www.snapchat.com/add/examplestore",
    whatsappUrl: "https://wa.me/15550100199",
    iconSize: 40,
  },
  // All fifteen networks, smaller and together in the middle: LinkedIn, Reddit, Twitch, Vimeo and
  // Tumblr after the first ten, in the tile's order.
  allNetworks: {
    title: "Find Us Everywhere",
    titleAlign: "center",
    ...PAGES,
    pinterestUrl: "https://www.pinterest.com/examplestore",
    threadsUrl: "https://www.threads.net/@examplestore",
    snapchatUrl: "https://www.snapchat.com/add/examplestore",
    whatsappUrl: "https://wa.me/15550100199",
    linkedinUrl: "https://www.linkedin.com/company/examplestore",
    redditUrl: "https://www.reddit.com/r/examplestore",
    twitchUrl: "https://www.twitch.tv/examplestore",
    vimeoUrl: "https://vimeo.com/examplestore",
    tumblrUrl: "https://examplestore.tumblr.com",
    align: "center",
    gap: 20,
    iconSize: 24,
  },
  // Screen readers say "Follow us on Instagram".
  spokenNames: { instagramUrl: PAGES.instagramUrl, youtubeUrl: PAGES.youtubeUrl, linkAccessibilityLabel: "Follow us on {network}" },

  // Nothing to show: no network with a link.
  noLinks: { title: "Follow Us" },

  // The PM's colours written out.
  ownColours: { title: "Follow Us", ...PAGES, titleColor: "#6C5444", iconColor: "rgba(0,0,0,0.7)", bandColor: "#FFF8E1" },
  // What a bad publish could send to the colours: a hex cut short, words, a blank.
  badColours: { title: "Follow Us", ...PAGES, titleColor: "#12", iconColor: "grey-ish", bandColor: "  " },

  // What a bad publish could send: links that aren't https or aren't words, spaces round a good one,
  // an empty screen-reader label, words where numbers go, an alignment it doesn't have, bad spacing.
  badLinks: {
    facebookUrl: "http://www.facebook.com/examplestore",
    xUrl: "javascript:alert('hi')",
    instagramUrl: "  https://www.instagram.com/examplestore  ",
    youtubeUrl: 42 as unknown as string,
    tiktokUrl: "www.tiktok.com/@examplestore",
    linkAccessibilityLabel: "  ",
  },
  badLiveLayerValues: {
    title: "Follow Us",
    ...PAGES,
    align: "justify" as unknown as "spread",
    iconSize: "huge" as unknown as number,
    gap: "wide" as unknown as number,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, SocialLinks01Props>;
