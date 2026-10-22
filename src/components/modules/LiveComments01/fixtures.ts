import type { LiveComment } from "@tiledev/sdk-apptile-live-selling";
import type { TSpacing } from "@tiledev/types";
import type { LiveComments01Props } from "./index";

/** A show's chat as the SDK hands it over: the room's history first, then what arrived since. */
const chat: LiveComment[] = [
  { id: "history-1", userName: "sahil", text: "Hello", source: "USER", isOwn: false },
  { id: "history-2", userName: "Example Store", text: "Welcome in! New arrivals tonight", source: "HOST", isOwn: false },
  { id: "c-3", userName: "priya.k@example.com", text: "Love that cardigan", source: "USER", isOwn: false },
  { id: "c-4", userName: "Dana", text: "Please keep it kind, everyone", source: "MODERATOR", isOwn: false },
  { id: "c-5", userName: "Jess", text: "Size M please", source: "USER", isOwn: true },
  { id: "c-6", userName: "@maria", text: "Does it come in green?", source: "USER", isOwn: false },
];

/** The room's history before the SDK knew the host's name: the dashboard stores the host's lines as "You". */
const unnamedHost: LiveComment[] = [
  { id: "history-0", userName: "You", text: "Doors open in 5", source: "HOST", isOwn: false },
  { id: "history-00", userName: "", text: "hi", source: "USER", isOwn: false },
  { id: "history-000", userName: "Kim", text: "Thanks!", source: "TIP", tipAmount: "$5.00", isOwn: false },
];

/** An auction's room: the gateway's bid and winner lines among the chat (DEL-3012). */
const auctionChat: LiveComment[] = [
  { id: "a-1", userName: "Jane", text: "Bid $64.00", source: "USER", isOwn: false },
  { id: "a-2", userName: "Example Store", text: "Congratulations!! Jane is the winner of Leather Tote", source: "HOST", isOwn: false },
  { id: "a-3", userName: "sahil", text: "Bid now!", source: "USER", isOwn: false },
  { id: "a-4", userName: "Kim", text: "I'd bid 50 on that", source: "USER", isOwn: false },
];

/**
 * Links in the chat (ENG-656): the host's and a moderator's open; a shopper's, a tip's and the host's
 * plain-http one are words. A shopper's line spelled every way a link can be.
 */
const links: LiveComment[] = [
  { id: "l-1", userName: "Example Store", text: "The dress: https://shop.example.com/products/linen-dress and more at www.example-affiliate.com/hoops", source: "HOST", isOwn: false },
  { id: "l-2", userName: "Dana", text: "Size guide https://shop.example.com/pages/size-guide.", source: "MODERATOR", isOwn: false },
  { id: "l-3", userName: "sahil", text: "look https://google.com and www.google.com and Google.com", source: "USER", isOwn: false },
  { id: "l-4", userName: "Kim", text: "for you https://example.com/tip", source: "TIP", tipAmount: "$5.00", isOwn: false },
  { id: "l-5", userName: "Example Store", text: "Old page http://example.com/old", source: "HOST", isOwn: false },
];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  auctionRoom: { comments: auctionChat },
  auctionAccentsOff: { comments: auctionChat, showBidAccents: false },
  auctionRestyled: { comments: auctionChat, bidColor: "#FFC107" },
  talking: { comments: chat },
  canReply: { comments: chat, onPressName: () => undefined },
  // The host's and moderators' links open; everyone else's are words (ENG-656).
  links: { comments: links, onOpenLink: () => undefined, onPressName: () => undefined },
  // No way to open a link from here (the screen gave none): every link is words.
  linksWithNowhereToOpen: { comments: links },
  linkActionRelabelled: { comments: links, onOpenLink: () => undefined, openLinkLabel: "Visit {link}" },
  // Nobody has said anything yet: nothing at all, not even the button.
  quiet: { comments: [] },
  // Put away by the shopper: only the button to bring it back.
  putAway: { comments: chat, hidden: true },
  hidden: { visible: false, comments: chat },
  toggleOff: { comments: chat, showToggle: false },
  historyBeforeTheHostsName: { comments: unnamedHost, hostName: "Example Store" },
  relabelled: {
    comments: [...chat, ...unnamedHost],
    hostName: "The Studio",
    hostTag: "Owner",
    moderatorTag: "Mod",
    unnamedLabel: "Guest",
    hideLabel: "Quiet",
    showLabel: "Chat",
    ownLabel: "Me",
    replyLabel: "Answer {name}",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    comments: [...chat, ...unnamedHost],
    onPressName: () => undefined,
    hostName: "",
    hostTag: "",
    moderatorTag: "",
    unnamedLabel: "",
    hideLabel: "",
    showLabel: "",
    ownLabel: "",
    replyLabel: "",
    openLinkLabel: "",
  },
  // The PM tags the host and moderators (in gold).
  staffTags: { comments: chat, showStaffTags: true },
  restyled: {
    comments: chat,
    showStaffTags: true,
    bubbleColor: "#00000099",
    ownBubbleColor: "colors.primary",
    authorColor: "colors.accent",
    textColor: "#FFF8E1",
    staffColor: "#7FD1AE",
    staffTagTextColor: "#000000",
    toggleColor: "colors.primary",
    toggleTextColor: "colors.onPrimary",
    maxHeightPercent: 30,
    spacing: { paddingLeft: 20, marginBottom: 4 } as TSpacing,
  },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    comments: chat,
    showStaffTags: true,
    bubbleColor: "#12",
    ownBubbleColor: "dark-ish",
    staffBubbleColor: "",
    authorColor: "  ",
    textColor: 7 as unknown as string,
    staffColor: "colors.",
    staffTagTextColor: "#12",
    toggleColor: "dark-ish",
    toggleTextColor: "",
  },
  badBidColour: { comments: auctionChat, bidColor: "green-ish" },
  // What a bad publish could send: words where numbers go, numbers where colours go, a broken spacing.
  badLiveLayerValues: {
    comments: chat,
    showStaffTags: true,
    maxHeightPercent: "tall" as unknown as number,
    bubbleColor: 9 as unknown as string,
    staffColor: "" as string,
    hostTag: 7 as unknown as string,
    spacing: { paddingTop: "abc", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  // The host and moderators in a colour of their own on the right; the shopper's own lines on the left.
  staffOnTheRight: { comments: chat, rightSide: "staff", staffBubbleColor: "colors.accent", ownBubbleColor: "#00000038" },
  // Every line on the left, the host's colour cleared: they take everyone's.
  nobodyOnTheRight: { comments: chat, rightSide: "none", bubbleColor: "#00000099", staffBubbleColor: "" },
  // What a bad publish could send for the sides and the host's colour: an unknown side, a number for a colour.
  badSideValues: { comments: chat, rightSide: "middle" as "own", staffBubbleColor: 9 as unknown as string },
  // A busy room: more lines than 40% of the screen holds.
  tooTall: { comments: [...chat, ...chat.map((comment) => ({ ...comment, id: `${comment.id}-again` }))], maxHeightPercent: 90 },
} satisfies Record<string, LiveComments01Props>;
