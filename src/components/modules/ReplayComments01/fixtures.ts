import type { TSpacing } from "@tiledev/types";
import type { ReplayComments01Props, ReplayCommentItem } from "./index";

/** From a real show's chat file (live-replay-comments/wwnt6prk51.json), in the order said. */
const chat: ReplayCommentItem[] = [
  { id: "replay-comment-0", author: "sahil", text: "Hello" },
  { id: "replay-comment-1", author: "Aritra", text: "Love that cardigan" },
  { id: "replay-comment-2", author: "You", text: "Guys please avoid sensitive comments", fromHost: true },
  { id: "replay-comment-3", author: "Naveen", text: "Bid $10.00" },
];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  talking: { comments: chat, hasChat: true, hostName: "Example Store" },
  // The chat has comments, but nobody has spoken yet at this point of the show.
  beforeTheFirstComment: { comments: [], hasChat: true },
  // Put away by the shopper: only the button to bring it back.
  putAway: { comments: chat, hasChat: true, hidden: true },
  // A show nobody talked during (no chat file): nothing at all.
  noChat: { comments: [], hasChat: false },
  hidden: { visible: false, comments: chat, hasChat: true },
  toggleOff: { comments: chat, hasChat: true, showToggle: false },
  relabelled: { comments: chat, hasChat: true, hostName: "The Studio", hideLabel: "Quiet", showLabel: "Chat" },
  // Every word field cleared: each falls back to its default.
  wordsCleared: { comments: chat, hasChat: true, hostName: "", hideLabel: "", showLabel: "" },
  restyled: {
    comments: chat,
    hasChat: true,
    bubbleColor: "#00000099",
    authorColor: "colors.accent",
    textColor: "#FFF8E1",
    toggleColor: "colors.primary",
    toggleTextColor: "colors.onPrimary",
    maxHeightPercent: 30,
    spacing: { paddingLeft: 20, marginBottom: 4 } as TSpacing,
  },
  // What a bad publish could send: words where numbers go, a height out of range, a broken spacing.
  badLiveLayerValues: {
    comments: chat,
    hasChat: true,
    maxHeightPercent: "tall" as unknown as number,
    bubbleColor: 9 as unknown as string,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  tooTall: { comments: chat, hasChat: true, maxHeightPercent: 90 },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    comments: chat,
    hasChat: true,
    bubbleColor: "#12",
    hostBubbleColor: "rose-ish",
    authorColor: "  ",
    textColor: 7 as unknown as string,
    toggleColor: "colors.",
    toggleTextColor: "white-ish",
  },

  // The host's own comments set apart: a colour of their own, on the right.
  hostSetApart: { comments: chat, hasChat: true, hostName: "Example Store", hostBubbleColor: "colors.accent", hostOnRight: true },
  // The host's colour cleared: their comments take everyone's.
  hostColorCleared: { comments: chat, hasChat: true, bubbleColor: "#00000099", hostBubbleColor: "" },
  // What a bad publish could send for the host's look: a number for the colour, words for the switch.
  hostBadValues: { comments: chat, hasChat: true, hostBubbleColor: 9 as unknown as string, hostOnRight: "yes" as unknown as boolean },
} satisfies Record<string, ReplayComments01Props>;
