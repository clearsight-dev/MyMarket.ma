import type { LiveComment } from "@tiledev/sdk-apptile-live-selling";
import type { TSpacing } from "@tiledev/types";
import type { LiveCommentLinkCard, LiveComments01Props } from "./index";

/** A show's chat as the SDK hands it over: the room's history first, then what arrived since. */
const chat: LiveComment[] = [
  { id: "history-1", userName: "sahil", text: "Hello", source: "USER", isOwn: false },
  { id: "history-2", userName: "Example Store", text: "Welcome in! New arrivals tonight", source: "HOST", isOwn: false },
  { id: "c-3", userName: "priya.k@example.com", text: "Love that cardigan", source: "USER", isOwn: false },
  { id: "c-4", userName: "Dana", text: "Please keep it kind, everyone", source: "MODERATOR", isOwn: false },
  { id: "c-5", userName: "Jess", text: "Size M please", source: "USER", isOwn: true },
  { id: "c-6", userName: "@maria", text: "Does it come in green?", source: "USER", isOwn: false },
];

/**
 * Lines with their authors' photos (sdk-apptile-live-selling 0.21's `avatarUrl`): one photo, one http
 * address (never drawn), one without. Typed as the tile reads them, which works on an older SDK too, so
 * the tile needs no newer SDK than it declares.
 */
const withPhotos = [
  { id: "p-1", userName: "sahil", text: "Hello", source: "USER", isOwn: false, avatarUrl: "https://bcdn.apptile.io/1/profileImages/2/abcd1234/96.webp" },
  { id: "p-2", userName: "priya", text: "Love that cardigan", source: "USER", isOwn: false, avatarUrl: "http://example.com/me.png" },
  { id: "p-3", userName: "Jess", text: "Size M please", source: "USER", isOwn: true },
] as (LiveComment & { avatarUrl?: unknown })[];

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

/**
 * Lines with links to cards (2026-10-27): the host's product and collection (the store has cards for
 * both), the host's outside page with the preview its page gave, a moderator's sold-out variant, a host's
 * line that is only its link, a shopper's store link (never a card), and a page preview with no title.
 */
const cardLines: LiveComment[] = [
  { id: "k-1", userName: "Example Store", text: "The dress: https://shop.example.com/products/linen-dress", source: "HOST", isOwn: false },
  { id: "k-2", userName: "Example Store", text: "All of tonight's https://shop.example.com/collections/tonight", source: "HOST", isOwn: false },
  {
    id: "k-3",
    userName: "Example Store",
    text: "Styled by https://stylist.example.org/looks",
    source: "HOST",
    isOwn: false,
    urlPreview: { url: "https://stylist.example.org/looks", title: "Fall looks", description: null, image: "https://cdn.example.com/looks.jpg" },
  },
  { id: "k-4", userName: "Dana", text: "Last one https://shop.example.com/products/linen-dress?variant=2", source: "MODERATOR", isOwn: false },
  { id: "k-5", userName: "Example Store", text: "https://shop.example.com/products/linen-dress", source: "HOST", isOwn: false },
  { id: "k-6", userName: "sahil", text: "this one https://shop.example.com/products/linen-dress", source: "USER", isOwn: false },
  // A page preview with no title: the card's own word stands in.
  { id: "k-7", userName: "Example Store", text: "More", source: "HOST", isOwn: false, urlPreview: { url: "https://stylist.example.org/more", title: null, description: null, image: null } },
];

/** The store's cards for those links, by the link (as `useCommentLinkCards` hands them over). */
const cards: Record<string, LiveCommentLinkCard> = {
  "https://shop.example.com/products/linen-dress": {
    url: "https://shop.example.com/products/linen-dress",
    kind: "product",
    title: "Linen Dress",
    variantTitle: null,
    price: { amount: "48.0", currencyCode: "USD" },
    imageUrl: "https://cdn.example.com/linen-dress.jpg",
    available: true,
  },
  "https://shop.example.com/collections/tonight": {
    url: "https://shop.example.com/collections/tonight",
    kind: "collection",
    title: "Tonight's Picks",
    variantTitle: null,
    price: null,
    imageUrl: null,
    available: true,
  },
  "https://shop.example.com/products/linen-dress?variant=2": {
    url: "https://shop.example.com/products/linen-dress?variant=2",
    kind: "product",
    title: "Linen Dress",
    variantTitle: "Medium / Gold",
    price: { amount: "52.0", currencyCode: "USD" },
    imageUrl: "https://cdn.example.com/linen-dress-gold.jpg",
    available: false,
  },
};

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
  // Cards under the host's and moderators' links, on by default: the store's, else the page's preview.
  linkCards: { comments: cardLines, linkCards: cards, onOpenLink: () => undefined, onPressName: () => undefined },
  // Turned off by the PM: links are words only, whatever cards the screen has.
  linkCardsOff: { comments: cardLines, linkCards: cards, onOpenLink: () => undefined, showLinkCards: false },
  // With nowhere to open them, the cards still show, and open nothing.
  linkCardsWithNowhereToOpen: { comments: cardLines, linkCards: cards },
  // The card's look and words from the Live Layer, theme colours included.
  linkCardsRestyled: {
    comments: cardLines,
    linkCards: cards,
    onOpenLink: () => undefined,
    linkCardColor: "colors.primary",
    linkCardTextColor: "colors.onPrimary",
    linkCardSoldOutColor: "#FF5A5F",
    collectionLabel: "Range",
    soldOutLabel: "Gone",
    linkTitleLabel: "Page",
  },
  // The comments' words in a colour of the PM's, the card's left unset: the card's words follow them.
  linkCardsInCommentColour: { comments: cardLines, linkCards: cards, textColor: "#FFF8E1" },
  // The cards' words cleared: each falls back to its default.
  linkCardWordsCleared: { comments: cardLines, linkCards: cards, collectionLabel: "", soldOutLabel: " ", linkTitleLabel: "" },
  // What a bad publish could send to the card's colours and words: a hex cut short, a number, words.
  linkCardsBadValues: {
    comments: cardLines,
    linkCards: cards,
    linkCardColor: "#12",
    linkCardTextColor: 7 as unknown as string,
    linkCardSoldOutColor: "red-ish",
    collectionLabel: 5 as unknown as string,
  },
  // What a bad publish could send for the cards themselves: words where they go, words where the switch goes.
  badCardValues: {
    comments: cardLines,
    linkCards: "nope" as unknown as Record<string, LiveCommentLinkCard>,
    showLinkCards: "yes" as unknown as boolean,
    onOpenLink: () => undefined,
  },
  // Each line's author beside it: a photo, else the initial.
  photos: { comments: withPhotos },
  photosOff: { comments: withPhotos, showPhotos: false },
  // A busy room: more lines than 40% of the screen holds.
  tooTall: { comments: [...chat, ...chat.map((comment) => ({ ...comment, id: `${comment.id}-again` }))], maxHeightPercent: 90 },
} satisfies Record<string, LiveComments01Props>;
