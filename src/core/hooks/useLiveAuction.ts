import { useFocusEffect, useIsFocused, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { lotStateFor, useAuctionBidGate, useLiveSession, useLiveShow, type BidResult } from "@tiledev/sdk-apptile-live-selling";
import { formatMoney, useCustomer, useSignIn, type Product } from "@tiledev/sdk-shopify";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LiveAuctionLot, LiveAuctionRound, LiveAuctionWinner, LiveBidRefusal, LiveBidStep } from "@/components/modules";
import { APP_NAME } from "@/config";
import { showLinkOf, type ShowLink } from "@/core/utils/linkLots";

type LiveRoute = RouteProp<{ Live: { streamId?: string } | undefined }, "Live">;

/** What the Live screen hands the auction. */
export interface LiveAuctionScreen {
  /**
   * Opens Items You Won over the show, as the header's cart does on an auction show (`useLivePage`'s
   * `header.onCart`, which shrinks a show on air into the bubble first): the unpaid-wins sheet's
   * "Checkout now".
   */
  openItemsYouWon: () => void;
}

/**
 * Why a sent bid "didn't go through", in the bar's words (decided 2026-10-06, Head of Engineering): no
 * moderator was known for the round (L3), or the room's send failed. The SDK's other reasons never reach
 * a shopper here: the gate sends only for a signed-in bidder (`signedOut`) and only while this show's
 * round is open (`noShow`). `noAmount` (a bid of 0, on a lot the host gave no starting bid, before the
 * first bid) has no words yet.
 */
const DIDNT_GO_THROUGH: ReadonlySet<string> = new Set(["noModerator", "sendFailed"]);

/** Money in the lot's currency, for a tile that shows it as words. */
const moneyIn = (currencyCode: string) => (amount: number) => formatMoney({ amount: String(amount), currencyCode });

/**
 * The Live screen's auction (phase 4 of the "Live player plan": bidding; docs/ARCHITECTURE.md "Live
 * auctions today"), so the screen stays plain tiles. The SDK's session never ticks: it gives when the
 * round closes (`auction.closesAt`, on the phone's clock), and the bid bar and the final countdown
 * count down to it themselves (the SDK's `useAuctionCountdown`), so the screen is never drawn on the
 * round's clock.
 *
 * - **The SDK does the auction** (sdk-apptile-live-selling 0.9.0): the round, the leader, the clock,
 *   the hammer and whether it is the shopper's (`session.auction`, `lastWin.isYou`), the bid itself
 *   (`actions.placeBid`), and everything in front of a bid (`useAuctionBidGate`: signed in, nothing
 *   unpaid from another show, the rules accepted once per phone, a variant chosen once a round; since
 *   "SDK move 8" also the rules below). Nothing here repeats them.
 * - **The bid gate's sheets are the bid bar's** (decided, Head of Engineering): `step` tells
 *   `LiveBidBar01` which one to show. Signing in is sdk-shopify's `useSignIn` (Shopify's sheet or the
 *   Sign In page), as bidding needs a Shopify sign-in (the win is written to the customer).
 * - **Back to the bid after signing in** (decided, Head of Engineering; the gate's `startSignIn`): the
 *   bid waits; once the shopper is a bidder, and if bidding on that lot is still open, it goes through
 *   the gate again (unpaid wins, read fresh first, then the rules, the variant). Dropped when bidding on
 *   the lot closes, when the shopper asks for another bid, or when this screen is back on show still
 *   signed out (the Sign In page closed). Shopify's own sign-in sheet doesn't leave the screen: closed
 *   without signing in, the bid waits until bidding on its lot closes. Signed in with the customer
 *   still loading, no sign-in opens: the bid waits for them (`signInLoading`).
 * - **A bid goes out at the amount the shopper saw** (the gate's `atAmountShown`): the slide's "Bid
 *   $25.00", or the amount typed. The last look before it goes: the round still open with time on the
 *   clock, at most the host's ceiling, at least the next bid. If the room moved past it (a sheet was
 *   open meanwhile), it isn't sent and the bar says so (`refusal`), rather than going out at a price
 *   nobody showed. After a bid goes the bar takes no other for 1.2 s (`bidOnItsWay`). The SDK sends
 *   nothing when it knows no moderator for the round (L3), and a send can fail: `placeBid` says so
 *   (`{ sent: false }`), and the bar says "Your bid didn't go through — try again" in the place of the
 *   outbid line, and takes a bid again at once (decided 2026-10-06, Head of Engineering: "Bid didn't go
 *   through"). The bar's line goes with the next bid or the round.
 * - **The winner is told** (`win`, `LiveAuctionWin01`): everyone sees who won; the shopper sees "You"
 *   when they held the highest bid as the round closed and the winning bid is theirs (the SDK's
 *   `lastWin.isYou`). The room sends only the winner's name, not who they are (the README's backend
 *   ask). The SDK hands out no name as an email. The win itself reaches the cart's Items You Won from
 *   the server; that page reads it each time it opens.
 * - **The lots** for the Shop button's sheet and the card (the SDK's `lotStateFor`): open (the round is
 *   on it), closed (won: on the show's record, or seen here), else upcoming. A link the host added
 *   (2026-10-19, `showLinkOf`) sits among them with its price and no state, and a featured link has no
 *   round on the card: it is opened, never bid on (`useLiveShop` opens it).
 * - **Nothing shows** until the session holds this show's record (`useLiveShow`; never a rehearsal the
 *   shopper can't see, the SDK's `hiddenShows`), or on a show that isn't an auction. The web preview's
 *   session is always "ended": nothing draws there.
 */
