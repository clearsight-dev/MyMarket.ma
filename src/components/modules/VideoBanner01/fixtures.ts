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

  // A heading above a tall video that waits for a tap, a caption and an outlined button under it (the
  // Heading Above layout; the old Video Banner 02).
  headingAbove: {
    layout: "headingAbove",
    videoUrl,
    posterUrl,
    aspectRatio: 0.7,
    autoplay: false,
    showPlayButton: true,
    title: "Dress To Impress",
    titleTypography: { fontSize: 20, letterSpacing: 1 },
    caption: "Check out our collab with your favourite stars",
    captionTypography: { fontSize: 14, letterSpacing: 0.5 },
    buttonLabel: "Have a look",
    buttonColor: "colors.background",
    buttonTextColor: "colors.text",
    buttonBorderColor: "colors.text",
    buttonTypography: { fontSize: 15, fontWeight: "400" },
    collectionHandle: "collab",
    playing: true,
  },
  // A tap-to-play video with its caption and a line in a box joined to its foot (the Caption Box layout;
  // the old Video Banner With Caption).
  captionBox: {
    layout: "captionBox",
    videoUrl,
    posterUrl,
    aspectRatio: 1.5,
    autoplay: false,
    showPlayButton: true,
    caption: "EXPERT TIPS & MUST-HAVES",
    captionTypography: { fontSize: 14 },
    subheading: "Expert beauty tips, trends, and essentials to elevate your routine",
    subheadingColor: "colors.muted",
    subheadingTypography: { fontSize: 13 },
    captionBox: true,
    playing: true,
  },
  // A video player: the poster with a play button until a tap.
  tapToPlay: { videoUrl, posterUrl, aspectRatio: 1.45, autoplay: false, showPlayButton: true, playing: true },
  // A dark section: its heading at the left, the video's corners rounded, a play button.
  darkGallery: {
    videoUrl,
    posterUrl,
    aspectRatio: 1.55,
    autoplay: false,
    showPlayButton: true,
    title: "Gallery",
    titleColor: "colors.background",
    titleTypography: { fontSize: 22, fontWeight: "400" },
    backgroundColor: "colors.text",
    cornerRadius: 16,
    spacing: { paddingTop: 20, paddingRight: 20, paddingBottom: 24, paddingLeft: 20 },
    playing: true,
  },
  // A picture at the left, the video at the right, half and half, edge to edge.
  pictureBeside: {
    videoUrl,
    posterUrl,
    layout: "pictureBeside",
    imageUrl: "https://cdn.example.com/banners/workshop-still.jpg",
    aspectRatio: 0.57,
    autoplay: false,
    showPlayButton: true,
    spacing: { paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 },
    playing: true,
  },
  // The picture on the right, rounded with the caption box under both.
  pictureBesideRightBoxed: {
    videoUrl,
    layout: "pictureBeside",
    imageUrl: "https://cdn.example.com/banners/workshop-still.jpg",
    picturePosition: "right",
    aspectRatio: 0.6,
    cornerRadius: 12,
    caption: "MADE IN OUR WORKSHOP",
    captionBox: true,
    captionBoxColor: "colors.brandSoft",
    wordsAlign: "center",
    playing: true,
  },
  // Plays by itself; the play button is there for a phone that asks for less motion.
  playButtonWithAutoplay: { videoUrl, posterUrl, showPlayButton: true, playing: true },
  // Played once through from a tap: the play button comes back at its end.
  tapToPlayOnce: { videoUrl, posterUrl, autoplay: false, showPlayButton: true, loop: false, playing: true },
  // A play button and the phone's controls: the button first, the controls once it has started.
  playButtonAndControls: { videoUrl, posterUrl, autoplay: false, showPlayButton: true, showControls: true, caption: "MADE IN OUR WORKSHOP", playing: true },
  // A caption box asked for with no words to put in it: no box. Words left, the button too.
  boxWithoutWords: { videoUrl, captionBox: true, buttonLabel: "SHOP NOW", collectionHandle: "workshop", wordsAlign: "left", playing: true },
  // The line alone, with no caption.
  lineOnly: { videoUrl, subheading: "Every piece made by hand", playing: true },
  // What a bad publish could send to the new options: an unknown layout, a picture that isn't https,
  // words for the corners, a cleared colour, an empty play label.
  badOptions: {
    videoUrl,
    layout: "collage" as unknown as "video",
    imageUrl: "https://cdn.example.com/banners/workshop-still.jpg",
    cornerRadius: "round" as unknown as number,
    title: "   ",
    captionBox: "yes" as unknown as boolean,
    caption: "MADE IN OUR WORKSHOP",
    backgroundColor: "",
    showPlayButton: true,
    autoplay: false,
    playButtonColor: "",
    playAccessibilityLabel: "  ",
    playing: true,
  },
  insecureSidePicture: { videoUrl, layout: "pictureBeside", imageUrl: "http://cdn.example.com/banners/still.jpg", playing: true },
  cornersOutOfRange: { videoUrl, cornerRadius: 90, playing: true },
} satisfies Record<string, VideoBanner01Props>;
