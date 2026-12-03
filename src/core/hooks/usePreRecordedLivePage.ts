/**
 * Everything the Live screen wires for a pre-recorded show, in the shapes `useLivePage` and `useLiveShop`
 * give a Zego show's tiles, so the screen draws the same tiles either way (docs/pre-recorded-live.md).
 *
 * What differs from a Zego show:
 * - **The picture** is the app's own video (`usePreRecordedPlayback`), not the room's; the player tile
 *   draws it in the room's place. No bubble and no picture-in-picture: back and the cart leave the show.
 * - **The room** is the show's comment room (`usePreRecordedRoom`), not a Zego room; the app's live
 *   session isn't held for it.
 * - **The product on screen** follows the merchant's schedule by the shared clock.
 *
 * What is the same, from the SDK's own rules: who the shopper comments as (the live session's name, the
 * account's, "Commenting As:" and the name sheet: `accountNameAsk`), sign in to comment, the reaction
 * limit, the show's credit on every add (`liveShowCredit`: the variant page and quick add), back goes
 * Home (Android's back too; the iOS swipe off), the cart's hold timers, the screen kept on, liveJoin
 * once per show per run, and one show at a time (a replay's bubble stops here).
 */
import {
  useIsFocused,
  useNavigation,
  useNavigationState,
  useRoute,
  type NavigationProp,
  type ParamListBase,
} from "@react-navigation/native";
import { DefaultEvents, liveJoinParams } from "@tiledev/sdk-analytics-core";
import {
  accountNameAsk,
  COMMENT_SEND_LIMIT_MS,
  createReactionBudget,
  featuredFirst,
  holdEndTimesOf,
  isBlockedViewerName,
  isCoveredOnlyBySheet,
  liveShowCredit,
  MAX_VIEWER_NAME,
  opensInApp,
  settleWithin,
  shareProduct,
  showQuickAddOptions,
  toProductGid,
  useAccountName,
  useKeepScreenAwake,
  useLivePageOptions,
  useLiveSession,
  useReplayPlayer,
  variantPageParams,
  type LiveCommentMention,
  type LiveFeaturedProduct,
  type ReactionBudget,
  type StackStateForSheets,
} from "@tiledev/sdk-apptile-live-selling";
import { formatMoney, useCustomer, useProductsById, useQuickAdd, useShopify, useSignIn, useWishlist, type Product } from "@tiledev/sdk-shopify";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, BackHandler, Keyboard, Platform } from "react-native";

import {
  bareProductId,
  cartActivityOf,
  serverNow,
  setWatchedRoom,
  type PreRecordedShow,
  type ReactionChoice,
} from "@/core/services/preRecorded";

import { usePreRecordedPlayback } from "./usePreRecordedPlayback";
import { usePreRecordedRoom } from "./usePreRecordedRoom";

/** liveJoin once per show per app run, as the SDK's Live page. */
const joinedThisRun = new Set<string>();

/**
 * A link to a show this far or more from its start goes to its upcoming page, as a Zego show's does.
 * Closer, the screen waits for the start itself: the upcoming page opens the show at the phone's own
 * time, which can be ahead of the server's, and must not be sent straight back.
 */
export const UPCOMING_PAGE_BEFORE_MS = 60_000;

function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== "background");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setActive(state === "active"));
    return () => subscription.remove();
  }, []);
  return active;
}

/**
 * `reactionChoices`: the reaction button's (`reactionChoicesOf`), so a tap goes to the room as its own
 * reaction and others' rise in theirs.
 */
