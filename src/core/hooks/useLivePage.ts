import {
  StackActions,
  useFocusEffect,
  useIsFocused,
  useNavigation,
  useNavigationState,
  useRoute,
  type NavigationProp,
  type ParamListBase,
  type RouteProp,
} from "@react-navigation/native";
import {
  capabilitiesFor,
  isHiddenShow,
  liveSelling,
  refreshStreamRecords,
  useLiveSession,
  useLiveShow,
  type LiveStream,
} from "@tiledev/sdk-apptile-live-selling";
import { cartLineFacts, useCustomer, useShopify, type Cart, type CartExtension } from "@tiledev/sdk-shopify";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Platform } from "react-native";
import { DefaultEvents, liveJoinParams } from "@tiledev/sdk-analytics-core";
import { useKeepScreenAwake } from "@/core/hooks/useKeepScreenAwake";
import { useLiveChat } from "@/core/hooks/useLiveChat";
import { REHEARSALS } from "@/core/providers/liveSelling";
import { useAnalytics } from "@/core/providers";
import { useReplayPlayer } from "@/core/providers/replayPlayer";
import { captureWarning } from "@/core/utils/log";
import { screenForLink } from "@/navigation/screenForLink";

type LiveRoute = RouteProp<{ Live: { streamId?: string } | undefined }, "Live">;

/**
 * Shows already reported as joined (`liveJoin`) in this run of the app: once per show per run, so a
 * trip through the bubble, the Cart or another screen and back isn't a second join (the audit's L5:
 * production reported on every viewer-count tick).
 */
const joinedThisRun = new Set<string>();

/**
 * The navigation actions that are a back press: the header's arrow and picture-in-picture button
 * (`goBack`, or `popTo` the tabs when nothing is behind), Android's back (`GO_BACK`) and the iOS swipe
 * (native-stack's `POP`). Leaving any of these ways shrinks a show on air into the bubble. Being replaced
 * (a link's show has a recording) or navigated away from is not going back.
 */
const BACK_ACTIONS = new Set(["GO_BACK", "POP", "POP_TO", "POP_TO_TOP"]);

/** Pages drawn over this screen as sheets: the show plays on behind them (as Replay's; "Live shop today"). */
const SHEETS_OVER_THE_SCREEN = new Set(["VariantSelector", "SignIn"]);

/** A cart with no holds: one list, so the header isn't handed a new one on every draw. */
const NO_HOLDS: number[] = [];

/**
 * When each of the cart's holds ends (ENG-691): each line's reservation, as the Cart reads it (sdk-shopify's
 * `cartLineFacts` over the provider's `cartExtensions`: Cart Hold's stamp). A giveaway prize and a service
 * line have none (the SDK leaves them out), nor does a line Cart Hold never held. Every end, not only the
 * soonest: this screen doesn't read the cart again when a hold runs out, so the soonest worked out here
 * would stay on a hold that has ended; the header picks the soonest still running as it counts.
 */
function holdEndTimesOf(cart: Cart | null, extensions: readonly CartExtension[]): number[] {
  if (!cart) return NO_HOLDS;
  const ends = cart.lines
    .map((line) => cartLineFacts(line, cart, extensions).holdExpiresAt)
    .filter((end): end is number => end !== null);
  return ends.length > 0 ? ends : NO_HOLDS;
}