export function useLiveAuction({ openItemsYouWon }: LiveAuctionScreen) {
  const streamId = useRoute<LiveRoute>().params?.streamId ?? "";
  const isFocused = useIsFocused();
  const session = useLiveSession<Product>();
  const { placeBid, dismissAuctionWin } = session.actions;
  const customer = useCustomer();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const signIn = useSignIn({ onOpenSignInPage: (method) => nav.navigate("SignIn", { method }) });
  const { auction } = session;

  // ─── Which show ────────────────────────────────────────────────────────────────────────────────
  // The session's record once it is this show's: right after the pin it can still hold the last show's.
  const { show, onAir, capabilities } = useLiveShow(streamId);
  const isAuction = !!show && capabilities.canBid;
  const roundOpen = isAuction && onAir && auction.biddingOpen;

  // ─── Who is bidding ────────────────────────────────────────────────────────────────────────────
  // The app's bidder (AppLiveSellingProvider's `identity.bidderId`): a Shopify sign-in with the customer loaded.
  const isBidder = !!customer.loggedIn && customer.sessionKind === "shopify" && !!customer.customer?.id;
  // Signed in, the customer still loading (or the stored sign-in still being read): not someone to send to sign-in.
  const bidderLoading = !isBidder && (!!customer.restoring || (!!customer.loggedIn && customer.sessionKind === "shopify"));

  // ─── The lot under the hammer ──────────────────────────────────────────────────────────────────
  // The lot the host opened the round on, which may lead the featured product (old Amore's).
  const lot = useMemo(() => {
    if (!auction.storeProductId) return session.activeProduct;
    return session.products.find((product) => product.storeProductId === auction.storeProductId) ?? session.activeProduct;
  }, [auction.storeProductId, session.products, session.activeProduct]);
  const lotProduct = lot?.raw ?? null;
  const currencyCode = lot?.currencyCode ?? session.products[0]?.currencyCode ?? "USD";
  const money = useMemo(() => moneyIn(currencyCode), [currencyCode]);

  // ─── A bid that didn't go through ──────────────────────────────────────────────────────────────
  /** The bar's one line about the last bid: the gate's refusal (outbid, over the ceiling), or a bid that didn't go through. */
  const [barMessage, setBarMessage] = useState<LiveBidRefusal | null>(null);
  /** The last bid sent didn't go through: the bar takes another at once, rather than after its 1.2 s. */
  const [lastBidFailed, setLastBidFailed] = useState(false);
  const messagesSoFar = useRef(0);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  /** The SDK's bid, and what it answered: a bid that didn't go through is said on the bar. */
  const placeBidAndSay = useCallback(
    async (options?: { amount?: number; variantId?: string | null }): Promise<BidResult> => {
      setLastBidFailed(false);
      const result = await placeBid(options);
      if (mounted.current && !result.sent && DIDNT_GO_THROUGH.has(result.reason)) {
        messagesSoFar.current += 1;
        setBarMessage({ id: messagesSoFar.current, reason: "notSent", amount: options?.amount ?? 0 });
        setLastBidFailed(true);
      }
      return result;
    },
    [placeBid],
  );

  // ─── The bid gate (the SDK's) ──────────────────────────────────────────────────────────────────
  const gate = useAuctionBidGate({
    streamingId: show?.streamingId ?? null,
    isLoggedIn: isBidder,
    biddingOpen: roundOpen,
    variantCount: lot?.variants.length ?? 0,
    placeBid: placeBidAndSay,
    atAmountShown: true,
    round: auction,
    startSignIn: signIn.start,
    signInLoading: bidderLoading,
    screenOnShow: isFocused,
  });
  const { dismiss, refreshUnpaidWins, requestBid } = gate;

  // The gate's refusals take the bar's line as they come.
  const gateRefusal = gate.refusal;
  useEffect(() => {
    if (!gateRefusal) return;
    messagesSoFar.current += 1;
    setBarMessage({ ...gateRefusal, id: messagesSoFar.current });
  }, [gateRefusal]);
  // The line goes with the next bid, and with the round (closed, or another lot's).
  const bid = useCallback(
    (amount: number) => {
      setBarMessage(null);
      requestBid(amount);
    },
    [requestBid],
  );
  useEffect(() => {
    setBarMessage(null);
    setLastBidFailed(false);
  }, [roundOpen, auction.storeProductId]);

  // Unpaid wins are read again each time the screen comes back (the shopper may have just paid them).
  useFocusEffect(
    useCallback(() => {
      refreshUnpaidWins();
    }, [refreshUnpaidWins]),
  );

  // The gate signs the shopper in itself (`startSignIn`), so it never stops at "signIn".
  const step: LiveBidStep | null = gate.blocker === "signIn" ? null : gate.blocker;
  const seeWins = useCallback(() => {
    dismiss();
    openItemsYouWon();
  }, [dismiss, openItemsYouWon]);

  // ─── The bidding war, once a round ─────────────────────────────────────────────────────────────
  const [warAnnounced, setWarAnnounced] = useState(false);
  useEffect(() => {
    if (!auction.biddingOpen) setWarAnnounced(false);
  }, [auction.biddingOpen]);

  // ─── The hammer ────────────────────────────────────────────────────────────────────────────────
  const lastWin = auction.lastWin;
  const winner = useMemo<LiveAuctionWinner | null>(() => {
    if (!lastWin || !isAuction) return null;
    return {
      key: `${lastWin.storeProductId ?? ""}|${lastWin.userName}|${lastWin.winningBid}`,
      name: lastWin.userName,
      amount: money(lastWin.winningBid),
      isYou: lastWin.isYou,
    };
  }, [lastWin, isAuction, money]);

  // ─── The lots and the featured lot's round ─────────────────────────────────────────────────────
  const { biddingOpen, storeProductId: roundLotId, wonLotIds } = auction;
  const stateOf = useCallback(
    (storeProductId: string): LiveAuctionLot["state"] => lotStateFor(storeProductId, { biddingOpen, storeProductId: roundLotId, wonLotIds }, show),
    [biddingOpen, roundLotId, wonLotIds, show],
  );
  const lots = useMemo<(LiveAuctionLot | ShowLink)[] | null>(() => {
    if (!isAuction) return null;
    return session.products.flatMap<LiveAuctionLot | ShowLink>((item) => {
      // A link the host added: opened, not bid on.
      if (!item.raw) return item.externalUrl ? [showLinkOf(item)] : [];
      // The lot's opening bid, joined onto the product from the record by the SDK.
      const startingBid = item.baseBidPrice ?? null;
      return [{ product: item.raw, startingBid: startingBid !== null ? money(startingBid) : null, state: stateOf(item.storeProductId) }];
    });
  }, [isAuction, session.products, money, stateOf]);
  const featured = session.activeProduct;
  const auctionRound = useMemo<LiveAuctionRound | null>(() => {
    // A featured link is never on the block.
    if (!isAuction || !featured || (!featured.raw && featured.externalUrl)) return null;
    const state = stateOf(featured.storeProductId);
    const onThisLot = state === "open";
    return {
      state,
      highestBid: onThisLot && auction.highestBid > 0 ? money(auction.highestBid) : null,
      leaderName: onThisLot ? auction.leaderName || null : null,
      leaderIsYou: onThisLot && auction.isLeading,
    };
  }, [isAuction, featured, stateOf, auction.highestBid, auction.leaderName, auction.isLeading, money]);

  return {
    bidBar: {
      visible: roundOpen,
      currencyCode,
      highestBid: auction.highestBid,
      nextBid: auction.nextBid,
      closesAt: auction.closesAt,
      extended: auction.extended,
      extendedSeconds: Math.round(auction.extendedBiddingMs / 1000),
      isLeading: auction.isLeading,
      bidCap: auction.bidCap,
      busy: gate.bidOnItsWay && !lastBidFailed,
      step: roundOpen ? step : null,
      // The store's name in the bidding rules (old Amore's took the host's, which can be a person's).
      shopName: APP_NAME,
      lotProduct,
      refusal: barMessage,
      onBid: bid,
      onAcceptTerms: gate.acceptTerms,
      onChooseVariant: gate.chooseVariant,
      onCloseStep: dismiss,
      onSeeWins: seeWins,
    },
    finalCountdown: { visible: roundOpen, closesAt: auction.closesAt },
    biddingWar: {
      active: roundOpen && auction.extended && !warAnnounced,
      onDone: () => setWarAnnounced(true),
    },
    win: { winner, onDone: dismissAuctionWin },
    /** The auction part of the featured card (`LiveProductCard01`); `useLiveShop` gives the rest. */
    productCard: { auctionRound },
    /** The auction part of the Shop button (`LiveShopButton01`): its sheet lists the lots. */
    shopButton: { lots },
  };
}
