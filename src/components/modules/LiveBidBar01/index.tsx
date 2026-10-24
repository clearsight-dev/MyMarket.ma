import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { formatMoney, type Product } from "@tiledev/sdk-shopify";
import { useAuctionCountdown } from "@tiledev/sdk-apptile-live-selling";
import type { TBoolean, TColor, TSpacing, TText } from "@tiledev/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Image, PanResponder, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { BidSheets, type BidSheetLook, type BidSheetWords } from "./BidSheets";
import { FLAME_PICTURE } from "./flame";

/**
 * What stands between the shopper and the bid they asked for, in the order the SDK asks (its bid gate).
 * The account check (sdk-apptile-live-selling 0.16.0, every app): `blocked` (the store tagged the customer
 * BIDBLOCKED or APPBLOCKED), `checkingAccount` (their tags are being read; the bid goes once they clear) and
 * `accountUnknown` (not read in time; the bid was dropped). Drawn in the unpaid-wins sheet's look.
 */
export type LiveBidStep = "terms" | "unpaidWins" | "variant" | "blocked" | "checkingAccount" | "accountUnknown";

/**
 * A bid that didn't go, and why: the room moved past it or it is over the host's ceiling (the screen
 * didn't send it), or it was sent and didn't go through (`notSent`: no one to take it, or the send
 * failed; decided 2026-10-06, Head of Engineering).
 */
export interface LiveBidRefusal {
  /** A new number for each refusal, so the same reason twice shows twice. */
  id: number;
  reason: "outbid" | "overCap" | "notSent";
  /** The round's minimum now ("outbid"), the ceiling ("overCap"), or the bid itself ("notSent", not shown). */
  amount: number;
}

export interface LiveBidBar01Props {
  llPath?: string;
  /** A round is open on an auction show that is on air. Nothing renders otherwise. */
  visible?: boolean;
  /** The lot's currency ("USD"): every amount here is in it. */
  currencyCode?: string;
  /** The highest bid so far; 0 before the first. */
  highestBid?: number;
  /** The least the next bid can be: what the slide bids. */
  nextBid?: number;
  /** When bidding closes, on the phone's clock (like `Date.now()`). The bar counts down to it on its own. */
  closesAt?: number | null;
  /** A late bid pushed the deadline out: the bidding war. The clock says how much it added. */
  extended?: boolean;
  /** What a late bid adds to the clock, in seconds. */
  extendedSeconds?: number;
  /** The shopper holds the highest bid: nothing to bid against. */
  isLeading?: boolean;
  /** The most the host takes on this show; none for no ceiling. A bid of exactly the ceiling stands. */
  bidCap?: number | null;
  /** A bid just went out: the bar takes no other for a moment, without dimming. */
  busy?: boolean;
  /** The sheet the bid is waiting on, if any. */
  step?: LiveBidStep | null;
  /** The store's name, for `{shopName}` in the terms. */
  shopName?: string;
  /** The lot under the hammer, for choosing which variant the bid is for. */
  lotProduct?: Product | null;
  /** The last bid the screen didn't send: the bar says why. */
  refusal?: LiveBidRefusal | null;
  /** The shopper bids this much: the slide (the next bid) or the custom amount. */
  onBid?: (amount: number) => void;
  onAcceptTerms?: () => void;
  onChooseVariant?: (variantId: string) => void;
  /** A sheet closed without its step done: the bid it held is dropped. */
  onCloseStep?: () => void;
  /** "Checkout now" on the unpaid-wins sheet: the screen opens Items You Won. */
  onSeeWins?: () => void;