/**
 * Everything the Live screen wires, so the screen stays plain tiles (Freckled Poppy's Live, phase 1:
 * watching and the in-app bubble; docs/ARCHITECTURE.md "Live today").
 *
 * - **The session is the app's** (`AppLiveSessionProvider`, src/core/providers/liveSession.tsx), joined above the
 *   navigator; this screen binds to its picture (`LivePlayer01`'s `LiveVideoTarget`) and never owns the room.
 * - **Pinned to the route's show** while watching (`holdStream(streamId)`, at every arrival), so a host
 *   restarting the broadcast can't swap the room underneath; released when the shopper closes the show
 *   (back on a show that has ended or is still joining, ✕ on the bubble, or leaving any other way without
 *   the bubble), and kept when the bubble takes the show.
 * - **Which show** (`useLiveShow`, the SDK's): the session's record once it is this show's (just after
 *   the pin it can still hold the last show's), where it stands, and whether it is on air.
 * - **Where the link lands** (the SDK's `streams.destinationFor`, one read of the show's record on
 *   arrival): a show on air stays; an ended show with a recording is replaced by its Replay; anything
 *   else (a rehearsal this shopper can't see included) by the Live tab. Not on the web, where nothing
 *   can play: the Tile preview stays on this page to show its tiles, with the record's poster and the
 *   ended words.
 * - **Every arrival** reads the record again (`refreshStreamRecords`, which restarts the session's
 *   off-air wait, so a push tapped in the foreground can't be declared over on a stale record) and ends
 *   the bubble: this screen shows the picture again.
 * - **Back, every kind** (the header's arrow, the iOS swipe, Android's back; decided 2026-10-05, Head
 *   of Engineering) shrinks a show that is playing or waiting for its host into the bubble as the screen
 *   leaves, and closes one that has ended. One path: the screen's `beforeRemove`, for the navigation's
 *   back actions (`BACK_ACTIONS`). Picture-in-picture is a back that always shrinks; the cart shrinks the
 *   show and opens the Cart over this screen (Items You Won on an auction show). Android's back with
 *   nothing behind this screen (a link on a cold start) does what the arrow does: back to the Live tab.
 * - **The cart's holds** (ENG-691): the header shows a timer under the cart button in the soonest hold's
 *   last minutes; this screen hands it when each hold ends (`holdEndTimesOf`), and the header counts.
 * - **A link from the show** (`openLink`, decided 2026-10-19, Head of Engineering) opens inside the app,
 *   the store's product or collection on its screen and any other https page in the app's web page, with
 *   the show in the bubble as for the cart; never the phone's browser.
 * - **One shrunk show at a time:** arriving here stops a replay's bubble (and the Replay screen stops
 *   this show's bubble).
 * - **The screen stays on** while it shows the show playing or waiting for its host.
 * - **Under a sheet** (the variant page, opened from the shop; the Sign In page) the show plays on here,
 *   with the screen on and the light status bar, as Replay's does ("Live shop today").
 * - **Put away** while the show plays here (a sheet over it included), it goes on in the phone's own
 *   floating window (`systemWindowWhenAway`, phase 6, "Live picture-in-picture today"); coming back
 *   finds it here again.
 * - **`liveJoin`** once per show per app run, with old Amore's properties; never for a rehearsal (the
 *   team's own, `REHEARSALS`).
 * - **Rehearsals** (`apptiletest`) are hidden by the SDK (`hiddenShows`, src/core/providers/liveSelling.tsx): for a
 *   shopper who isn't on the team the session never holds one, so it is never on air here (the link
 *   goes to the Live tab).
 * - **Chat and reactions** (phase 2) are `useLiveChat`'s, shown only while the show is on air; a host's or
 *   moderator's link in the chat opens through `openLink` (ENG-656).
 */
