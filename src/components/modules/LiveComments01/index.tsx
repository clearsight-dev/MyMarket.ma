import { Ionicons } from "@expo/vector-icons";
import { FlashList, type FlashListRef, type ListRenderItem } from "@shopify/flash-list";
import { Image } from "@tiledev/react-native-performant-image";
import { classifyComment, displayHost, toCommentSegments, type LiveComment } from "@tiledev/sdk-apptile-live-selling";
import { formatMoney } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useTheme, withAlpha } from "@/core/providers";

/**
 * A card for a link to the store's own product or collection in the chat: the catalogue's title, photo,
 * price and stock, so it is current (the SDK's `CommentLinkCard`, from `useCommentLinkCards`).
 */
export interface LiveCommentLinkCard {
  /** The link the card belongs to, as a line's link has it. */
  url: string;
  kind: "product" | "collection";
  title: string;
  /** The linked variant ("Medium / Gold"); null for a whole product or a collection. */
  variantTitle: string | null;
  /** The linked variant's price, else the product's lowest; null for a collection. */
  price: { amount: string; currencyCode: string } | null;
  imageUrl: string | null;
  /** False only for a linked variant that can't be sold. */
  available: boolean;
}

export interface LiveComments01Props {
  llPath?: string;
  /** The screen shows the chat now (the show is on air). Nothing renders otherwise. */
  visible?: boolean;
  /**
   * What the room has said, oldest first: the SDK's `session.comments`, which already holds the
   * show's history in front of what arrived since, each line once.
   */
  comments?: TList<LiveComment>;
  /** The shopper put the chat away. */
  hidden?: boolean;
  onToggleHidden?: () => void;
  /** A tap on a name: the screen puts "@name" in the comment box. None: names aren't tappable. */
  onPressName?: (name: string) => void;
  /**
   * A tap on a link in a line from the host or a moderator: the screen opens it (inside the app, the show
   * in the bubble). Only theirs: a shopper's links, a tip's, and anything that isn't https stay words
   * (ENG-656). None: no link is tappable.
   */
  onOpenLink?: (url: string) => void;
  /**
   * A line to bring into view, with a moment's outline (the pinned comment, tapped; ENG-969): found by
   * its id, else as the newest line with the same words (a pin's id need not be its line's). A new
   * `at` asks again for the same line. None, or a line the chat doesn't hold: nothing moves.
   */
  showComment?: { id: string; text: string; at: number } | null;
  /**
   * The cards for the store's links in the chat, by the link (the SDK's `useCommentLinkCards`). Drawn
   * under a host's or moderator's line when `showLinkCards` is on.
   */
  linkCards?: Record<string, LiveCommentLinkCard>;

  /** The name on the host's own lines when the show doesn't give one (the room's history says "You"). */
  hostName?: TText;
  /** The tag beside the host's name. */
  hostTag?: TText;
  /** The tag beside a moderator's name. */
  moderatorTag?: TText;
  /** The name on a line that came with none. */
  unnamedLabel?: TText;
  hideLabel?: TText;
  showLabel?: TText;
  /** For screen readers: the shopper's own lines are read under this ("You: …"). */
  ownLabel?: TText;
  /** For screen readers: the action on a line that replies to whoever said it. `{name}` becomes the name. */
  replyLabel?: TText;
  /** For screen readers: the action on a host's or moderator's line that opens a link in it. `{link}` becomes its site. */
  openLinkLabel?: TText;
  /** On a link card for a collection, where a product's price goes. */
  collectionLabel?: TText;
  /** On a link card for a variant that can't be sold. */
  soldOutLabel?: TText;
  /** A page's preview card that came with no title. */
  linkTitleLabel?: TText;
  /** The button that puts the chat away and brings it back. */
  showToggle?: TBoolean;
  /** The host's and moderators' names in gold with a "Host" or "Moderator" tag. Off by default: drawn like everyone's. */
  showStaffTags?: TBoolean;
  /** An auction's bid amounts and winner lines in the bidding green (DEL-3012). */
  showBidAccents?: TBoolean;
  /**
   * Each line's author beside its bubble: their profile photo (sdk-apptile-live-selling 0.21's
   * `avatarUrl`, from the shopper's own photo), else their initial on a colour of its own. On by default.
   */
  showPhotos?: TBoolean;
  /**
   * A card under a host's or moderator's link: the store's product or collection (`linkCards`), else the
   * preview the host's page gave; the link's own words then go. **On by default** (2026-10-27, Sahil:
   * "External urls are not rendering as comment card"): the live-selling SDK's cards are always on (its
   * CHANGELOG, 0.12.0, the Head of Engineering's decision of 2026-10-17), so the base draws them too.
   * A PM can turn them off: links are then words only.
   */
  showLinkCards?: TBoolean;
  /** The chat's height at most, as a share of the screen, 10–40 (%). */
  maxHeightPercent?: TNumber;
  /**
   * Whose lines sit on the right: the shopper's own (`own`, the default), the host's and moderators'
   * (`staff`, the shopper's own then on the left with everyone's), or nobody's (`none`).
   */
  rightSide?: TEnum<"own" | "staff" | "none">;

