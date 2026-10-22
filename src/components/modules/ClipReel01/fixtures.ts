import type { ClipReel01Props, ClipReelItem } from "./index";

/** Clips as the screen passes them: each with its product's title and price formatted. */
export const clips = {
  // Cut from a longer live show: plays 0:12 to 0:27 of it, on a loop.
  cutFromShow: {
    id: "clip-201",
    videoUrl: "https://stream.example.com/shows/fall-preview/playlist.m3u8",
    posterUrl: "https://cdn.example.com/clips/velvet-dress-poster.jpg",
    startMs: 12_000,
    endMs: 27_000,
    product: { title: "Velvet Holiday Dress", price: "$68.00", imageUrl: "https://cdn.shopify.com/s/files/1/velvet-holiday-dress.jpg" },
  },
  // The whole video is the clip, looped by the player.
  wholeVideo: {
    id: "clip-202",
    videoUrl: "https://stream.example.com/clips/cardigan-try-on/playlist.m3u8",
    posterUrl: "https://cdn.example.com/clips/cardigan-poster.jpg",
    product: { title: "Cable Knit Cardigan", price: "$54.00", imageUrl: null },
  },
  // A clip whose product the reel doesn't have, and no poster.
  withoutProduct: {
    id: "clip-203",
    videoUrl: "https://stream.example.com/clips/store-tour/playlist.m3u8",
    posterUrl: null,
    product: null,
  },
  // A cut with a start and no end: it runs to the end of the recording.
  cutToTheEnd: {
    id: "clip-204",
    videoUrl: "https://stream.example.com/shows/jewelry-restock/playlist.m3u8",
    startMs: 45_000,
    endMs: null,
    product: { title: "Gold Hoop Earrings", price: "$28.00" },
  },
} satisfies Record<string, ClipReelItem>;

const reel = [clips.cutFromShow, clips.wholeVideo, clips.withoutProduct];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  reel: { clips: reel },
  // Opened from a rail of clips on its second clip.
  openedOnSecond: { clips: reel, firstClipId: reel[1].id },
  openedOnUnknown: { clips: reel, firstClipId: "gone" },
  unmuted: { clips: reel, muted: false },
  // The screen is behind another tab or screen.
  paused: { clips: reel, paused: true },
  cutToTheEnd: { clips: [clips.cutToTheEnd] },
  loading: { loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Finding videos" },
  // A read again with clips already on screen: they stay.
  reloading: { clips: reel, loading: true },
  error: { error: true },
  empty: {},
  muteHidden: { clips: reel, showMute: false },
  shareHidden: { clips: reel, showShare: false },
  productBarHidden: { clips: reel, showProductBar: false },
  relabelled: {
    clips: reel,
    buyLabel: "Shop",
    buyAccessibilityLabel: "{title}, shop now",
    muteLabel: "Sound off",
    unmuteLabel: "Sound on",
    shareLabel: "Send to a friend",
    pauseLabel: "Hold",
    playLabel: "Resume",
  },
  emptyRelabelled: { emptyLabel: "New videos are coming soon.", retryLabel: "Refresh" },
  errorRelabelled: { error: true, errorLabel: "The videos didn't load", retryLabel: "Try again" },
  // What a bad publish could send: words and out-of-range numbers in the numeric fields.
  badLiveLayerValues: {
    clips: reel,
    productBarRadius: "round" as unknown as number,
    buttonRadius: 99,
  },
  // The PM's colours: the six theme colours and colours written out.
  ownColours: {
    clips: reel,
    backgroundColor: "#1C1714",
    controlColor: "colors.background",
    iconColor: "colors.onBackground",
    productBarBorderColor: "#FFFFFF",
    buyButtonColor: "colors.accent",
    buyLabelColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    clips: reel,
    backgroundColor: "#12",
    controlColor: "grey-ish",
    iconColor: "",
    productBarBorderColor: "  ",
    buyButtonColor: 7 as unknown as string,
    buyLabelColor: "colors.",
  },
} satisfies Record<string, ClipReel01Props>;
