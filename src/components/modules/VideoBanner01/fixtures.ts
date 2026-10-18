import type { TSpacing } from "@tiledev/types";
import type { VideoBanner01Props } from "./index";

const videoUrl = "https://video.example.com/banners/workshop/playlist.m3u8";
const posterUrl = "https://cdn.example.com/banners/workshop-poster.jpg";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // The screen is on show: a muted loop over its poster, a caption and a button to the collection.
  banner: {
    videoUrl,
    posterUrl,
    caption: "MADE IN OUR WORKSHOP",
    buttonLabel: "SHOP NOW",
    collectionHandle: "workshop",
    playing: true,
  },
  // A designed look: a tall portrait with the phone's controls, letter-spaced words, more room below.
  designed: {
    videoUrl,
    aspectRatio: 0.6,
    loop: true,
    muted: true,
    autoplay: true,
    showControls: true,
    caption: "MADE IN OUR WORKSHOP",
    captionColor: "colors.text",
    captionTypography: { fontSize: 19, letterSpacing: 1.5 },
    captionGap: 16,
    buttonLabel: "SHOP NOW",
    buttonColor: "colors.primary",
    buttonTextColor: "colors.onPrimary",
    buttonBorderColor: "colors.primary",
    buttonCornerRadius: 0,
    buttonTypography: { fontSize: 16, fontWeight: "700", letterSpacing: 0.5 },
    collectionHandle: "workshop",
    spacing: { paddingTop: 16, paddingRight: 16, paddingBottom: 20, paddingLeft: 16 },
    playing: true,
  },
  // The screen is behind another one.
  screenAway: { videoUrl, posterUrl, caption: "MADE IN OUR WORKSHOP", playing: false },
  // It waits for the shopper's play, on the phone's controls.
  autoplayOff: { videoUrl, posterUrl, autoplay: false, showControls: true, caption: "MADE IN OUR WORKSHOP", playing: true },
  withSoundOnce: { videoUrl, muted: false, loop: false, playing: true },
  noPoster: { videoUrl, caption: "MADE IN OUR WORKSHOP", playing: true },
  videoOnly: { videoUrl, playing: true },
  // A button with nowhere to go, and a collection with no button: neither draws a button.
  noCollection: { videoUrl, buttonLabel: "SHOP NOW", collectionHandle: "   ", playing: true },
  noButtonLabel: { videoUrl, buttonLabel: "", collectionHandle: "workshop", playing: true },
  noLabel: { videoUrl, accessibilityLabel: "   ", caption: "MADE IN OUR WORKSHOP", playing: true },
  styled: {
    videoUrl,
    caption: "MADE IN OUR WORKSHOP",
    captionColor: "colors.accent",
    captionGap: 24,
    buttonLabel: "SHOP NOW",
    collectionHandle: "workshop",
    buttonColor: "colors.accent",
    buttonTextColor: "colors.text",
    buttonBorderColor: "colors.border",
    buttonCornerRadius: 8,
    spacing: { marginTop: 8 },
    playing: true,
  },
  hidden: { videoUrl, caption: "MADE IN OUR WORKSHOP", hide: true, playing: true },
  noVideo: { videoUrl: "", posterUrl, caption: "MADE IN OUR WORKSHOP", playing: true },

  // What a bad publish could send: a video that isn't https, or isn't an address; words in the number
  // and switch fields; numbers out of range; bad spacing; an empty colour; a poster that isn't https.
  insecureVideo: { videoUrl: "http://video.example.com/banners/workshop.mp4", playing: true },
  notAnAddress: { videoUrl: "workshop.mp4", playing: true },
  badLiveLayerValues: {
    videoUrl,
    posterUrl: "http://cdn.example.com/banners/workshop-poster.jpg",
    aspectRatio: "tall" as unknown as number,
    loop: "no" as unknown as boolean,
    muted: "no" as unknown as boolean,
    autoplay: "no" as unknown as boolean,
    showControls: "yes" as unknown as boolean,
    caption: 42 as unknown as string,
    captionGap: 99,
    buttonLabel: "SHOP NOW",
    collectionHandle: "workshop",
    buttonColor: "",
    buttonCornerRadius: -5,
    spacing: { paddingTop: "lots", paddingLeft: -4, paddingBottom: "30" } as unknown as TSpacing,
    playing: true,
  },
  shapeOutOfRange: { videoUrl, aspectRatio: 9, playing: true },
  shapeInWords: { videoUrl, aspectRatio: "0.6" as unknown as number, playing: true },
  // What a screen could send for its focus that isn't true: never plays.
  badPlaying: { videoUrl, playing: "yes" as unknown as boolean },
} satisfies Record<string, VideoBanner01Props>;