  /** Default: see-through black, #00000073. */
  bubbleColor?: TColor;
  /** The shopper's own lines. Default: see-through black, #00000073. */
  ownBubbleColor?: TColor;
  /** The host's and moderators' lines. Default: `bubbleColor`'s, as everyone's. */
  staffBubbleColor?: TColor;
  /** Default: white. */
  authorColor?: TColor;
  /** Default: white. */
  textColor?: TColor;
  /** The host's and moderators' names and the fill of their tag, when the tags are on. Default: gold, #F5C451. */
  staffColor?: TColor;
  /** The words on the host's and moderators' tag. Default: the theme's onBackground, dark on the gold. */
  staffTagTextColor?: TColor;
  /** The links in the host's and moderators' lines, underlined. Default: light blue, #8EC5FF. */
  linkColor?: TColor;
  /** An auction's bid amounts ("Bid $64.00") and winner lines in the chat: the bidding green. Default: green, #00FF26. */
  bidColor?: TColor;
  /** The card under a link (`showLinkCards`). Default: see-through ink, rgba(17,17,17,0.45). */
  linkCardColor?: TColor;
  /** The card's words. Default: the comments' words colour (`textColor`'s, white unless set). */
  linkCardTextColor?: TColor;
  /** "Sold out" on a card. Default: a light red, #FFB4B4, readable on the see-through card. */
  linkCardSoldOutColor?: TColor;
  /** Default: see-through black, #00000073. */
  toggleColor?: TColor;
  /** Default: white. */
  toggleTextColor?: TColor;
  authorTypography?: TTypography;
  textTypography?: TTypography;
  /** Padding and margin. Default: 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  // The chat's words, and its Show/Hide toggle's.
  hostName: "Host",
  hostTag: "Host",
  moderatorTag: "Moderator",
  unnamedLabel: "Anonymous",
  hideLabel: "Hide Comments",
  showLabel: "Show Comments",
  ownLabel: "You",
  replyLabel: "Reply to {name}",
  openLinkLabel: "Open {link}",
  // A link card's words.
  collectionLabel: "Collection",
  soldOutLabel: "Sold out",
  linkTitleLabel: "Link",
  // Up to a third of the screen (0.34).
  maxHeightPercent: 34,
};

const SPACING: TSpacing = { paddingRight: 12, paddingLeft: 12 };
/** A gold bright enough to read on the video. */
const STAFF_GOLD = "#F5C451";
/**
 * Freckled Poppy's look over the video (Head of Engineering, 2026-10-22, ENG-969): the bubbles and the
 * Show/Hide button see-through black, so the show reads through them, with white words; a host's links
 * light blue, as links read, and light enough for the dark bubble.
 */
const LOOK = { seeThrough: "#00000073", onSeeThrough: "#FFFFFF", link: "#8EC5FF" } as const;
/**
 * A link card's look on the see-through bubble (2026-10-27): the card see-through ink, the old theme's
 * `scrim` (docs/six-colours-recipe.md's table), and "Sold out" a light red, Sparkl's restyle, as the
 * recipe's #B3261E is too dark to read on it. Its words take the comments' words colour.
 */
const CARD_LOOK = { fill: "rgba(17,17,17,0.45)", soldOut: "#FFB4B4" } as const;
/** How long the line a pinned comment's tap brought into view stays outlined. */
const OUTLINE_MS = 1500;
/** A line's height before it is measured: a name and one or two lines of words, with the bubble's padding. */
const ROW_GUESS = 54;
/**
 * A shopper's scroll that ends within this share of the pane's height from the bottom, or within
 * FOLLOW_SLACK of it, whichever is more, leaves the chat following the newest line (SUP-975).
 */
const FOLLOW_WITHIN = 0.15;
const FOLLOW_SLACK = 24;
/** A fling starting this soon after a drag ends is that drag's. */
const FLING_AFTER_DRAG_MS = 150;
/** The bidding green (`AUCTION_GREEN`), the bid bar's: a bid in the chat reads as the same system. */
const BID_GREEN = "#00FF26";
/**
 * The room's auction lines are known by their shape (the SDK's `classifyComment`,
 * DEL-3012): they arrive as plain text from the gateway, with nothing else to tell them apart. A bid,
 * "Bid $64.00": the amount (which must hold a digit, so "Bid now!" stays as it is) in green. A winner,
 * "Congratulations!! Jane is the winner of …": the whole line in green. With the accents off, every
 * line is plain.
 */
const PLAIN_LINE = { kind: "plain" } as const;
/** What the dashboard stores the host's own lines under; the room shows the brand instead. */
const HOST_SELF_NAME = "You";
/**
 * Hide / Show Comments is 28 tall: it reaches 6 up (the gap to the chat) and 10 down
 * (the gap to the bar below), 12 left (to the screen's edge) and 8 right, so it is 44 to a finger.
 */
const TOGGLE_REACH = { top: 6, bottom: 10, left: 12, right: 8 };

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** Whether the phone asks for less motion (iOS Reduce Motion, Android's Remove animations). */
function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(!!enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => setReduceMotion(!!enabled));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduceMotion;
}

/**
 * A line as a card is found in it: its words, and the preview the host's page gave its link (the SDK's
 * `LiveComment.urlPreview`, read through this type of the tile's own, so it asks no newer SDK of the app).
 */
interface LineWithPreview {
  text: string;
  urlPreview?: { url?: string | null; title?: string | null; image?: string | null } | null;
}

/** A card a line shows under its words: the store's own, or the host's page preview. */
type CardShown =
  | { kind: "store"; card: LiveCommentLinkCard }
  | { kind: "preview"; url: string; title: string | null; image: string | null };

/**
 * The card a host's or moderator's line shows: the first of its links the store has a card for, else
 * the page preview the host's link came with; none for a line with neither. One card a line: a bubble
 * with two is a wall, and every link stays in the line's actions.
 */
function cardFor(comment: LineWithPreview, cards: Record<string, LiveCommentLinkCard> | undefined): CardShown | null {
  if (cards && typeof cards === "object") {
    for (const segment of toCommentSegments(comment.text)) {
      const card = segment.kind === "link" ? cards[segment.url] : undefined;
      if (card && typeof card.title === "string") return { kind: "store", card };
    }
  }
  const preview = comment.urlPreview;
  if (preview && typeof preview.url === "string" && preview.url) return { kind: "preview", url: preview.url, title: preview.title ?? null, image: preview.image ?? null };
  return null;
}

/** A card's picture: the catalogue's photo, or the page preview's image. */
const cardImage = (card: CardShown) => {
  const url = card.kind === "store" ? card.card.imageUrl : card.image;
  return typeof url === "string" && url.trim() ? url : null;
};

/** Under a store card's title: the variant and its price, or the price, or the collection's word. */
function captionOf(card: LiveCommentLinkCard, collectionWord: string): string | null {
  const price = card.price ? formatMoney(card.price) || null : null;
  if (card.variantTitle) return [card.variantTitle, price].filter(Boolean).join(" · ");
  return price ?? (card.kind === "collection" ? collectionWord : null);
}

/** The app opens https pages only (its web page loads nothing else): any other link stays words. */
const OPENS = /^https:\/\//i;

/**
 * A line's words with its links found (the SDK's `toCommentSegments`, which reads `www.` as https), each
 * link that opens marked; null when it has none to open.
 */
function linksIn(text: string): { text: string; url: string | null }[] | null {
  const segments = toCommentSegments(text).map((segment) => ({ text: segment.text, url: segment.kind === "link" && OPENS.test(segment.url) ? segment.url : null }));
  return segments.some((segment) => segment.url) ? segments : null;
}

/**
 * A line's photo: the SDK's `avatarUrl` (0.21, built from the commenter's photo key on the photos CDN), an
 * https address only; null for anyone without one, and on an SDK that doesn't send it.
 */
function avatarOf(comment: LiveComment): string | null {
  const url = (comment as LiveComment & { avatarUrl?: unknown }).avatarUrl;
  return typeof url === "string" && /^https:\/\//i.test(url) ? url : null;
}

/** The initial's backgrounds: quiet colours that white letters read on, one per name. */
const INITIAL_COLOURS = ["#7C5C4A", "#5B6C8F", "#5E7D63", "#8A5A7A", "#A0673C", "#4F7A82", "#7A6A3A", "#6B5B95"];

function colourFor(name: string): string {
  let hash = 0;
  for (let at = 0; at < name.length; at += 1) hash = (hash * 31 + name.charCodeAt(at)) | 0;
  return INITIAL_COLOURS[Math.abs(hash) % INITIAL_COLOURS.length]!;
}

/**
 * The author beside a line, 28 round: the photo, or the name's first letter on its colour (also when the
 * photo fails to load). Hidden from screen readers: the line's own label says who wrote it.
 */
function CommentAvatar({ url, name }: { url: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  if (url && !failed) {
    return (
      <View testID="comment-avatar" accessible={false} importantForAccessibility="no-hide-descendants" style={styles.avatar}>
        <Image source={{ uri: url }} style={styles.avatarPhoto} resizeMode="cover" transition={0} onError={() => setFailed(true)} />
      </View>
    );
  }
  const initial = (Array.from(name.trim())[0] ?? "?").toUpperCase();
  return (
    <View testID="comment-initial" accessible={false} importantForAccessibility="no-hide-descendants" style={[styles.avatar, { backgroundColor: colourFor(name) }]}>
      <Text allowFontScaling={false} style={styles.avatarInitial}>
        {initial}
      </Text>
    </View>
  );
}

/**
 * The name a line is drawn under. The room shows it to everyone, so an email address is never drawn
 * whole: only the part before the @ (a name sent by an older app, or already in the room's history).
 * An "@handle" a shopper chose stays as it is. The host's stored "You" is the host.
 */
function nameOf(comment: LiveComment, hostName: string, unnamed: string): string {
  const said = typeof comment.userName === "string" ? comment.userName.trim() : "";
  if (said === HOST_SELF_NAME && comment.source !== "USER" && !comment.isOwn) return hostName;
  if (said.startsWith("@")) return said;
  return said.split("@")[0]?.trim() || unnamed;
}

/**
 * The live show's chat, over the lower part of the video: what the room said before the shopper
 * arrived and everything said since, as the SDK hands it over.
 *
 * - **The look:** each line a dark bubble (the page's ink) with the name bold over the words,
 *   at most 60% of the width; the shopper's own lines sit on the right, as sent, and a screen reader
 *   reads them as "You". The host's and moderators' names can be gold with a tag ("Host",
 *   "Moderator", `showStaffTags`); off by default, though a screen reader always hears
 *   the tag. Their lines can have a bubble colour of their own, and the right side can be theirs
 *   instead of the shopper's, or nobody's (`rightSide`).
 * - A tap on a name replies: the screen puts "@name" in the comment box (screen readers: the line's
 *   action). Not on the shopper's own lines.
 * - **Virtualised** (FlashList): the SDK keeps up to 300 lines, and only those near the pane are drawn.
 * - **Follows the newest line** unless the shopper has scrolled up to read back; their own comment
 *   always brings the chat back down. With reduce motion on, it jumps instead of scrolling. The
 *   pinned comment's line (ENG-969) is held in view for its outline; the chat then follows again
 *   at the next line or re-measure (before SUP-975 it stayed there until the shopper scrolled).
 * - **Height-capped:** a third of the screen by default, so the video stays the show;
 *   shorter when there is less to show.
 * - A button puts the chat away and brings it back; not over an empty pane. It is 44 to a finger.
 * - **An auction's lines** (phase 4; DEL-3012, in the bidding green): a bid's
 *   amount ("Bid $64.00") and a winner's whole line ("… is the winner of …") are green. They arrive as
 *   the gateway's plain text, so they are known by their shape; the PM can turn it off.
 * - **Links from the host and moderators only** (ENG-656, 2026-10-19, Head of Engineering): in their
 *   lines an https link is underlined and a tap hands it to the screen (`onOpenLink`), which opens it in
 *   the app; a screen reader has an action per link ("Open example.com"). Who wrote the line decides
 *   (the comment's `source`), never what the words look like: a shopper's link (`USER`, and a `TIP`,
 *   which carries a shopper's words) is always words, however it is spelled, and so is a link that
 *   isn't https. Decided where the line is drawn, so it holds for the room's history and for lines sent
 *   from other apps, which no send-side check sees.
 * - **Link cards** (`showLinkCards`, on by default; 2026-10-27, from Sparkl's): under a host's or
 *   moderator's line with a link, a card: the store's product or collection with its photo, price and
 *   stock (`linkCards`, the SDK's `useCommentLinkCards`), else the preview the host's page gave
 *   (`urlPreview`). One a line, the first link the store has a card for; its link's words then go. A tap
 *   opens it, as the link does; a screen reader has it among the line's actions.
 */
export default function LiveComments01({
  visible = true,
  comments = [],
  hidden = false,
  onToggleHidden,
  onPressName,
  onOpenLink,
  showComment = null,
  linkCards,
  hostName,
  hostTag,
  moderatorTag,
  unnamedLabel,
  hideLabel,
  showLabel,
  ownLabel,
  replyLabel,
  openLinkLabel,
  collectionLabel,
  soldOutLabel,
  linkTitleLabel,
  showToggle = true,
  showStaffTags = false,
  showBidAccents = true,
  showPhotos = true,
  showLinkCards = true,
  maxHeightPercent,
  rightSide = "own",
  bubbleColor,
  ownBubbleColor,
  staffBubbleColor,
  authorColor,
  textColor,
  staffColor,
  staffTagTextColor,
  linkColor,
  bidColor,
  linkCardColor,
  linkCardTextColor,
  linkCardSoldOutColor,
  toggleColor,
  toggleTextColor,
  authorTypography,
  textTypography,
  spacing,
}: LiveComments01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { height: screenHeight } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const list = useRef<FlashListRef<LiveComment>>(null);
  /** How tall the lines are together, once the list has measured them. */
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const lines = Array.isArray(comments) ? comments : [];

  // SUP-975: whether the chat follows the newest line is the shopper's to say, and only a drag says it.
  // FlashList's own follow (`autoscrollToBottomThreshold`) is a latch re-armed by where the list sits at
  // its next scroll event: two lines inside one scroll's animation left it a line short of the foot,
  // further than its window (0.15 of the pane, less than a line), and it never followed again.
  const following = useRef(true);
  /** When the shopper's last drag ended: a fling that starts right after it is still theirs. */
  const dragEndedAt = useRef(0);
  /** The shopper's hand is on the list (a drag, or the fling after it): its scroll events are theirs. */
  const shopperScrolling = useRef(false);
  /** Until then, new lines wait: the pinned comment's line is being shown (its outline). */
  const holdUntil = useRef(0);
  const heldLine = useRef(false);
  /** `newLine`: a line was said (not just the list re-measured); only that waits out a pinned line's outline. */
  const followNow = (newLine = false) => {
    // Never under the shopper's finger: where they let go decides (`judgeFollowing`).
    if (!following.current || shopperScrolling.current) return;
    if (Date.now() < holdUntil.current) {
      if (newLine) heldLine.current = true;
      return;
    }
    list.current?.scrollToEnd({ animated: !reduceMotion });
  };
  const followNowRef = useRef(followNow);
  followNowRef.current = followNow;
  const judgeFollowing = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    const window = Math.max(FOLLOW_SLACK, FOLLOW_WITHIN * layoutMeasurement.height);
    following.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - window;
  };
  /** The shopper let go (a drag, or its fling, at rest): judged there, and caught up if they're at the foot. */
  const shopperLetGo = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    judgeFollowing(event);
    shopperScrolling.current = false;
    followNow();
  };