export function usePreRecordedLivePage(show: PreRecordedShow, { reactionChoices }: { reactionChoices: readonly ReactionChoice[] }) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute();
  const isFocused = useIsFocused();
  const { routes, track, blockedNames, canOpenLinks, reactionLimit, onReactionLimitReached } = useLivePageOptions();
  const session = useLiveSession();
  const { chooseViewerName, exitPip, releaseStream } = session.actions;
  const {
    cart: { cart, itemCount },
    cartPage: { extensions: cartExtensions },
  } = useShopify();

  // ─── On show ────────────────────────────────────────────────────────────────────────────────────
  // Under a sheet (the variant page, Sign In) the show plays on, as a Zego show's does.
  const coveredOnlyBySheet = useNavigationState((state) =>
    isCoveredOnlyBySheet(state as unknown as StackStateForSheets, route.key, routes.sheets)
  );
  const appActive = useAppActive();
  const showing = (isFocused || coveredOnlyBySheet) && appActive;

  const [muted, setMuted] = useState(false);
  const playback = usePreRecordedPlayback(show, { active: showing, muted });

  // ─── The room ───────────────────────────────────────────────────────────────────────────────────
  const room = usePreRecordedRoom({
    show,
    enabled: playback.phase !== "ended",
    viewerName: session.viewerName,
    reactionChoices,
  });
  const ended = playback.phase === "ended" || room.ended;
  const onAir = playback.phase === "live" && !ended;

  // The variant page tells this room about an add (`announcePreRecordedAdd`).
  const announce = room.announce;
  useEffect(() => setWatchedRoom({ streamingId: show.streamingId, announce }), [show.streamingId, announce]);

  // One show at a time: a replay's bubble stops, and a Zego show in the bubble closes.
  const { bubbleShown: replayInBubble, stop: stopReplay } = useReplayPlayer();
  useEffect(() => {
    if (replayInBubble) stopReplay();
    if (session.pipMode !== "none") {
      exitPip({ stopVideo: true });
      releaseStream();
    }
    // On arrival only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Where a link lands, on arrival (as `streams.destinationFor` for a Zego show): a show well before its
  // start goes to its upcoming page; one that has ended, to its recording when there is one yet.
  useEffect(() => {
    if (playback.phase === "ended" && show.replayFeedId) routes.replaceWithReplay(show.replayFeedId, nav);
    else if (playback.phase === "upcoming" && show.startMs - serverNow() >= UPCOMING_PAGE_BEFORE_MS && routes.replaceWithUpcoming) {
      routes.replaceWithUpcoming(show.streamingId, nav);
    }
    // On arrival only: a show that ends while watched stays, with its ended words.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useKeepScreenAwake(showing && onAir, "pre-recorded-live");

  useEffect(() => {
    if (!isFocused || !onAir || joinedThisRun.has(show.streamingId)) return;
    joinedThisRun.add(show.streamingId);
    track(DefaultEvents.LIVE_JOIN, liveJoinParams(show.streamingId, room.viewerCount ?? 0));
  }, [isFocused, onAir, show.streamingId, room.viewerCount, track]);

  // ─── Back, every kind, goes Home ────────────────────────────────────────────────────────────────
  const goHome = useCallback(() => routes.openHome(nav), [routes, nav]);
  const goHomeNow = useRef(goHome);
  goHomeNow.current = goHome;
  useEffect(() => {
    if (!isFocused) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      goHomeNow.current();
      return true;
    });
    return () => subscription.remove();
  }, [isFocused]);
  useEffect(() => {
    nav.setOptions({ gestureEnabled: false });
  }, [nav]);

  const holdEndTimes = useMemo(() => holdEndTimesOf(cart, cartExtensions), [cart, cartExtensions]);

  /** A host's or moderator's link in the chat: its page inside the app (the show pauses under it). */
  const openLink = useCallback(
    (url: string) => {
      if (opensInApp(url)) routes.openLink(url, null, nav);
    },
    [routes, nav]
  );

  // ─── The chat (as the SDK's `useLiveChat`) ──────────────────────────────────────────────────────
  const { loggedIn, restoring } = useCustomer();
  const { accountLoading, nameToComplete, saveNameToAccount } = useAccountName();
  const signedIn = !!loggedIn || !!restoring;
  const { askForName, waitingForName } = accountNameAsk({
    named: !!session.viewerName?.trim(),
    loggedIn: !!loggedIn,
    restoring: !!restoring,
    accountLoading,
    nameToComplete,
  });

  const signIn = useSignIn({ onOpenSignInPage: (method) => routes.openSignIn(method, nav) });
  const [backToTheBox, setBackToTheBox] = useState(false);
  const [keyboardRequest, setKeyboardRequest] = useState(0);
  const startSignIn = signIn.start;
  const signInToComment = useCallback(() => {
    setBackToTheBox(true);
    void startSignIn();
  }, [startSignIn]);
  const screenOnShow = isFocused && !signIn.signingIn;
  const wasOnShow = useRef(screenOnShow);
  useEffect(() => {
    const cameBackOnShow = screenOnShow && !wasOnShow.current;
    wasOnShow.current = screenOnShow;
    if (!backToTheBox) return;
    if (loggedIn && screenOnShow) {
      setBackToTheBox(false);
      setKeyboardRequest((request) => request + 1);
    } else if (!loggedIn && cameBackOnShow) setBackToTheBox(false);
  }, [backToTheBox, loggedIn, screenOnShow]);

  const [sending, setSending] = useState(false);
  const sendComment = room.sendComment;
  const send = useCallback(
    async (text: string) => {
      setSending(true);
      try {
        await settleWithin(sendComment(text), COMMENT_SEND_LIMIT_MS);
      } finally {
        setSending(false);
      }
    },
    [sendComment]
  );
  const isNameAllowed = useCallback((name: string) => !isBlockedViewerName(name, blockedNames), [blockedNames]);
  // A saved name goes to the room at once: the box sends the comment that waited for it as the save
  // resolves, and the room must have the new name by then (its ticket carries it).
  const renameInRoom = room.rename;
  const saveName = useCallback(
    async (name: string) => {
      const saved = await chooseViewerName(name);
      if (saved) renameInRoom(saved);
      return !!saved;
    },
    [chooseViewerName, renameInRoom]
  );
  const saveAccountName = useCallback(
    async (firstName: string, lastName: string) => {
      const savedName = await saveNameToAccount(firstName, lastName);
      const saved = savedName ? await chooseViewerName(savedName) : null;
      if (saved) renameInRoom(saved);
      return !!saved;
    },
    [saveNameToAccount, chooseViewerName, renameInRoom]
  );

  const [mention, setMention] = useState<LiveCommentMention | null>(null);
  const mentionsSoFar = useRef(0);
  const replyTo = useCallback((name: string) => {
    mentionsSoFar.current += 1;
    setMention({ name, key: mentionsSoFar.current });
  }, []);
  const [commentsHidden, setCommentsHidden] = useState(false);
  const toggleComments = useCallback(() => setCommentsHidden((hidden) => !hidden), []);

  // The reaction limit: so many taps, back to that many when the schedule features another product.
  const budget = useRef<{ limit: number; left: ReactionBudget } | null>(null);
  if (reactionLimit === null) budget.current = null;
  else if (budget.current?.limit !== reactionLimit) budget.current = { limit: reactionLimit, left: createReactionBudget(reactionLimit) };
  useEffect(() => {
    budget.current?.left.productChanged();
  }, [playback.scheduledProductId]);
  const roomReact = room.react;
  const react = useCallback(
    (reactionUrl: string) => {
      if (budget.current && !budget.current.left.take()) {
        onReactionLimitReached();
        return;
      }
      roomReact(reactionUrl);
    },
    [roomReact, onReactionLimitReached]
  );

  const [keyboardUp, setKeyboardUp] = useState(false);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setKeyboardUp(true));
    const hidden = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboardUp(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  // ─── The shop (as the SDK's `useLiveShop`) ──────────────────────────────────────────────────────
  const wishlist = useWishlist();
  const productGids = useMemo(() => show.productIds.map((id) => toProductGid(id)), [show.productIds]);
  const { products: showProducts } = useProductsById(productGids);
  /** The show's lot numbers by the products' own ids (GIDs), as the shop's tiles read them. */
  const lotNumbers = useMemo(
    () =>
      Object.fromEntries(
        showProducts.flatMap((product) => {
          const lot = show.lotNumbers[bareProductId(product.id)];
          return lot ? [[product.id, lot]] : [];
        })
      ),
    [showProducts, show.lotNumbers]
  );
  // The schedule's product, or the first while the schedule has none on screen (a show with no schedule).
  const featuredProduct = useMemo(() => {
    const scheduled = playback.scheduledProductId;
    if (scheduled) return showProducts.find((product) => bareProductId(product.id) === scheduled) ?? null;
    return show.schedule.length === 0 ? (showProducts[0] ?? null) : null;
  }, [playback.scheduledProductId, showProducts, show.schedule.length]);
  const featuredId = featuredProduct?.id ?? null;
  const shopItems = useMemo(() => featuredFirst(showProducts, featuredId), [showProducts, featuredId]);

  const creditFor = useCallback(
    (product: Product) => liveShowCredit({ streamingId: show.streamingId, status: "live" }, lotNumbers[product.id] ?? null),
    [show.streamingId, lotNumbers]
  );
  const openProduct = useCallback(
    (product: Product) => routes.openVariantPage(variantPageParams(product, creditFor(product)), nav),
    [routes, nav, creditFor]
  );
  // Quick add, with the show's credit, and the room told once the add lands.
  const quickAddOptions = useMemo(() => {
    const options = showQuickAddOptions((params) => routes.openVariantPage(params, nav), { credit: creditFor, track });
    const reported = options.onAdded;
    return {
      ...options,
      onAdded: (product: Product, variant: Parameters<NonNullable<typeof reported>>[1]) => {
        reported?.(product, variant);
        announce(cartActivityOf(product, variant));
      },
    };
  }, [routes, nav, creditFor, track, announce]);
  const quickAdd = useQuickAdd(quickAddOptions);

  const featuredCard: LiveFeaturedProduct | null = featuredProduct
    ? {
        id: featuredProduct.id,
        title: featuredProduct.title,
        price: formatMoney(featuredProduct.priceRange.min),
        imageUrl: featuredProduct.featuredImage?.url ?? featuredProduct.images[0]?.url ?? null,
        lotNumber: lotNumbers[featuredProduct.id] ?? null,
        startingBid: null,
      }
    : null;

  const commentBoxShown = onAir;
  return {
    /** Over the dark video: light status bar text. */
    lightStatusBar: showing,
    player: {
      status: playback.status,
      posterUrl: show.posterUrl,
      isAuction: false,
      /** The video, for the player tile to draw in the room's place. */
      videoPlayer: playback.player,
    },
    header: {
      ended,
      isAuction: false,
      startedAt: onAir ? show.startMs : null,
      viewerCount: onAir ? room.viewerCount : null,
      muted,
      canMute: onAir,
      canPip: false,
      backShrinks: false,
      cartCount: itemCount,
      holdEndTimes,
      onBack: goHome,
      onToggleMute: () => setMuted((was) => !was),
      onPip: () => undefined,
      onCart: () => routes.openCart({ itemsYouWon: false }, nav),
    },
    chat: {
      keyboardUp: commentBoxShown && typing && keyboardUp,
      typing: commentBoxShown && typing,
      comments: {
        visible: onAir,
        comments: room.comments,
        hidden: commentsHidden,
        onToggleHidden: toggleComments,
        onPressName: commentBoxShown ? replyTo : undefined,
        onOpenLink: canOpenLinks ? openLink : undefined,
      },
      commentBox: {
        visible: commentBoxShown,
        askForName,
        accountName: nameToComplete,
        waitingForName,
        signedOut: !signedIn,
        auction: false,
        keyboardRequest,
        onSignInToComment: signInToComment,
        sending,
        mention,
        nameMaxLength: MAX_VIEWER_NAME,
        onSend: send,
        onSaveName: saveName,
        onSaveAccountName: saveAccountName,
        isNameAllowed,
        onTypingChange: setTyping,
      },
      reactionButton: { visible: onAir, onReact: react },
      reactions: { visible: onAir, reactions: room.reactions, reactionStyle: "single" as const },
      pinnedComment: { visible: onAir, pinnedComment: room.pinnedComment },
    },
    shop: {
      productCard: {
        visible: !ended,
        product: featuredCard,
        betweenLots: false,
        canBuy: true,
        canShare: true,
        favorite: !!featuredProduct && wishlist.has(featuredProduct.id),
        onOpenProduct: () => {
          if (featuredProduct) openProduct(featuredProduct);
        },
        onToggleFavorite: () => {
          if (featuredProduct) void wishlist.toggle(featuredProduct);
        },
        onShare: () => {
          if (featuredProduct) void shareProduct(featuredProduct);
        },
      },
      shopButton: {
        visible: !ended,
        products: shopItems,
        onScreenProductId: featuredId,
        lotNumbers,
        favoriteIds: wishlist.ids,
        auctionProductIds: [] as string[],
        onPressProduct: openProduct,
        onToggleFavorite: (product: Product) => void wishlist.toggle(product),
        onQuickAdd: quickAdd.add,
        addingProductIds: quickAdd.addingProductIds,
      },
      cartChips: { visible: onAir, chips: room.cartChips },
    },
  };
}

export type PreRecordedLivePage = ReturnType<typeof usePreRecordedLivePage>;
