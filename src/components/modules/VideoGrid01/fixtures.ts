import type { TSpacing } from "@tiledev/types";
import type { VideoGrid01Props, VideoGridItem } from "./index";

const video = (name: string) => `https://video.example.com/showcase/${name}/playlist.m3u8`;
const poster = (name: string) => `https://cdn.example.com/showcase/${name}.jpg`;

const VIDEOS: VideoGridItem[] = [
  { videoUrl: video("blossom"), posterUrl: poster("blossom"), caption: "A day in my life, shooting, BTS and more" },
  { videoUrl: video("leather"), posterUrl: poster("leather"), caption: "The leather edit, on set" },
  { videoUrl: video("studio"), posterUrl: poster("studio"), caption: "Inside the studio" },
];

/** Props for each state the tile can be in: what its tests render, and the Store's preview pictures. */
export const fixtures = {
  // A dark showcase: the heading centred, portrait cards in a sideways row, each with its caption.
  row: {
    videos: VIDEOS,
    title: "Showcase",
    titleAlign: "center",
    titleColor: "colors.background",
    titleTypography: { fontSize: 22, fontWeight: "400" },
    backgroundColor: "colors.onBackground",
    captionColor: "#707070",
    playing: true,
  },
  // Two a line under a heading at the left: four short films.
  grid: {
    videos: [
      ...VIDEOS,
      { videoUrl: video("atelier"), posterUrl: poster("atelier"), caption: "Our atelier, start to finish" },
    ],
    layout: "grid",
    title: "Watch the Collection",
    aspectRatio: 0.8,
    cornerRadius: 8,
    captionLines: "1",
    playing: true,
  },
  // The screen is behind another one.
  screenAway: { videos: VIDEOS, playing: false },
  // With sound, once through: back to its card at its end.
  withSoundOnce: { videos: VIDEOS, muted: false, loop: false, playing: true },
  // No posters and no captions: plain cards with their play buttons, named by their place.
  noPostersNoCaptions: { videos: [{ videoUrl: video("one") }, { videoUrl: video("two") }], playing: true },
  oneVideo: { videos: [VIDEOS[0]], playing: true },
  styled: {
    videos: VIDEOS,
    cardWidthFraction: 0.6,
    gap: 20,
    cornerRadius: 0,
    playButtonColor: "colors.background",
    playIconColor: "colors.onBackground",
    captionTypography: { fontSize: 16 },
    spacing: { marginTop: 24, paddingTop: 0 },
    playAccessibilityLabel: "Watch {title}",
    stopAccessibilityLabel: "Stop watching {title}",
    untitledVideoLabel: "Film {number}",
    playing: true,
  },
  hidden: { videos: VIDEOS, hide: true, playing: true },
  noVideos: { videos: [], playing: true },

  // What a bad publish could send: entries without an https video or not entries at all, a poster that
  // isn't https, more videos than the tile draws, words in the number fields, an unknown layout, bad spacing.
  videosWithoutVideo: {
    videos: [
      { posterUrl: poster("no-video"), caption: "No video" },
      { videoUrl: "http://video.example.com/insecure.mp4", caption: "Insecure" },
      "not a video" as unknown as VideoGridItem,
      { videoUrl: video("kept"), posterUrl: "http://cdn.example.com/insecure.jpg", caption: "Kept" },
    ],
    playing: true,
  },
  tooManyVideos: { videos: Array.from({ length: 14 }, (_, n) => ({ videoUrl: video(`clip-${n + 1}`) })), playing: true },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    videos: VIDEOS,
    title: "Showcase",
    titleColor: "#12",
    captionColor: "grey-ish",
    playButtonColor: "  ",
    playIconColor: 7 as unknown as string,
    backgroundColor: "colors.",
  },
  badLiveLayerValues: {
    videos: VIDEOS,
    layout: "carousel" as unknown as "row",
    title: "   ",
    aspectRatio: "tall" as unknown as number,
    cardWidthFraction: 7,
    gap: "wide" as unknown as number,
    cornerRadius: -3,
    captionLines: "9" as unknown as "2",
    muted: "no" as unknown as boolean,
    loop: "no" as unknown as boolean,
    playButtonColor: "",
    backgroundColor: "",
    playAccessibilityLabel: "  ",
    spacing: { paddingTop: "lots", marginLeft: -14, paddingBottom: "6" } as unknown as TSpacing,
    playing: true,
  },
  // What a screen could send for its focus that isn't true: never plays.
  badPlaying: { videos: VIDEOS, playing: "yes" as unknown as boolean },
} satisfies Record<string, VideoGrid01Props>;