  // The line asked for (the pinned comment, tapped): into the middle of the pane, outlined for a moment.
  const [outlinedId, setOutlinedId] = useState<string | null>(null);
  const linesRef = useRef(lines);
  linesRef.current = lines;
  useEffect(() => {
    if (!showComment) return;
    const all = linesRef.current;
    let at = all.findIndex((line) => line.id === showComment.id);
    if (at < 0) {
      const words = showComment.text.trim();
      for (let i = all.length - 1; i >= 0 && at < 0; i -= 1) if (all[i].text.trim() === words) at = i;
    }
    if (at < 0) return;
    // Not the shopper's drag, so the chat still follows; a line said while this one is shown waits for it.
    holdUntil.current = Date.now() + OUTLINE_MS;
    list.current?.scrollToIndex({ index: at, animated: !reduceMotion, viewPosition: 0.5 });
    setOutlinedId(all[at].id);
    const clear = setTimeout(() => {
      setOutlinedId(null);
      holdUntil.current = 0;
      if (heldLine.current) {
        heldLine.current = false;
        followNowRef.current();
      }
    }, OUTLINE_MS);
    return () => clearTimeout(clear);
  }, [showComment?.at, reduceMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new line (and, at the SDK's 300, the oldest gone with it): the chat follows unless the shopper
  // has scrolled up. The shopper's own comment always brings it back down: they just sent it.
  const newest = lines[lines.length - 1];
  const newestId = newest?.id ?? null;
  const newestOwnId = newest?.isOwn ? newest.id : null;
  useEffect(() => {
    if (newestOwnId) following.current = true;
  }, [newestOwnId]);
  useEffect(() => {
    if (!newestId) return;
    // A frame on, once the list has laid the line out.
    const frame = requestAnimationFrame(() => followNowRef.current(true));
    return () => cancelAnimationFrame(frame);
  }, [newestId]);

  const host = textOr(hostName, DEFAULTS.hostName);
  const unnamed = textOr(unnamedLabel, DEFAULTS.unnamedLabel);
  const tags = { HOST: textOr(hostTag, DEFAULTS.hostTag), MODERATOR: textOr(moderatorTag, DEFAULTS.moderatorTag) } as Record<string, string>;
  const you = textOr(ownLabel, DEFAULTS.ownLabel);
  const reply = textOr(replyLabel, DEFAULTS.replyLabel);
  const openLinkWords = textOr(openLinkLabel, DEFAULTS.openLinkLabel);
  const staffTagsShown = showStaffTags === true;
  const photosShown = showPhotos !== false;
  const accents = showBidAccents !== false;
  // On unless the PM turned them off.
  const cardsShown = showLinkCards !== false;
  // An unknown value (a bad publish) keeps the default: the shopper's own lines on the right.
  const rightSideBelongsTo = rightSide === "staff" || rightSide === "none" ? rightSide : "own";
  const wordsColor = getThemeValue(textColor, LOOK.onSeeThrough);
  const look = {
    bubble: getThemeValue(bubbleColor, LOOK.seeThrough),
    ownBubble: getThemeValue(ownBubbleColor, LOOK.seeThrough),
    // Everyone's colour unless the PM gave the host and moderators their own.
    staffBubble: getThemeValue(staffBubbleColor, getThemeValue(bubbleColor, LOOK.seeThrough)),
    author: getThemeValue(authorColor, LOOK.onSeeThrough),
    words: wordsColor,
    link: getThemeValue(linkColor, LOOK.link),
    staff: getThemeValue(staffColor, STAFF_GOLD),
    staffTagText: getThemeValue(staffTagTextColor, "colors.onBackground"),
    bid: getThemeValue(bidColor, BID_GREEN),
    card: getThemeValue(linkCardColor, CARD_LOOK.fill),
    // The card's words: the comments' own unless the PM gave the card its own (a pair with its fill, rule 17).
    cardWords: getThemeValue(linkCardTextColor, wordsColor),
    cardSoldOut: getThemeValue(linkCardSoldOutColor, CARD_LOOK.soldOut),
    // 14 on 19, the name bold.
    authorText: text("body", { size: 14, weight: "700", lineHeight: 19 }, authorTypography),
    wordsText: text("body", { size: 14, lineHeight: 19 }, textTypography),
    tagText: text("body", { size: 10, weight: "700", lineHeight: 13 }),
  };

  // A new function each render, and handed to the list as `extraData` too, so a new look or new words
  // redraw the lines on screen. Only the few lines near the pane are drawn, so that stays cheap.
  const renderLine: ListRenderItem<LiveComment> = ({ item: comment }) => {
    const name = nameOf(comment, host, unnamed);
    // A screen reader hears who is the host whether or not the tag is drawn.
    const tag = tags[comment.source] ?? null;
    const tagShown = staffTagsShown ? tag : null;
    const fromStaff = !comment.isOwn && (comment.source === "HOST" || comment.source === "MODERATOR");
    const onTheRight = rightSideBelongsTo === "own" ? comment.isOwn : rightSideBelongsTo === "staff" ? fromStaff : false;
    const bubbleFill = comment.isOwn ? look.ownBubble : fromStaff ? look.staffBubble : look.bubble;
    const words = comment.tipAmount ? `${comment.text} · ${comment.tipAmount}` : comment.text;
    const line = accents ? classifyComment(comment.text) : PLAIN_LINE;
    const canReply = !!onPressName && !comment.isOwn;
    const replyWords = reply.replace("{name}", name);
    const replyToAuthor = canReply ? () => onPressName(name) : undefined;
    // Only the host's and moderators' links open (`fromStaff`, ENG-656); a shopper's and a tip's are words.
    const segments = onOpenLink && fromStaff && line.kind === "plain" ? linksIn(comment.text) : null;
    const linkUrls = segments ? segments.flatMap((segment) => (segment.url ? [segment.url] : [])) : [];
    // A card under the line, the host's and moderators' only, as their links are.
    const card = cardsShown && fromStaff ? cardFor(comment, linkCards) : null;
    const cardUrl = card ? (card.kind === "store" ? card.card.url : card.url) : null;
    const cardOpens = !!onOpenLink && !!cardUrl && OPENS.test(cardUrl);
    if (cardOpens && cardUrl && !linkUrls.includes(cardUrl)) linkUrls.push(cardUrl);
    // With a card under it, a tappable link's own words go: the card says more, and opens the same page.
    const shownSegments = segments && card ? segments.filter((segment) => !segment.url) : segments;
    const segmentWords = shownSegments ? shownSegments.map((segment) => segment.text).join("").trim() : "";
    const actions = [
      ...(canReply ? [{ name: "activate", label: replyWords }] : []),
      ...linkUrls.map((url, at) => ({ name: `openLink${at}`, label: openLinkWords.replace("{link}", displayHost(url)) })),
    ];
    const onAction = (event: AccessibilityActionEvent) => {
      const action = event.nativeEvent.actionName;
      if (action === "activate") replyToAuthor?.();
      else if (action.startsWith("openLink")) {
        const url = linkUrls[Number(action.slice("openLink".length))];
        if (url) onOpenLink?.(url);
      }
    };
    return (
      <View style={[styles.cell, onTheRight ? styles.rightCell : null]}>
        <View style={[styles.lineRow, onTheRight ? styles.lineRowRight : null]}>
        {/* The author's photo or initial: decoration, the line's label already says who. */}
        {photosShown ? <CommentAvatar url={avatarOf(comment)} name={name} /> : null}
        {/* One element for a screen reader: who said what. Replying is its action, and so is opening each
            of a host's or moderator's links, so neither the name nor a link is a second control inside it. */}
        <View
          accessible
          accessibilityLabel={`${comment.isOwn ? you : name}${tag ? `, ${tag}` : ""}: ${words}`}
          accessibilityHint={canReply ? replyWords : undefined}
          accessibilityActions={actions.length ? actions : undefined}
          onAccessibilityAction={actions.length ? onAction : undefined}
          style={[styles.bubble, card ? styles.bubbleWithCard : null, { backgroundColor: bubbleFill }, comment.id === outlinedId ? styles.outlined : null]}
        >
          <View style={styles.authorRow}>
            <Text
              allowFontScaling={fontScaling}
              onPress={replyToAuthor}
              suppressHighlighting
              numberOfLines={1}
              style={[styles.author, { color: tagShown ? look.staff : look.author }, look.authorText]}
            >
              {name}
            </Text>
            {tagShown ? (
              <View style={[styles.tag, { backgroundColor: look.staff }]}>
                <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.staffTagText }, look.tagText]}>
                  {tagShown}
                </Text>
              </View>
            ) : null}
          </View>
          {/* An auction's bid and winner lines in the bidding green (DEL-3012). */}
          {line.kind === "winner" ? (
            <Text allowFontScaling={fontScaling} style={[{ color: look.bid }, look.wordsText]}>
              {words}
            </Text>
          ) : line.kind === "bid" ? (
            <Text allowFontScaling={fontScaling} style={[{ color: look.words }, look.wordsText]}>
              {line.label}
              <Text allowFontScaling={fontScaling} style={{ color: look.bid }}>
                {line.amount}
              </Text>
              {comment.tipAmount ? ` · ${comment.tipAmount}` : ""}
            </Text>
          ) : shownSegments ? (
            // A host's or moderator's line with links: each light blue and underlined, a tap opens it.
            // Nothing when the line was only the link its card now shows.
            segmentWords ? (
              <Text allowFontScaling={fontScaling} style={[{ color: look.words }, look.wordsText]}>
                {shownSegments.map(({ text: piece, url }, at) =>
                  url ? (
                    <Text key={at} allowFontScaling={fontScaling} onPress={() => onOpenLink?.(url)} style={[styles.link, { color: look.link }]}>
                      {piece}
                    </Text>
                  ) : card && at === 0 ? (
                    // The link before these words has gone: so has the space after it.
                    piece.replace(/^\s+/, "")
                  ) : (
                    piece
                  ),
                )}
              </Text>
            ) : null
          ) : (
            <Text allowFontScaling={fontScaling} style={[{ color: look.words }, look.wordsText]}>
              {words}
            </Text>
          )}
          {card ? (
            // A finger opens it; a screen reader has it among the line's actions, so it isn't a control
            // inside the line.
            <Pressable
              testID={`link-card-${comment.id}`}
              accessible={false}
              disabled={!cardOpens}
              onPress={() => (cardUrl ? onOpenLink?.(cardUrl) : undefined)}
              style={({ pressed }) => [styles.card, { backgroundColor: look.card }, pressed && styles.pressed]}
            >
              {cardImage(card) ? (
                <Image source={{ uri: cardImage(card) as string }} resizeMode="cover" style={[styles.cardImage, { backgroundColor: withAlpha(look.cardWords, 0.12) }]} transition={0} />
              ) : null}
              <View style={styles.cardWords}>
                <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: look.cardWords }, text("body", { size: 13, weight: "600", lineHeight: 17 })]}>
                  {card.kind === "store" ? card.card.title : textOr(card.title, textOr(linkTitleLabel, DEFAULTS.linkTitleLabel))}
                </Text>
                {card.kind === "store" ? (
                  <>
                    {captionOf(card.card, textOr(collectionLabel, DEFAULTS.collectionLabel)) ? (
                      <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.cardWords }, text("body", { size: 12, weight: "600" })]}>
                        {captionOf(card.card, textOr(collectionLabel, DEFAULTS.collectionLabel))}
                      </Text>
                    ) : null}
                    {card.card.available === false ? (
                      <Text allowFontScaling={fontScaling} style={[{ color: look.cardSoldOut }, text("body", { size: 11, weight: "700" })]}>
                        {textOr(soldOutLabel, DEFAULTS.soldOutLabel)}
                      </Text>
                    ) : null}
                  </>
                ) : (
                  <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: withAlpha(look.cardWords, 0.65) }, text("body", { size: 11 })]}>
                    {displayHost(card.url)}
                  </Text>
                )}
              </View>
            </Pressable>
          ) : null}
        </View>
        </View>
      </View>
    );
  };

  const paneShown = visible && !hidden && lines.length > 0;
  // A pane brought back (Show Comments, the show back on air, the first line) starts at the foot: following.
  useEffect(() => {
    if (!paneShown) return;
    following.current = true;
    shopperScrolling.current = false;
    dragEndedAt.current = 0;
  }, [paneShown]);
  if (!visible) return null;
  // Nothing to hide over an empty pane; once put away, the button stays to bring it back.
  const toggleShown = showToggle !== false && (lines.length > 0 || hidden);
  if (!paneShown && !toggleShown) return null;

  const maxHeight = Math.round((screenHeight * clamp(maxHeightPercent, 10, 40, DEFAULTS.maxHeightPercent)) / 100);
  // As tall as the lines (a guess until they are measured), up to the cap: the list needs a height to
  // know what to draw, and a pane of three lines mustn't take a quarter of the screen.
  const paneHeight = Math.min(maxHeight, contentHeight ?? lines.length * ROW_GUESS);
  const toggleInk = getThemeValue(toggleTextColor, LOOK.onSeeThrough);
  const toggleWords = hidden ? textOr(showLabel, DEFAULTS.showLabel) : textOr(hideLabel, DEFAULTS.hideLabel);

  return (
    <View pointerEvents="box-none" style={[styles.root, spacingStyle(spacing, SPACING)]}>
      {paneShown ? (
        <View style={{ height: paneHeight }}>
          <FlashList
            ref={list}
            data={lines}
            keyExtractor={(comment) => comment.id}
            renderItem={renderLine}
            extraData={renderLine}
            showsVerticalScrollIndicator={false}
            // A size of nothing (before any line is laid out) is no measure: it would close the pane.
            // Grown (a line laid out, or measured taller than guessed): the chat follows to the new foot.
            onContentSizeChange={(_width, height) => {
              if (height > 0) setContentHeight(height);
              followNow();
            }}
            // Only the shopper's own scrolling says whether the chat follows (SUP-975), judged where
            // their drag, or the fling after it, comes to rest; the list's own scrolls never do.
            onScrollBeginDrag={() => {
              shopperScrolling.current = true;
              dragEndedAt.current = 0;
            }}
            onScrollEndDrag={(event) => {
              dragEndedAt.current = Date.now();
              shopperLetGo(event);
            }}
            // A fling is the shopper's only if it starts as their drag ends; a scroll the list asked for
            // (which Android may report with momentum events too) never is.
            onMomentumScrollBegin={() => {
              if (dragEndedAt.current && Date.now() - dragEndedAt.current < FLING_AFTER_DRAG_MS) shopperScrolling.current = true;
              dragEndedAt.current = 0;
            }}
            onMomentumScrollEnd={(event) => {
              if (shopperScrolling.current) shopperLetGo(event);
            }}
            // Kept where the shopper is reading when the oldest line goes; the follow is the tile's own.
            maintainVisibleContentPosition={{ startRenderingFromBottom: true }}
          />
        </View>
      ) : null}
      {toggleShown ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={toggleWords}
          accessibilityState={{ expanded: !hidden }}
          hitSlop={TOGGLE_REACH}
          onPress={onToggleHidden}
          style={({ pressed }) => [styles.toggle, { backgroundColor: getThemeValue(toggleColor, LOOK.seeThrough) }, pressed && styles.pressed]}
        >
          <Ionicons name={hidden ? "chevron-up" : "chevron-down"} size={15} color={toggleInk} />
          <Text allowFontScaling={fontScaling} style={[{ color: toggleInk }, text("body", { size: 13, weight: "600" })]}>
            {toggleWords}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // 6 between the chat and its button.
  root: { gap: 6 },
  // FlashList places each line itself: the space between lines (6) is the cell's padding.
  cell: { paddingVertical: 3, alignItems: "flex-start" },
  rightCell: { alignItems: "flex-end" },
  // The photo and the bubble side by side, the photo level with the name; the right side's mirrored.
  // Full width, so the bubble's 60% is still of the chat's width.
  lineRow: { width: "100%", flexDirection: "row", alignItems: "flex-start", gap: 6 },
  lineRowRight: { flexDirection: "row-reverse" },
  avatar: { width: 28, height: 28, borderRadius: 14, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  avatarPhoto: { width: 28, height: 28 },
  avatarInitial: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  // The bubble: at most 60% of the width; 82% with a card, which needs a photo beside two lines.
  bubble: { maxWidth: "60%", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  bubbleWithCard: { maxWidth: "82%" },
  /** The line the pinned comment's tap brought into view, for a moment. */
  outlined: { borderWidth: 1, borderColor: "#FFFFFF" },
  authorRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  author: { flexShrink: 1 },
  tag: { borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  // The card under a link: at least 210 wide, so a short line above doesn't squeeze its title away.
  card: { minWidth: 210, marginTop: 6, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 8, padding: 6, overflow: "hidden" },
  cardImage: { width: 44, height: 44, borderRadius: 6 },
  cardWords: { flex: 1, gap: 2 },
  toggle: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 6 },
  pressed: { opacity: 0.7 },
  // A link the host or a moderator put in the chat: its own colour (`linkColor`), underlined.
  link: { textDecorationLine: "underline" },
});
