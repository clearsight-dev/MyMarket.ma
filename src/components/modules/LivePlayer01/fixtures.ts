import type { LivePlayer01Props } from "./index";

const POSTER = "https://cdn.example.com/live/fall-haul.jpg";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  connecting: { status: "connecting", posterUrl: POSTER, videoActive: true },
  playing: { status: "playing", posterUrl: POSTER, videoActive: true },
  waitingForHost: { status: "waitingForHost", posterUrl: POSTER, videoActive: true },
  ended: { status: "ended", posterUrl: POSTER },
  auctionEnded: { status: "ended", posterUrl: POSTER, isAuction: true },
  error: { status: "error", posterUrl: POSTER },
  // The show is in the bubble, or another screen is over this one: the player lets the picture go.
  inTheBubble: { status: "playing", posterUrl: POSTER, videoActive: false },
  // Playing here: putting the app away hands the show to the phone's own floating window.
  systemWindowWhenAway: { status: "playing", posterUrl: POSTER, videoActive: true, systemWindowWhenAway: true },
  // A show the gateway sent without a poster.
  noPoster: { status: "ended", posterUrl: null },
  hidden: { visible: false, status: "playing", posterUrl: POSTER },
  relabelled: {
    status: "ended",
    posterUrl: POSTER,
    connectingTitle: "Tuning in",
    connectingMessage: "Hang tight",
    waitingLabel: "The host will be right back",
    endedTitle: "That's a wrap",
    auctionEndedTitle: "Bidding's closed",
    endedMessage: "Catch the replay soon.",
    errorTitle: "We lost the show",
    errorMessage: "Try again shortly",
    loadingLabel: "Tuning in to the show",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    status: "ended",
    posterUrl: POSTER,
    connectingTitle: "",
    connectingMessage: " ",
    waitingLabel: "",
    endedTitle: "",
    auctionEndedTitle: "",
    endedMessage: "",
    errorTitle: "",
    errorMessage: "",
    loadingLabel: "",
  },
  restyled: {
    status: "ended",
    posterUrl: POSTER,
    backgroundColor: "#101010",
    coverColor: "rgba(0,0,0,0.2)",
    textColor: "#FFF8E1",
    waitingPillColor: "colors.primary",
    scrimColor: "#00000099",
  },
  // The PM turns the scrims off.
  noScrims: { status: "playing", posterUrl: POSTER, videoActive: true, showScrims: false },
  // What a bad publish could send: words where colours go, numbers where words go.
  badLiveLayerValues: {
    status: "ended",
    posterUrl: POSTER,
    backgroundColor: 7 as unknown as string,
    coverColor: "",
    textColor: false as unknown as string,
    scrimColor: 3 as unknown as string,
    showScrims: "no" as unknown as boolean,
    endedTitle: 42 as unknown as string,
    endedMessage: null as unknown as string,
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a name cut short.
  badColours: { status: "ended", posterUrl: POSTER, backgroundColor: "#12", coverColor: "grey-ish", textColor: "  ", scrimColor: "colors." },
  badWaitingPillColour: { status: "waitingForHost", posterUrl: POSTER, videoActive: true, waitingPillColor: "dark-ish" },
} satisfies Record<string, LivePlayer01Props>;