  highestBidLabel?: TText;
  /** Instead of an amount before the first bid, when `showStartingBidFirst` is off. */
  yetToBidLabel?: TText;
  customLabel?: TText;
  /** Before the amount on the slide ("Bid $25.00"). */
  bidLabel?: TText;
  leadingLabel?: TText;
  /** Where the slide was, once the next bid is over the ceiling. The ceiling follows. */
  capLabel?: TText;
  /** A bid the room moved past. The round's minimum now follows. */
  outbidLabel?: TText;
  /** A bid over the ceiling. The ceiling follows. */
  overCapLabel?: TText;
  /** A bid that didn't go through (sent, but no one took it, or the send failed). Nothing follows. */
  notSentLabel?: TText;
  customBidTitle?: TText;
  skipLabel?: TText;
  amountPlaceholder?: TText;
  /** The custom sheet's button while the shopper holds the highest bid. */
  customBidLeadingLabel?: TText;
  veryHighChanceLabel?: TText;
  goodChanceLabel?: TText;
  mediumChanceLabel?: TText;
  tooLowLabel?: TText;
  termsTitle?: TText;
  /** The bidding rules: paragraphs apart by an empty line, `**words**` in bold, `{shopName}` the store's name. */
  termsText?: TText;
  agreeLabel?: TText;
  unpaidWinsMessage?: TText;
  checkoutLabel?: TText;
  continueLabel?: TText;
  /** The account check's sheet: the store has stopped this customer bidding. */
  blockedMessage?: TText;
  /** The account check's sheet while it reads the customer's account; the bid goes once it clears. */
  checkingAccountMessage?: TText;
  /** The account check's sheet when the account couldn't be read in time: the bid didn't go. */
  accountUnknownMessage?: TText;
  variantTitle?: TText;
  variantSubtitle?: TText;
  /** Over each option's choices until one is chosen. `{option}` becomes the option's name, in lower case. */
  variantPromptLabel?: TText;
  confirmVariantLabel?: TText;
  unavailableLabel?: TText;
  /** For screen readers: the bid and the clock. `{highestBidLabel}`, `{amount}`, `{nextBid}` and `{timeLeft}` become their words. */
  infoAccessibilityLabel?: TText;
  /** For screen readers: the Custom button. `{amount}` becomes the next bid. */
  customAccessibilityLabel?: TText;
  /** For screen readers: the slide, which a double tap bids. `{amount}` becomes the next bid. */
  slideAccessibilityLabel?: TText;
  /** For screen readers: the sheets' close buttons. */
  closeLabel?: TText;
  /** For screen readers: the rules' ✕, which closes them without agreeing. */
  termsCloseLabel?: TText;
  /** The highest bid before the first, the slide's own amount: off says `yetToBidLabel` instead. */
  showStartingBidFirst?: TBoolean;
  /** The custom sheet's quick picks (the next bid plus 5, 20, 60 and 100). */
  showQuickBids?: TBoolean;