export function useLivePage() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<LiveRoute>();
  const streamId = route.params?.streamId ?? "";
  const isFocused = useIsFocused();
  // The SDK's session changes only on the room's events, never on a clock: the header and the auction tiles keep their own.
  const session = useLiveSession();
  const { holdStream, releaseStream, enterPip, exitPip, setMuted } = session.actions;
  const { customer } = useCustomer();
  const email = customer?.email ?? null;
  const { show: sessionShow, status, onAir } = useLiveShow(streamId);
  const {
    cart: { cart, itemCount },
    cartPage: { extensions: cartExtensions },
  } = useShopify();
  const holdEndTimes = useMemo(() => holdEndTimesOf(cart, cartExtensions), [cart, cartExtensions]);
  const analytics = useAnalytics();
  const { bubbleShown: replayInBubble, stop: stopReplay } = useReplayPlayer();

  // ─── Which show ────────────────────────────────────────────────────────────────────────────────
  // `sessionShow` (above) is the session's record once it is this show's. The record the link's answer
  // was read from stands in for its poster until then, and on the web.
  const [linkedShow, setLinkedShow] = useState<LiveStream | null>(null);
  const show = sessionShow ?? (linkedShow && linkedShow.streamingId === streamId ? linkedShow : null);

  /** The screen is leaving for good (closed, or sent on by the link's answer): going doesn't shrink the show. */
  const leavingForGood = useRef(false);

  // ─── Where the link lands ──────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!streamId) return;
    let stillHere = true;
    void liveSelling.streams.destinationFor(streamId, { viewerEmail: email }).then(({ destination, show: record, readError }) => {
      if (readError) captureWarning(readError, { at: "live.destinationFor", streamId });
      if (!stillHere) return;
      setLinkedShow(record);
      if (Platform.OS === "web" || destination.to === "livePlayer") return;
      leavingForGood.current = true;
      if (destination.to === "replay") nav.dispatch(StackActions.replace("Replay", { feedId: destination.feedId }));
      // Back to the Tabs already in the stack, or in this screen's place when it opened alone (a link on a cold start).
      else nav.dispatch(StackActions.popTo("Tabs", { screen: "LiveTab" }));
    });
    return () => {
      stillHere = false;
    };
  }, [streamId, email, nav]);

  // ─── Arriving ──────────────────────────────────────────────────────────────────────────────────
  useFocusEffect(
    useCallback(() => {
      holdStream(streamId || undefined);
      refreshStreamRecords();
      exitPip();
    }, [streamId, holdStream, exitPip]),
  );
  useEffect(() => {
    if (isFocused && replayInBubble) stopReplay();
  }, [isFocused, replayInBubble, stopReplay]);

  // ─── Leaving ───────────────────────────────────────────────────────────────────────────────────
  /** The show went into the bubble on the way out: leaving keeps it playing there, pinned. */
  const shrunk = useRef(false);
  useEffect(() => {
    if (!isFocused) return;
    shrunk.current = false;
    leavingForGood.current = false;
  }, [isFocused]);
  const pipModeNow = useRef(session.pipMode);
  pipModeNow.current = session.pipMode;
  // Gone without the bubble (back on an ended show, replaced by the Replay or the Live tab): the show
  // stops and the pin goes. Not when the bubble took it.
  useEffect(
    () => () => {
      if (shrunk.current || pipModeNow.current !== "none") return;
      exitPip({ stopVideo: true });
      releaseStream();
    },
    [exitPip, releaseStream],
  );

  // ─── Where the show stands ─────────────────────────────────────────────────────────────────────
  // `status` and `onAir` are `useLiveShow`'s: joining until the session holds this show's record. The
  // controls follow the link's record until then (an auction's cart is Items You Won from the start).
  const capabilities = capabilitiesFor(show);
  const canShrink = capabilities.canPip && onAir;
  // On show, or covered only by a page drawn as a sheet (the variant page, from the shop): the picture
  // stays here, playing behind it, and the screen stays on.
  const coveredOnlyBySheet = useNavigationState((state) => {
    const top = state?.routes[state.index];
    const below = state?.routes[state.index - 1];
    return !!top && SHEETS_OVER_THE_SCREEN.has(top.name) && below?.key === route.key;
  });
  const onScreen = isFocused || coveredOnlyBySheet;
  const showing = onScreen && session.pipMode === "none";

  // ─── Leaving for another page, the show playing on in the bubble ───────────────────────────────
  /**
   * The show goes into the app's own bubble (the session's `enterPip`: `pipMode` `inapp`, `LiveBubble`;
   * never the phone's window, which only the phone opens as the app is put away) before a page opens over
   * this screen, so it plays on there; not while it is joining or has ended. Coming back here (back, the
   * bubble's tap, Android's back) ends the bubble as the screen focuses (above).
   */
  const shrinkForAnotherPage = useCallback(() => {
    if (!canShrink) return;
    shrunk.current = true;
    enterPip();
  }, [canShrink, enterPip]);
  /**
   * A link from the show opens inside the app, never the phone's browser (decided 2026-10-19, Head of
   * Engineering): the store's product or collection on its screen, any other https page in the app's web
   * page (`WebPage`, with `title` in its header), the show in the bubble as for the cart (`screenForLink`).
   * Leaving the app for the phone's browser is what left the player dark on the way back (ENG-629) and
   * the phone's window blank (ENG-580). A link that isn't https opens nothing, and the show stays.
   */
  const openLink = useCallback(
    (url: string, title?: string | null) => {
      const screen = screenForLink(url, title);
      if (!screen) return;
      shrinkForAnotherPage();
      nav.navigate(screen.route, screen.params);
    },
    [shrinkForAnotherPage, nav],
  );

  // Chat and reactions (phase 2): only while this show is on air. Its own hook (`useLiveChat`).
  const chat = useLiveChat({ onAir, canComment: capabilities.canComment, canReact: capabilities.canReact, openLink, auction: capabilities.canBid });

  // Every back press (`BACK_ACTIONS`) passes here as the screen goes: a show on air enters the bubble,
  // then the screen is let go. Nothing is prevented.
  const canShrinkNow = useRef(canShrink);
  canShrinkNow.current = canShrink;
  useEffect(
    () =>
      nav.addListener("beforeRemove", (event) => {
        if (!BACK_ACTIONS.has(event.data.action.type)) return;
        if (leavingForGood.current || !canShrinkNow.current || pipModeNow.current !== "none") return;
        shrunk.current = true;
        enterPip();
      }),
    [nav, enterPip],
  );

  useKeepScreenAwake(showing && onAir, "live");

  // ─── liveJoin, once per show per app run ───────────────────────────────────────────────────────
  const viewerCount = session.viewerCount;
  useEffect(() => {
    if (!isFocused || !sessionShow || sessionShow.status !== "live" || isHiddenShow(sessionShow, REHEARSALS)) return;
    if (joinedThisRun.has(sessionShow.streamingId)) return;
    joinedThisRun.add(sessionShow.streamingId);
    analytics.track(DefaultEvents.LIVE_JOIN, liveJoinParams(sessionShow.streamingId, viewerCount));
  }, [isFocused, sessionShow, viewerCount, analytics]);

  // ─── The header's buttons ──────────────────────────────────────────────────────────────────────
  /** Back: to the screen behind, or to the Live tab when this one opened alone. A show on air shrinks on the way (above). */
  const goBack = useCallback(() => {
    if (nav.canGoBack()) nav.goBack();
    else nav.dispatch(StackActions.popTo("Tabs", { screen: "LiveTab" }));
  }, [nav]);
  const close = useCallback(() => {
    leavingForGood.current = true;
    // Stopped outright: without `stopVideo` the room plays on with no surface.
    exitPip({ stopVideo: true });
    releaseStream();
    goBack();
  }, [exitPip, releaseStream, goBack]);
  const back = canShrink ? goBack : close;

  // Android's back with nothing behind this screen (a link on a cold start) would close the app: it does
  // what the arrow does instead. With a screen behind, the navigator goes back, through `beforeRemove`.
  const backNow = useRef(back);
  backNow.current = back;
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        if (nav.canGoBack()) return false;
        backNow.current();
        return true;
      });
      return () => subscription.remove();
    }, [nav]),
  );
  const isAuction = capabilities.canBid;
  const openCart = useCallback(() => {
    shrinkForAnotherPage();
    // A bidder's cart is what they've won: their bids never land in the shopping cart (Freckled Poppy's).
    nav.navigate("Cart", isAuction ? { screen: "ItemsYouWon" } : undefined);
  }, [shrinkForAnotherPage, isAuction, nav]);

  // One surface at a time: not while the bubble or the phone's own window has it, or another screen is over this one.
  const videoActive = showing && !!sessionShow;

  return {
    /** The screen is on show (or under a sheet), over the dark video: light status bar text. */
    /**
     * Android's own picture-in-picture window is up. It shrinks the whole app, and every sheet on the Live
     * screen (poll, giveaway, shop, custom bid, name, reactions) is a window of its own above the app, so it
     * rode the shrink and covered the video (fixed 2026-10-08; Freckled Poppy hides its sheets the same way).
     * The screen then draws only the player; the sheets' open state is the hooks', so they come back. iOS's
     * window shows the video alone.
     */
    inSystemWindow: Platform.OS === "android" && session.pipMode === "system",
    lightStatusBar: onScreen,
    player: {
      status,
      posterUrl: show?.thumbnailUrl ?? null,
      isAuction: !!show?.isAuction,
      videoActive,
      // Put away while the show plays here, it goes on in the phone's own floating window (phase 6, "Live
      // picture-in-picture today"). Not while joining, waiting for the host or ended: there is no picture.
      systemWindowWhenAway: videoActive && status === "playing" && capabilities.canPip,
    },
    header: {
      ended: status === "ended",
      // An auction show: the header's own LIVE words for one (LiveHeader01 `auctionLiveLabel`).
      isAuction: !!show?.isAuction,
      // The header counts its clock up from it on its own (the SDK's `useShowClock`), so the screen isn't drawn each second.
      startedAt: sessionShow?.startedAtMs ?? null,
      // Known once the room has said: 0 means it hasn't yet.
      viewerCount: onAir && capabilities.showViewerCount && viewerCount > 0 ? viewerCount : null,
      muted: session.muted,
      canMute: status !== "ended" && status !== "error",
      canPip: canShrink,
      backShrinks: canShrink,
      cartCount: itemCount,
      // The hold timer under the cart button counts down to the soonest of these on its own (ENG-691).
      holdEndTimes,
      onBack: back,
      onToggleMute: () => setMuted(!session.muted),
      // Shown only while the show can shrink: a back press, which shrinks it on the way.
      onPip: goBack,
      onCart: openCart,
    },
    /** The chat, the comment box, reactions and the pinned comment: one set of props per tile (`useLiveChat`). */
    chat,
    /** A link from the show: its page inside the app, the show in the bubble (above). */
    openLink,
  };
}
