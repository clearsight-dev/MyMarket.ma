import { createVideoPlayer } from "expo-video";
import type { ReplayPlayer01Props, ReplayShow } from "./index";

const septemberTenth: ReplayShow = {
  id: "6aa2b87fe160c6662340c257",
  posterUrl: "https://live.apptile.io/0482737c/thumbnail.jpg",
};
const septemberNinth: ReplayShow = { id: "6aa0f74ee160c666233e6f5a", posterUrl: "https://live.apptile.io/9f1c/thumbnail.jpg" };
const septemberEleventh: ReplayShow = { id: "6aa3c004e160c6662342994b", posterUrl: "https://live.apptile.io/f707/thumbnail.jpg" };

/** The screen's one player, already playing the show (the test stand-in: src/test/stand-ins/expoVideo.ts). */
const player = createVideoPlayer("https://live.apptile.io/0482737c/playlist.m3u8");

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // The screen is still finding the recording in the archive.
  findingTheShow: { show: null, player },
  // The show is chosen, its video hasn't drawn yet: the poster covers it, with the loading spinner.
  startingToPlay: { show: septemberTenth, player, videoReady: false, buffering: true },
  playing: { show: septemberTenth, previousShow: septemberEleventh, nextShow: septemberNinth, player, videoReady: true },
  // A skip is loading: the spinner over the picture.
  loadingASkip: { show: septemberTenth, player, videoReady: true, buffering: true },
  // The first recording in the feed: nothing above it.
  firstInFeed: { show: septemberTenth, nextShow: septemberNinth, player, videoReady: true },
  // A recording with no poster: the background shows until the video does.
  noPoster: { show: { id: "bare" }, player, videoReady: false },
  swipingOff: { show: septemberTenth, previousShow: septemberEleventh, nextShow: septemberNinth, player, videoReady: true, swipeEnabled: false },
  hidden: { visible: false, show: septemberTenth, player },
  relabelled: {
    show: septemberTenth,
    previousShow: septemberEleventh,
    nextShow: septemberNinth,
    player,
    tapLabel: "Toggle the controls",
    nextShowLabel: "Newer show",
    previousShowLabel: "Older show",
    loadingLabel: "Fetching",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    show: septemberTenth,
    previousShow: septemberEleventh,
    nextShow: septemberNinth,
    player,
    tapLabel: "",
    nextShowLabel: "",
    previousShowLabel: "",
    loadingLabel: "",
  },
  restyled: { show: null, backgroundColor: "#202020", spinnerColor: "colors.primary" },
  // What a bad publish could send: words where an on/off switch goes, and colours that aren't colours.
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a name cut short.
  badColours: { show: septemberTenth, player, videoReady: true, backgroundColor: "#12", spinnerColor: "white-ish" },
  badSpinnerColour: { show: null, spinnerColor: "#12" },
  badLiveLayerValues: {
    show: septemberTenth,
    nextShow: septemberNinth,
    player,
    swipeEnabled: "no" as unknown as boolean,
    backgroundColor: 42 as unknown as string,
    spinnerColor: "",
  },
} satisfies Record<string, ReplayPlayer01Props>;