  /** The amount, the slide and the lead: the bidding green. Default: green, #00FF26. */
  accentColor?: TColor;
  /** The Custom button and the slide's track. Default: the theme's onBackground. */
  trackColor?: TColor;
  /**
   * The 1pt border round the Custom button and the track. Default: none, transparent (until
   * 2026-10-19 `trackColor`, the fill's field: a ring never takes a fill's, §6.2 rule 17).
   */
  outlineColor?: TColor;
  /** The words on the track and the Custom button. Default: the theme's background. */
  trackTextColor?: TColor;
  /** The words on the green slide. Default: near-black, #111111, which reads on the bidding green. */
  slideTextColor?: TColor;
  /** The clock's chip. Default: the theme's onBackground. */
  clockColor?: TColor;
  /** The clock's chip in a bidding war. Default: red, #FF5050. */
  biddingWarColor?: TColor;
  /** The clock's digits, on both its chips. Default: white, #FFFFFF. */
  clockTextColor?: TColor;
  /** The sheets' buttons and the chosen quick pick. Default: the theme's primary. */
  sheetButtonColor?: TColor;
  /** Default: the theme's onPrimary. */
  sheetButtonTextColor?: TColor;
  /** Padding and margin. Default: 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  // The words of the ui-kit's AuctionInfo01, AuctionBidBar01 and AuctionSheets01.
  highestBidLabel: "Highest Bid:",
  yetToBidLabel: "Yet to bid",
  customLabel: "Custom",
  bidLabel: "Bid",
  leadingLabel: "You are in the lead",
  capLabel: "Bidding capped at",
  outbidLabel: "Oops! Someone just outbid you — your bid must beat",
  overCapLabel: "Oops! You can't bid more than",
  // The Head of Engineering's (2026-10-06, "Bid didn't go through").
  notSentLabel: "Your bid didn't go through — try again",
  customBidTitle: "Place a Custom Bid",
  skipLabel: "Skip",
  amountPlaceholder: "Enter an amount",
  customBidLeadingLabel: "You are leading",
  veryHighChanceLabel: "Very high chance of winning",
  goodChanceLabel: "Good chance of winning",
  mediumChanceLabel: "Medium chance of winning",
  tooLowLabel: "Oops! Your bid must be at least the next bid",
  termsTitle: "Terms of Service (Bidding Rules)",
  termsText: [
    "By participating in any {shopName} Auction Event — including Live Shows, Online Auctions, and In-App Auctions — you agree to the following terms. All auction items are **final sale**. This policy protects the integrity of the bidding process and ensures a fair experience for all participants. Charity donations tied to auction events will be submitted following the completion of the event and are finalized once checkout is completed.",
    "Placing a bid on any {shopName} Auction item is a binding commitment to purchase and own that item. {shopName} is **not responsible** for any post-sale trading, gifting, or swapping of auction items between customers.",
    "In the rare event that an auction item arrives with a defect or is not as described, {shopName} will provide a complimentary repair or issue a refund. Quality concerns must be reported promptly and will be evaluated on a case-by-case basis.",
  ].join("\n\n"),
  agreeLabel: "Agree and Continue",
  unpaidWinsMessage: "Oops! It looks like you've forgotten to check out items from the previous auction",
  checkoutLabel: "Checkout now",
  continueLabel: "Continue watching",
  // Spark*l 33.2.0's words.
  blockedMessage: "Bidding is not available on this account due to a violation of the Auction Terms & Service Agreement.",
  checkingAccountMessage: "Checking your account…",
  accountUnknownMessage: "We couldn't check your account just now. Please try your bid again.",
  variantTitle: "Choose an option to bid on",
  variantSubtitle: "Your bid commits you to this one, so pick before you bid.",
  variantPromptLabel: "Select a {option}",
  confirmVariantLabel: "Confirm and bid",
  unavailableLabel: "That combination is unavailable",
  infoAccessibilityLabel: "{highestBidLabel} {amount}. Next bid {nextBid}. {timeLeft} left",
  customAccessibilityLabel: "Enter a custom bid of {amount} or more",
  slideAccessibilityLabel: "Slide to bid {amount}",
  closeLabel: "Close",
  termsCloseLabel: "Close without accepting",
};

/** The bidding green (`AUCTION_GREEN`, #00FF26): the amount, the slide, the lead. */
const BID_GREEN = "#00FF26";
/**
 * The words on the green slide ("You are in the lead"): near-black, as the green is a fixed colour, not the
 * theme's (ENG-974, 2026-10-23: the theme's onPrimary, white for Amore, didn't read on it).
 */
const ON_BID_GREEN = "#111111";
/** The clock's chip in a bidding war. */
const WAR_RED = "#FF5050";
/** Words over the video: white, and the label a little back. */
const ON_VIDEO = "#FFFFFF";
const ON_VIDEO_MUTED = "rgba(255,255,255,0.78)";

// The bar (AuctionBidBar01): 44 tall, the knob 70% of the track, three chevrons brightening rightwards.
const BAR_HEIGHT = 44;
const TRACK_PADDING = 3;
const CHEVRON_SIZE = 20;
const CHEVRON_OPACITIES = [0.33, 0.66, 1];
const LEAD_SWEEP_MS = 1000;
// The bidding-war flash (AuctionInfo01): "+30s" falls 30 onto the clock as it grows, and the clock beats three times.
const DROP_MS = 1000;
const PULSE_MS = 180;
const PULSE_COUNT = 3;
const DROP_FROM = -30;
/** How long a refused bid's words stay over the bar. */
const REFUSAL_SHOWN_MS = 4000;
/** The bar sits inside the screen's 12, with 12 of its own. */
const SPACING: TSpacing = { paddingLeft: 12, paddingRight: 12 };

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

/** Words from the Live Layer, or the default when they're empty or not words. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
const fill = (template: string, words: Record<string, string>) =>
  Object.entries(words).reduce((filled, [key, value]) => filled.split(`{${key}}`).join(value), template);
/** A number the screen passed, or the fallback when it isn't one. */
const numberOr = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

/** `00h : 00m : 09s`, rounded up (a round with 400 ms left still has a second), always every unit so the row never shifts. */
export function clockWords(msLeft: number): string {
  const total = Math.max(0, Math.ceil(msLeft / 1000));
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(total / 3600))}h : ${pad(Math.floor((total % 3600) / 60))}m : ${pad(total % 60)}s`;
}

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
 * The bid bar on an auction show (the ui-kit's auction panel: `AuctionInfo01` over `AuctionBidBar01`),
 * under the comment box while a round is open: the highest bid in green beside the clock, then the
 * Custom button beside the slide-to-bid track.
 *
 * - **A bid is a slide, never a tap:** the green knob carries "Bid $25.00" to the end of
 *   the track. A screen reader bids with a double tap on it.
 * - **The clock is the bar's own:** it counts down to `closesAt` (the SDK's `useAuctionCountdown`) and
 *   is drawn again only as its second changes, so the countdown never draws the screen. At zero the
 *   bar dims and takes no bid (the host has yet to close the round). In a bidding war the clock turns
 *   red with a "+" and the time a late bid added falls onto it.
 * - **Leading:** the track turns green, "You are in the lead", with the flame sweeping across.
 * - **At the host's ceiling** the knob gives way to "Bidding capped at $X"; Custom goes once no amount
 *   could beat the next bid and stay under it. A bid of exactly the ceiling stands.
 * - **The sheets are part of this tile** (§6.2 rule 13; decided, Head of Engineering): the custom bid
 *   with its quick picks, then whatever the bid waits on (`step`, the SDK's bid gate): the bidding
 *   rules, the unpaid-wins notice, the variant to bid on. Sign-in is the app's Sign In page, opened by
 *   the screen.
 * - A refused bid (the room moved past it, or it is over the ceiling) is said over the bar, and read out;
 *   so is a bid that didn't go through ("Your bid didn't go through — try again", the Head of
 *   Engineering's words). Each shows for 4 s, or until the screen takes it back (the next bid or round).
 * - The slide is checked again when the finger lifts (a clock that stopped
 *   mid-slide no longer bids), a quick pick over the ceiling isn't offered, an amount can't have more
 *   than two decimals, and the custom sheet takes no bid once the clock has stopped.
 */
export default function LiveBidBar01({
  visible = true,
  currencyCode = "USD",
  highestBid = 0,
  nextBid = 0,
  closesAt = null,
  extended = false,
  extendedSeconds = 30,
  isLeading = false,
  bidCap = null,
  busy = false,
  step = null,
  shopName = "",
  lotProduct = null,
  refusal = null,
  onBid,
  onAcceptTerms,
  onChooseVariant,
  onCloseStep,
  onSeeWins,
  highestBidLabel,
  yetToBidLabel,
  customLabel,
  bidLabel,
  leadingLabel,
  capLabel,
  outbidLabel,
  overCapLabel,
  notSentLabel,
  customBidTitle,
  skipLabel,
  amountPlaceholder,
  customBidLeadingLabel,
  veryHighChanceLabel,
  goodChanceLabel,
  mediumChanceLabel,
  tooLowLabel,
  termsTitle,
  termsText,
  agreeLabel,
  unpaidWinsMessage,
  checkoutLabel,
  continueLabel,
  blockedMessage,
  checkingAccountMessage,
  accountUnknownMessage,
  variantTitle,
  variantSubtitle,
  variantPromptLabel,
  confirmVariantLabel,
  unavailableLabel,
  infoAccessibilityLabel,
  customAccessibilityLabel,
  slideAccessibilityLabel,
  closeLabel,
  termsCloseLabel,
  showStartingBidFirst = true,
  showQuickBids = true,
  accentColor,
  trackColor,
  outlineColor,
  trackTextColor,
  slideTextColor,
  clockColor,
  biddingWarColor,
  clockTextColor,
  sheetButtonColor,
  sheetButtonTextColor,
  spacing,
}: LiveBidBar01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const reduceMotion = useReduceMotion();
  const msLeft = useAuctionCountdown(visible ? closesAt : null);
  const [customOpen, setCustomOpen] = useState(false);

  const next = Math.max(0, numberOr(nextBid, 0));
  const highest = Math.max(0, numberOr(highestBid, 0));
  const currency = typeof currencyCode === "string" && currencyCode ? currencyCode : "USD";
  const money = useCallback((value: number) => formatMoney({ amount: String(value), currencyCode: currency }), [currency]);
  const ceiling = typeof bidCap === "number" && Number.isFinite(bidCap) ? bidCap : null;
  const clockStopped = msLeft <= 0;
  // The slide bids the next bid itself, so it is over the ceiling only once the next bid is past it.
  const overCap = ceiling !== null && next > ceiling;
  // A custom bid is at least the next bid and at most the ceiling: only a next bid past the ceiling leaves no room.
  const noCustomRoom = ceiling !== null && next > ceiling;
  const locked = clockStopped || busy === true || overCap || isLeading === true;

  // ─── The bid on its way to the screen ─────────────────────────────────────────────────────────
  const latest = useRef({ onBid, next, locked });
  latest.current = { onBid, next, locked };
  const bidNow = useCallback(() => {
    if (latest.current.locked) return;
    latest.current.onBid?.(latest.current.next);
  }, []);

  // ─── The slide ─────────────────────────────────────────────────────────────────────────────────
  const [track, setTrack] = useState({ width: 0, height: 0 });
  const [knobWidth, setKnobWidth] = useState(0);
  const pan = useRef(new Animated.Value(0)).current;
  const travel = useRef(0);
  travel.current = Math.max(0, track.width - knobWidth - TRACK_PADDING * 2);
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: () => !latest.current.locked,
        onPanResponderMove: (_event, gesture) => pan.setValue(Math.max(0, Math.min(gesture.dx, travel.current))),
        onPanResponderRelease: (_event, gesture) => {
          // Checked again as the finger lifts: the clock may have stopped, or a bid gone out, mid-slide.
          // An unmeasured track (travel 0) never counts as a finished slide.
          if (!latest.current.locked && travel.current > 0 && gesture.dx >= travel.current) {
            pan.setValue(0);
            bidNow();
            return;
          }
          Animated.spring(pan, { toValue: 0, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () => Animated.spring(pan, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [pan, bidNow],
  );

  // ─── The lead's flame ──────────────────────────────────────────────────────────────────────────
  const sweep = useRef(new Animated.Value(0)).current;
  const flameSize = track.height > 0 ? Math.round(track.height * 1.3) : CHEVRON_SIZE;
  const sweepTo = Math.max(0, track.width - flameSize - TRACK_PADDING * 2);
  useEffect(() => {
    if (!isLeading || sweepTo <= 0) {
      sweep.setValue(0);
      return;
    }
    // Reduce motion: the flame is already across, and the words already there.
    if (reduceMotion) {
      sweep.setValue(sweepTo);
      return;
    }
    sweep.setValue(0);
    const animation = Animated.timing(sweep, { toValue: sweepTo, duration: LEAD_SWEEP_MS, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [isLeading, sweepTo, sweep, reduceMotion]);
  const sweepWidth = Math.max(1, track.width);
  const leadOpacity = sweep.interpolate({ inputRange: [0, sweepWidth * 0.4, sweepWidth * 0.6], outputRange: [0, 0.5, 1], extrapolate: "clamp" });
  const leadScale = leadOpacity.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });

  // ─── The bidding war ───────────────────────────────────────────────────────────────────────────
  const drop = useRef(new Animated.Value(0)).current;
  const beat = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!extended || reduceMotion) {
      drop.setValue(extended ? 1 : 0);
      beat.setValue(1);
      return;
    }
    drop.setValue(0);
    const run = Animated.parallel([
      Animated.timing(drop, { toValue: 1, duration: DROP_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.sequence(
        Array.from({ length: PULSE_COUNT }, () =>
          Animated.sequence([
            Animated.timing(beat, { toValue: 1.2, duration: PULSE_MS, useNativeDriver: true }),
            Animated.timing(beat, { toValue: 1, duration: PULSE_MS, useNativeDriver: true }),
          ]),
        ),
      ),
    ]);
    run.start();
    return () => run.stop();
  }, [extended, reduceMotion, drop, beat]);

  // ─── A refused bid ─────────────────────────────────────────────────────────────────────────────
  const [shownRefusal, setShownRefusal] = useState<LiveBidRefusal | null>(null);
  const refusalId = refusal?.id ?? null;
  useEffect(() => {
    // The screen took it back (the next bid, or the next round): it goes at once.
    if (!refusal || refusalId === null) {
      setShownRefusal(null);
      return;
    }
    setShownRefusal(refusal);
    const timer = setTimeout(() => setShownRefusal(null), REFUSAL_SHOWN_MS);
    return () => clearTimeout(timer);
    // Keyed on the refusal's number: the same refusal object drawn again isn't a new refusal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refusalId]);
  const refusalWords = !shownRefusal
    ? null
    : shownRefusal.reason === "notSent"
      ? wordsOr(notSentLabel, DEFAULTS.notSentLabel)
      : `${shownRefusal.reason === "overCap" ? wordsOr(overCapLabel, DEFAULTS.overCapLabel) : wordsOr(outbidLabel, DEFAULTS.outbidLabel)} ${money(shownRefusal.amount)}`;
  useEffect(() => {
    // iOS gives the alert role no meaning: say it.
    if (refusalWords && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(refusalWords);
  }, [refusalWords]);

  // The custom sheet closes with the round.
  useEffect(() => {
    if (!visible) setCustomOpen(false);
  }, [visible]);

  const sheetWords = useMemo<BidSheetWords>(
    () => ({
      customBidTitle: wordsOr(customBidTitle, DEFAULTS.customBidTitle),
      skipLabel: wordsOr(skipLabel, DEFAULTS.skipLabel),
      amountPlaceholder: wordsOr(amountPlaceholder, DEFAULTS.amountPlaceholder),
      bidLabel: wordsOr(bidLabel, DEFAULTS.bidLabel),
      customBidLeadingLabel: wordsOr(customBidLeadingLabel, DEFAULTS.customBidLeadingLabel),
      overCapLabel: wordsOr(overCapLabel, DEFAULTS.overCapLabel),
      outbidLabel: wordsOr(outbidLabel, DEFAULTS.outbidLabel),
      veryHighChanceLabel: wordsOr(veryHighChanceLabel, DEFAULTS.veryHighChanceLabel),
      goodChanceLabel: wordsOr(goodChanceLabel, DEFAULTS.goodChanceLabel),
      mediumChanceLabel: wordsOr(mediumChanceLabel, DEFAULTS.mediumChanceLabel),
      tooLowLabel: wordsOr(tooLowLabel, DEFAULTS.tooLowLabel),
      highestBidLabel: wordsOr(highestBidLabel, DEFAULTS.highestBidLabel),
      yetToBidLabel: wordsOr(yetToBidLabel, DEFAULTS.yetToBidLabel),
      termsTitle: wordsOr(termsTitle, DEFAULTS.termsTitle),
      termsText: fill(wordsOr(termsText, DEFAULTS.termsText), { shopName: typeof shopName === "string" ? shopName : "" }),
      agreeLabel: wordsOr(agreeLabel, DEFAULTS.agreeLabel),
      unpaidWinsMessage: wordsOr(unpaidWinsMessage, DEFAULTS.unpaidWinsMessage),
      checkoutLabel: wordsOr(checkoutLabel, DEFAULTS.checkoutLabel),
      continueLabel: wordsOr(continueLabel, DEFAULTS.continueLabel),
      blockedMessage: wordsOr(blockedMessage, DEFAULTS.blockedMessage),
      checkingAccountMessage: wordsOr(checkingAccountMessage, DEFAULTS.checkingAccountMessage),
      accountUnknownMessage: wordsOr(accountUnknownMessage, DEFAULTS.accountUnknownMessage),
      variantTitle: wordsOr(variantTitle, DEFAULTS.variantTitle),
      variantSubtitle: wordsOr(variantSubtitle, DEFAULTS.variantSubtitle),
      variantPromptLabel: wordsOr(variantPromptLabel, DEFAULTS.variantPromptLabel),
      confirmVariantLabel: wordsOr(confirmVariantLabel, DEFAULTS.confirmVariantLabel),
      unavailableLabel: wordsOr(unavailableLabel, DEFAULTS.unavailableLabel),
      closeLabel: wordsOr(closeLabel, DEFAULTS.closeLabel),
      termsCloseLabel: wordsOr(termsCloseLabel, DEFAULTS.termsCloseLabel),
    }),
    [customBidTitle, skipLabel, amountPlaceholder, bidLabel, customBidLeadingLabel, overCapLabel, outbidLabel, veryHighChanceLabel, goodChanceLabel,
      mediumChanceLabel, tooLowLabel, highestBidLabel, yetToBidLabel, termsTitle, termsText, shopName, agreeLabel, unpaidWinsMessage, checkoutLabel,
      continueLabel, blockedMessage, checkingAccountMessage, accountUnknownMessage, variantTitle, variantSubtitle, variantPromptLabel,
      confirmVariantLabel, unavailableLabel, closeLabel, termsCloseLabel],
  );
  const sheetLook: BidSheetLook = {
    button: getThemeValue(sheetButtonColor, "colors.primary"),
    buttonText: getThemeValue(sheetButtonTextColor, "colors.onPrimary"),
  };

  if (!visible) return null;

  const accent = getThemeValue(accentColor, BID_GREEN);
  const trackFill = getThemeValue(trackColor, "colors.onBackground");
  const onTrack = getThemeValue(trackTextColor, "colors.background");
  const onSlide = getThemeValue(slideTextColor, ON_BID_GREEN);
  const chipFill = extended ? getThemeValue(biddingWarColor, WAR_RED) : getThemeValue(clockColor, "colors.onBackground");
  const onChip = getThemeValue(clockTextColor, ON_VIDEO);
  const amountShown = highest > 0 ? money(highest) : showStartingBidFirst !== false && next > 0 ? money(next) : wordsOr(yetToBidLabel, DEFAULTS.yetToBidLabel);
  const nextShown = money(next);
  const clock = clockWords(msLeft);
  const added = Math.max(0, Math.round(numberOr(extendedSeconds, 30)));
  // The Custom button's and the track's fill and border: no border unless the PM outlines them (the fill
  // shows under it, as it did when the border took the fill's colour).
  const half = { backgroundColor: trackFill, borderColor: getThemeValue(outlineColor, "transparent") };
  const highestWords = wordsOr(highestBidLabel, DEFAULTS.highestBidLabel);

  return (
    <View pointerEvents="box-none" style={[styles.root, spacingStyle(spacing, SPACING)]}>
      {refusalWords ? (
        <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.refusal}>
          <Text allowFontScaling={fontScaling} style={[{ color: ON_VIDEO }, text("body", { size: 13, weight: "600" })]}>
            {refusalWords}
          </Text>
        </View>
      ) : null}

      {/* The highest bid and the clock (the ui-kit's AuctionInfo01, over the video). */}
      <View
        accessible
        accessibilityLabel={fill(wordsOr(infoAccessibilityLabel, DEFAULTS.infoAccessibilityLabel), {
          highestBidLabel: highestWords,
          amount: amountShown,
          nextBid: nextShown,
          timeLeft: clock,
        })}
        style={styles.info}
      >
        <View style={styles.bidGroup}>
          <Text allowFontScaling={fontScaling} style={[{ color: ON_VIDEO_MUTED }, text("body", { size: 13, weight: "500" })]}>
            {highestWords}
          </Text>
          <Text allowFontScaling={fontScaling} style={[{ color: accent }, text("body", { size: 15, weight: "700" })]}>
            {amountShown}
          </Text>
        </View>
        <Animated.View style={[styles.timerGroup, { transform: [{ scale: beat }] }]}>
          {extended ? <MaterialCommunityIcons name="timer-outline" size={18} color={ON_VIDEO} /> : null}
          {extended ? (
            // The seconds a late bid bought, landing on the clock.
            <Animated.View
              pointerEvents="none"
              style={[
                styles.added,
                {
                  opacity: drop,
                  transform: [
                    { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [DROP_FROM, 0] }) },
                    { scale: drop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) },
                  ],
                },
              ]}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: ON_VIDEO }, text("body", { size: 13, weight: "700" })]}>
                {`+${added}s`}
              </Text>
            </Animated.View>
          ) : null}
          <View style={[styles.chip, { backgroundColor: chipFill }]}>
            <Text allowFontScaling={fontScaling} style={[{ color: onChip }, text("body", { size: 13, weight: "600" })]}>
              {extended ? `+ ${clock}` : clock}
            </Text>
          </View>
        </Animated.View>
      </View>

      {/* Custom and the slide (the ui-kit's AuctionBidBar01). Dimmed only once the clock has stopped. */}
      <View style={[styles.bar, clockStopped && styles.dimmed]}>
        {!noCustomRoom ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={fill(wordsOr(customAccessibilityLabel, DEFAULTS.customAccessibilityLabel), { amount: nextShown })}
            accessibilityState={{ disabled: locked }}
            disabled={locked}
            onPress={() => setCustomOpen(true)}
            style={({ pressed }) => [styles.custom, half, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: onTrack }, text("body", { size: 15, weight: "600" })]}>
              {wordsOr(customLabel, DEFAULTS.customLabel)}
            </Text>
          </Pressable>
        ) : null}
        <View
          onLayout={(event) => setTrack({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
          style={[styles.track, noCustomRoom && styles.trackAlone, half]}
        >
          <View style={styles.trackClip}>
            {isLeading ? (
              <View style={[styles.lead, { backgroundColor: accent }]}>
                <Animated.View style={{ opacity: leadOpacity, transform: [{ scale: leadScale }] }}>
                  <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.centred, { color: onSlide }, text("body", { size: 15, weight: "600" })]}>
                    {wordsOr(leadingLabel, DEFAULTS.leadingLabel)}
                  </Text>
                </Animated.View>
              </View>
            ) : overCap ? (
              // Not green: green is the bar's "you can act" colour, and here there is nothing to do.
              <View style={styles.capPanel}>
                <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.centred, { color: onTrack }, text("body", { size: 15, weight: "600" })]}>
                  {`${wordsOr(capLabel, DEFAULTS.capLabel)} ${ceiling !== null ? money(ceiling) : ""}`}
                </Text>
              </View>
            ) : (
              <>
                <Animated.View
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={fill(wordsOr(slideAccessibilityLabel, DEFAULTS.slideAccessibilityLabel), { amount: nextShown })}
                  accessibilityState={{ disabled: locked }}
                  accessibilityActions={[{ name: "activate" }]}
                  onAccessibilityAction={(event) => {
                    if (event.nativeEvent.actionName === "activate") bidNow();
                  }}
                  onLayout={(event) => setKnobWidth(event.nativeEvent.layout.width)}
                  style={[styles.knob, { backgroundColor: accent, transform: [{ translateX: pan }] }]}
                  {...responder.panHandlers}
                >
                  <Text
                    allowFontScaling={fontScaling}
                    numberOfLines={1}
                    // On the web the words would take the drag and be selected instead.
                    style={[{ color: onSlide }, text("body", { size: 15, weight: "600" }), Platform.OS === "web" && styles.notSelectable]}
                  >
                    {`${wordsOr(bidLabel, DEFAULTS.bidLabel)} ${nextShown}`}
                  </Text>
                </Animated.View>
                <View pointerEvents="none" style={styles.chevrons}>
                  {CHEVRON_OPACITIES.map((opacity, index) => (
                    <Ionicons key={opacity} name="chevron-forward" size={CHEVRON_SIZE} color={accent} style={{ opacity, marginLeft: index > 0 ? -10 : 0 }} />
                  ))}
                </View>
              </>
            )}
          </View>
          {isLeading ? (
            // Bigger than the bar, spilling past its edges.
            <Animated.View
              pointerEvents="none"
              style={[
                styles.flame,
                { width: flameSize, height: flameSize, top: (track.height - TRACK_PADDING * 2 - flameSize) / 2, transform: [{ translateX: sweep }] },
              ]}
            >
              <Image source={{ uri: FLAME_PICTURE }} resizeMode="contain" style={styles.flamePicture} />
            </Animated.View>
          ) : null}
        </View>
      </View>

      <BidSheets
        customOpen={customOpen}
        step={step}
        reduceMotion={reduceMotion}
        nextBid={next}
        highestBid={highest}
        msLeft={msLeft}
        clock={clock}
        extended={extended === true}
        isLeading={isLeading === true}
        ceiling={ceiling}
        showStartingBidFirst={showStartingBidFirst !== false}
        showQuickBids={showQuickBids !== false}
        lotProduct={lotProduct}
        money={money}
        words={sheetWords}
        look={sheetLook}
        onCloseCustom={() => setCustomOpen(false)}
        onCustomBid={(amount) => onBid?.(amount)}
        onAcceptTerms={() => onAcceptTerms?.()}
        onChooseVariant={(variantId) => onChooseVariant?.(variantId)}
        onCloseStep={() => onCloseStep?.()}
        onSeeWins={() => onSeeWins?.()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // 10 between the clock's row and the bar.
  root: { gap: 10 },
  refusal: { alignSelf: "flex-start", marginHorizontal: 12, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: "rgba(0,0,0,0.6)" },
  // AuctionInfo01 over the video: inset 12 more than the bar, 4 above and below.
  info: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 4 },
  bidGroup: { flex: 1, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4 },
  timerGroup: { flexDirection: "row", alignItems: "center", gap: 6 },
  added: { position: "absolute", right: 0, paddingHorizontal: 8 },
  chip: { borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2 },
  // The bar (AuctionBidBar01).
  bar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12 },
  dimmed: { opacity: 0.5 },
  custom: { flex: 0.3, height: BAR_HEIGHT, alignItems: "center", justifyContent: "center", borderRadius: 9999, borderWidth: 1 },
  track: { flex: 0.7, height: BAR_HEIGHT, borderRadius: 9999, borderWidth: 1, padding: TRACK_PADDING },
  trackAlone: { flex: 1 },
  trackClip: { flex: 1, flexDirection: "row", borderRadius: 9999, overflow: "hidden" },
  knob: { width: "70%", alignSelf: "stretch", alignItems: "center", justifyContent: "center", borderRadius: 9999 },
  notSelectable: { userSelect: "none" },
  chevrons: { flexDirection: "row", alignItems: "center", marginLeft: 10 },
  lead: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", borderRadius: 9999 },
  capPanel: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  centred: { textAlign: "center" },
  flame: { position: "absolute", left: TRACK_PADDING },
  flamePicture: { width: "100%", height: "100%" },
  pressed: { opacity: 0.7 },
});
