import {
  useIsFocused,
  useNavigation,
  useNavigationState,
  useRoute,
  type NavigationProp,
  type ParamListBase,
  type RouteProp,
} from "@react-navigation/native";
import {
  liveSelling,
  replayAttributionSourceFor,
  replayCartAttributesFor,
  toProductGid,
  useLiveSelling,
  useLiveSession,
  useReplays,
  type Replay,
  type ReplayComment,
  type ReplaySegment,
} from "@tiledev/sdk-apptile-live-selling";
import {
  formatMoney,
  productShareUrl,
  shopify,
  useCart,
  useQuickAdd,
  useWishlist,
  type CartLineAttribute,
  type Product,
} from "@tiledev/sdk-shopify";
import type { VideoPlayerStatus } from "expo-video";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import type { ReplayCommentItem, ReplayNowProduct, ReplayShopLink, ReplayShow } from "@/components/modules";
import type { AddedFromShow } from "@tiledev/sdk-analytics-core";
import { useReplayPlayer } from "@/core/providers/replayPlayer";
import { isAuctioned } from "@/core/utils/auction";
import { CARD_IMAGE } from "@/core/utils/images";
import { isShowLink, recordingShopItems, type RecordLot, type ShowLink } from "@/core/utils/linkLots";
import { captureWarning } from "@/core/utils/log";
import { shareAddress } from "@/core/utils/share";
import { useAnalytics } from "@/core/providers";
import { screenForLink } from "@/navigation/screenForLink";
import { quickAddRoutes, type ShowCredit } from "@/navigation/variantPage";

/** Recordings per read: the gateway's own page size, as the Live tab. */
const PAGE_SIZE = 20;
/** How often the playhead is read. Product windows are seconds wide, so this is plenty. */
const POSITION_CHECK_MS = 500;
/** A seek has landed once the player reports within this of it (it plays on while it seeks). */
const SEEK_LANDED_WITHIN_MS = 600;
/** Checks a seek is held for before the player is believed anyway (about 3 s): one that never lands mustn't freeze the bar. */
const SEEK_GIVE_UP_CHECKS = 6;
/** The playback controls fade this long after they last showed or were touched. */
const CONTROLS_SHOW_MS = 4000;
/** Comments kept in the chat pane: the newest of what has been said so far. */
const COMMENTS_SHOWN = 60;
/** Pages drawn over this screen as sheets: the recording plays on behind them. */
const SHEETS_OVER_THE_SCREEN = new Set(["VariantSelector", "SignIn"]);

type ReplayRoute = RouteProp<{ Replay: { feedId?: string; streamId?: string } | undefined }, "Replay">;

/** A card passes the recording's feed id; a push passes its show's streaming id. Both find it. */
const isTheShow = (replay: Replay, id: string) => replay.id === id || replay.streamingId === id;

/** A time or length from the player, in seconds, as milliseconds; 0 when it has none yet. */
const toMs = (seconds: number) => (Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 0);

interface ShowShopping {
  products: Product[];
  segments: ReplaySegment[];
  /** The show's record's lots, in the host's order, the links among them; null when it couldn't be read. */
  recordLots: RecordLot[] | null;
}

/**
 * Everything the Replay screen wires, so the screen stays plain tiles (old Amore's Replay, rebuilt;
 * docs/ARCHITECTURE.md "Replay today").
 *
 * - **A feed over the archive.** The route names where the shopper comes in (`feedId` from a card,
 *   `streamId` from a push or link); the SDK's `useReplays` (playable recordings, 20 a read) is paged
 *   until that recording turns up. A swipe moves along the archive, and the next page is read when the
 *   shopper reaches the last one or two read so far. Rehearsals a shopper can't see are left out by the
 *   SDK (`hiddenShows`), as on the Live tab: one opened by its id reads the archive to its end, then
 *   "This show has ended".
 * - **One player** (expo-video) for the whole app, borrowed from `ReplayPlayerProvider`
 *   (src/core/providers/replayPlayer.tsx), which owns it above the navigator so it outlives this screen: a new
 *   recording replaces the source, one source per recording, and its poster covers the picture until
 *   the video has a frame. It plays while the screen is on show, or only covered by a sheet (the
 *   variant page), or in the bubble, and pauses under anything else.
 * - **Picture-in-picture, in the app** (the old app's; decided 2026-10-05, Head of Engineering):
 *   the header's picture-in-picture button shrinks the show into a floating bubble over the app and
 *   goes back (Home when there's nothing to go back to); its cart button shrinks it the same way and
 *   opens the Cart. Arriving on this screen ends the bubble, and the screen shows the video where the
 *   bubble had it; ✕ stops the show, with no bubble. Opening another recording replaces the bubble's.
 *   No system picture-in-picture (docs/ARCHITECTURE.md, "Replay today"). One shrunk show at a time:
 *   arriving here stops a live show's bubble, as the Live screen stops this one's.
 * - **The playhead** is read twice a second. A seek is held until the player reports arriving there,
 *   so the bar never jumps back to where it was.
 * - **A tap on the video pauses or plays**, as the clips reel's (2026-10-20, Head of Engineering), the
 *   reel's play mark on the picture while paused, and shows the controls for their 4 s, as their own
 *   Play and Pause does. The controls still hide 4 s after the last touch, paused or playing.
 * - **The product on screen** is the one whose time window covers the playhead
 *   (`liveSelling.replays.segments`); before the first window, the first tagged product. Picking a
 *   product in the shop sheet goes to where the host first showed it, playing, then opens the variant
 *   page; a product the host never showed (tagged, no time window) leaves the player untouched, where
 *   it was and playing or paused, and only opens the variant page.
 *   Every add from there is credited to the recording: `_replay_id` on the line
 *   (`replayCartAttributesFor`), `replayAddToCart` (Freckled Poppy's name, SDK move 7; the fields are
 *   `streamAddToCart`'s, with `streamType: "replay"`), and the cart's
 *   `_apptile_attribution` count (`replayAttributionSourceFor` with the show's `streamingId`, never the
 *   replay's feed id; SDK move 6, 2026-10-06).
 * - **Links the host added** (2026-10-19; lots that are web addresses, mostly affiliate links): the feed
 *   lists only products, so the show's record (`liveSelling.streams.byId`) is read with them, once per
 *   recording per visit, and gives the shop its order, the links among the products
 *   (`recordingShopItems`, src/core/utils/linkLots.ts). A link can be the lot on screen (its time window,
 *   by its id) and is a card in the sheet; a tap opens it inside the app, the show in the bubble as for the
 *   cart (`openLink`: `screenForLink`, never the phone's browser), and share shares its address. An
 *   unreadable record leaves the products alone, as before.
 * - **The chat** is the show's comments file (`liveSelling.replays.comments`), revealed up to the
 *   playhead, the newest 60.
 * - **A view** is counted once per recording per visit (not in the web preview: it would count on the
 *   merchant's real counter); a show back from the bubble isn't a new view.
 */
export function useReplayPage() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<ReplayRoute>();
  const linkedId = route.params?.feedId ?? route.params?.streamId ?? "";
  const { ready } = useLiveSelling();
  const wishlist = useWishlist();
  // `firstReadDone`: the SDK's first read has finished; until then an empty archive is still being read.
  const archive = useReplays({ pageSize: PAGE_SIZE, playableOnly: true });
  const { loadMore, hasMore, hasRead: firstReadDone, loading: reading, error: readFailed } = archive;
  // The recordings this shopper may see: the SDK leaves out rehearsals they can't.
  const shows = archive.replays;
  const { itemCount } = useCart();
  // The app's one replay player (src/core/providers/replayPlayer.tsx): borrowed, as it outlives this screen for the bubble.
  const replayPlayer = useReplayPlayer();
  const {
    player,
    bubbleShown,
    muted,
    openRecording,
    holdsVideo,
    stop,
    showBubble,
    hideBubble,
    setPausedByShopper,
    markVideoReady,
    setScreenShowing,
    screenClosed,
  } = replayPlayer;

  // ─── Which recording ───────────────────────────────────────────────────────────────────────────
  // State, seeded from the route: a swipe moves on without a navigation, and a new link moves it again.
  const [currentId, setCurrentId] = useState(linkedId);
  useEffect(() => setCurrentId(linkedId), [linkedId]);
  const index = currentId ? shows.findIndex((replay) => isTheShow(replay, currentId)) : -1;
  // A recording back from the bubble shows at once: the player holds it, and a new screen reads the
  // archive from the start, so it would otherwise wait for that read to find it again.
  const heldRecording = replayPlayer.recording;
  const show =
    index >= 0 ? shows[index] : heldRecording && currentId && isTheShow(heldRecording, currentId) ? heldRecording : null;
  const previousShow = index > 0 ? shows[index - 1] : null;
  const nextShow = index >= 0 ? (shows[index + 1] ?? null) : null;

  // Read on until the recording turns up. One read at a time: the SDK ignores a second.
  const readSoFar = !!currentId && archive.replays.some((replay) => isTheShow(replay, currentId));
  const searching = !!currentId && !readSoFar && hasMore && !readFailed;
  useEffect(() => {
    if (ready && firstReadDone && searching && !reading) void loadMore();
  }, [ready, firstReadDone, searching, reading, loadMore]);
  // The next page before the shopper reaches the end, so the swipe after the last one lands.
  const nearTheEnd = index >= 0 && index >= shows.length - 2;
  useEffect(() => {
    if (nearTheEnd && hasMore && !reading && !readFailed) void loadMore();
  }, [nearTheEnd, hasMore, reading, readFailed, loadMore]);

  // Not in the archive (or a rehearsal this shopper can't see), or the archive couldn't be read.
  const missing = !currentId || (firstReadDone && !show && !searching && !reading);

  const goTo = useCallback(
    (target: Replay | null) => {
      if (!target) return;
      setCurrentId(target.id);
      // The route follows, so a reload or a later link starts from the show being watched.
      nav.setParams({ feedId: target.id, streamId: undefined });
    },
    [nav],
  );

  // ─── The player ────────────────────────────────────────────────────────────────────────────────
  const isFocused = useIsFocused();
  const coveredOnlyBySheet = useNavigationState((state) => {
    const top = state?.routes[state.index];
    const below = state?.routes[state.index - 1];
    return !!top && SHEETS_OVER_THE_SCREEN.has(top.name) && below?.key === route.key;
  });
  const onScreen = isFocused || coveredOnlyBySheet;

  const videoUrl = show?.videoUrl ?? null;
  /** The player holds this screen's recording. It may hold another (the bubble's, until this screen takes over) or none. */
  const holdsThisShow = !!videoUrl && replayPlayer.videoUrl === videoUrl;
  const playing = holdsThisShow && replayPlayer.playing;
  const status: VideoPlayerStatus = holdsThisShow ? replayPlayer.status : "loading";
  const videoReady = holdsThisShow && replayPlayer.videoReady;
  // Back from the bubble, the player is already somewhere in the recording: start from there.
  const [positionMs, setPositionMs] = useState(() => (holdsThisShow ? toMs(player.currentTime) : 0));
  /** While the shopper drags the bar: the product card and chat follow the finger, not the playhead. */
  const [scrubMs, setScrubMs] = useState<number | null>(null);
  const [durationMs, setDurationMs] = useState(() => (holdsThisShow ? toMs(player.duration) : 0));
  /** A seek asked for and not yet reported back: the player keeps saying the old time until it lands. */
  const pendingSeek = useRef<{ targetMs: number; checks: number } | null>(null);
  const latest = useRef({ durationMs, holdsThisShow });
  latest.current = { durationMs, holdsThisShow };
  /** ✕ was pressed: the show has stopped, and the screen slides away on its poster. */
  const [closing, setClosing] = useState(false);

  // On show here, this screen's recording goes into the player, from the start, unless the player
  // already holds it (back from the bubble, it plays on where it was). Not while the bubble is still
  // up: arriving closes it first (below), so its view never loads another recording. Not once ✕ has
  // stopped it, while the screen is still on show for its way out. The player is asked at the moment
  // this runs (`holdsVideo`).
  const showToOpen = useRef(show);
  showToOpen.current = show;
  useEffect(() => {
    const target = showToOpen.current;
    if (closing || !onScreen || bubbleShown || !videoUrl || !target || holdsVideo(videoUrl)) return;
    setPositionMs(0);
    setScrubMs(null);
    setDurationMs(0);
    // Held at 0 until the player stops reporting the last recording's time.
    pendingSeek.current = { targetMs: 0, checks: 0 };
    openRecording(target);
  }, [closing, onScreen, bubbleShown, videoUrl, holdsVideo, openRecording]);

  // Arriving here ends the bubble, however the shopper came (its tap, a link, back from the cart): the
  // screen shows the video again. A screen ✕ couldn't take away (nothing behind it, so Home opened
  // over it) plays again if the shopper comes back to it.
  useEffect(() => {
    if (!isFocused) return;
    hideBubble();
    setClosing(false);
  }, [isFocused, hideBubble]);

  // One shrunk show at a time: a live show left in its bubble stops, and its pin goes with it.
  const { pipMode: livePipMode, actions: liveActions } = useLiveSession();
  const { exitPip: closeLiveBubble, releaseStream: releaseLiveShow } = liveActions;
  useEffect(() => {
    if (!isFocused || livePipMode !== "inapp") return;
    closeLiveBubble({ stopVideo: true });
    releaseLiveShow();
  }, [isFocused, livePipMode, closeLiveBubble, releaseLiveShow]);

  // The player plays only while something shows it: this screen says when it does. Closing it stops
  // the video, unless the bubble took it.
  const screenKey = route.key;
  const showingHere = onScreen && holdsThisShow;
  useEffect(() => {
    setScreenShowing(screenKey, showingHere);
  }, [screenKey, showingHere, setScreenShowing]);
  useEffect(() => () => screenClosed(screenKey), [screenKey, screenClosed]);

  // The playhead, read rather than subscribed: product windows only need to land within half a second.
  useEffect(() => {
    const timer = setInterval(() => {
      // Another recording's time (the player holds the bubble's, or nothing) isn't this one's.
      if (!latest.current.holdsThisShow) return;
      try {
        const reportedMs = (player.currentTime || 0) * 1000;
        const pending = pendingSeek.current;
        if (!pending) setPositionMs(reportedMs);
        else if (Math.abs(reportedMs - pending.targetMs) <= SEEK_LANDED_WITHIN_MS || pending.checks + 1 >= SEEK_GIVE_UP_CHECKS) {
          pendingSeek.current = null;
          setPositionMs(reportedMs);
        } else pendingSeek.current = { targetMs: pending.targetMs, checks: pending.checks + 1 };
        // A length that arrives late, or that the playlist revises.
        const lengthSeconds = player.duration;
        if (Number.isFinite(lengthSeconds) && lengthSeconds > 0) setDurationMs(lengthSeconds * 1000);
      } catch {
        // The player was released under the timer (the app is closing).
      }
    }, POSITION_CHECK_MS);
    return () => clearInterval(timer);
  }, [player]);

  const seekTo = useCallback(
    (targetMs: number) => {
      if (!latest.current.holdsThisShow) return;
      const length = latest.current.durationMs;
      const target = Math.max(0, length > 0 ? Math.min(targetMs, length) : targetMs);
      pendingSeek.current = { targetMs: target, checks: 0 };
      try {
        player.currentTime = target / 1000;
      } catch {
        pendingSeek.current = null;
        return;
      }
      setPositionMs(target);
      setScrubMs(null);
    },
    [player],
  );
  const shownPositionMs = scrubMs ?? positionMs;

  // ─── The controls: up for 4 s after they show or are touched; a tap on the video shows them ───
  const [controlsVisible, setControlsVisible] = useState(true);
  const [controlsTouches, setControlsTouches] = useState(0);
  const showControls = useCallback(() => {
    setControlsVisible(true);
    setControlsTouches((count) => count + 1);
  }, []);
  useEffect(() => {
    if (!controlsVisible) return;
    const timer = setTimeout(() => setControlsVisible(false), CONTROLS_SHOW_MS);
    return () => clearTimeout(timer);
  }, [controlsVisible, controlsTouches]);
  /**
   * Pause or play: the controls' middle button, and a tap on the video, as the clips reel's (decided
   * 2026-10-20, Head of Engineering; until then a tap showed or hid the controls). Either shows the
   * controls for their 4 s, so after a tap on the video the skips and the bar are in reach.
   */
  const togglePlay = () => {
    showControls();
    if (!holdsThisShow) return;
    if (playing) {
      setPausedByShopper(true);
      return;
    }
    setPausedByShopper(false);
    // At the end of the recording, play means from the start.
    if (durationMs > 0 && shownPositionMs >= durationMs - 1000) seekTo(0);
    player.play();
  };

  // ─── What the show sells, and its chat ─────────────────────────────────────────────────────────
  const shoppingRead = useRef(new Map<string, ShowShopping>());
  const [shopping, setShopping] = useState<{ showId: string } & ShowShopping>({ showId: "", products: [], segments: [], recordLots: null });
  const showId = show?.id ?? null;
  const productIds = show?.productIds;
  const streamingId = show?.streamingId ?? null;
  useEffect(() => {
    if (!showId) return;
    const kept = shoppingRead.current.get(showId);
    if (kept) {
      setShopping({ showId, ...kept });
      return;
    }
    let stillThisShow = true;
    let everythingRead = true;
    const failed = (at: string) => (error: unknown) => {
      everythingRead = false;
      captureWarning(error, { at, feedId: showId });
      return [];
    };
    void Promise.all([
      productIds?.length ? shopify.products.byIds(productIds, { imageTransform: CARD_IMAGE }).catch(failed("replay.products")) : Promise.resolve([]),
      liveSelling.replays.segments(showId).catch(failed("replay.segments")),
      // The record lists the links the host added, which the feed doesn't, and the host's order.
      streamingId
        ? liveSelling.streams
            .byId(streamingId)
            .then((record) => record?.products ?? null)
            .catch((error: unknown) => {
              failed("replay.record")(error);
              return null;
            })
        : Promise.resolve(null),
    ]).then(([products, segments, recordLots]) => {
      const read: ShowShopping = { products, segments, recordLots };
      // Kept for the visit only when it all came back: a failed read is tried again when the shopper returns.
      if (everythingRead) shoppingRead.current.set(showId, read);
      if (stillThisShow) setShopping({ showId, ...read });
    });
    return () => {
      stillThisShow = false;
    };
  }, [showId, productIds, streamingId]);
  const products = shopping.showId === showId ? shopping.products : [];
  const segments = shopping.showId === showId ? shopping.segments : [];
  const recordLots = shopping.showId === showId ? shopping.recordLots : null;
  /** The shop in the host's order: the products and the links the host added among them. */
  const shopItems = useMemo(() => recordingShopItems(products, recordLots, toProductGid), [products, recordLots]);

  const onScreenItem = useMemo(() => {
    // Windows can overlap where the host went back to something: the last one is what they were on.
    const covering = segments.filter((segment) => shownPositionMs >= segment.startMs && shownPositionMs <= segment.endMs);
    const productId = covering.length ? covering[covering.length - 1].productGid : null;
    // A link's window is keyed by its lot's id, as a product's is.
    const windowKeyOf = (item: Product | ShowLink) => (isShowLink(item) ? toProductGid(item.id) : item.id);
    // Before the first window (a sale opens with a greeting), the first lot.
    return (productId ? shopItems.find((item) => windowKeyOf(item) === productId) : undefined) ?? shopItems[0] ?? null;
  }, [segments, shopItems, shownPositionMs]);
  const onScreenProduct = onScreenItem && !isShowLink(onScreenItem) ? onScreenItem : null;
  const onScreenLink = onScreenItem && isShowLink(onScreenItem) ? onScreenItem : null;
  const firstShownAt = useCallback(
    (productId: string) => segments.find((segment) => segment.productGid === productId)?.startMs ?? null,
    [segments],
  );

  const chatRead = useRef(new Map<string, ReplayComment[]>());
  const [chat, setChat] = useState<{ streamingId: string; comments: ReplayComment[] }>({ streamingId: "", comments: [] });
  useEffect(() => {
    if (!streamingId) return;
    const kept = chatRead.current.get(streamingId);
    if (kept) {
      setChat({ streamingId, comments: kept });
      return;
    }
    let stillThisShow = true;
    liveSelling.replays
      .comments(streamingId)
      .then((comments) => {
        chatRead.current.set(streamingId, comments);
        if (stillThisShow) setChat({ streamingId, comments });
      })
      .catch((error: unknown) => captureWarning(error, { at: "replay.comments", streamingId }));
    return () => {
      stillThisShow = false;
    };
  }, [streamingId]);
  const allComments = chat.streamingId === streamingId ? chat.comments : [];
  const saidSoFar = useMemo<ReplayCommentItem[]>(() => {
    let said = 0;
    while (said < allComments.length && allComments[said].atMs <= shownPositionMs) said += 1;
    return allComments.slice(Math.max(0, said - COMMENTS_SHOWN), said).map(({ comment }) => ({
      id: comment.id,
      author: comment.userName,
      text: comment.text,
      // The file writes the host's rows as "You": true on the console that recorded them.
      fromHost: comment.source === "HOST" || comment.userName === "You",
    }));
  }, [allComments, shownPositionMs]);
  const [chatHidden, setChatHidden] = useState(false);

  // A swipe is a new show: its own controls showing, its chat out.
  useEffect(() => {
    setChatHidden(false);
    showControls();
  }, [showId, showControls]);

  // ─── A view, once per recording per visit; never from the web preview ─────────────────────────
  // A recording back from the bubble was counted when it was opened: a round trip isn't a new view
  // (production's new Replay screen on every return counted another, the audit's L4).
  const counted = useRef<Set<string> | null>(null);
  if (!counted.current) counted.current = new Set(holdsThisShow && show ? [show.id] : []);
  useEffect(() => {
    const seen = counted.current;
    if (!showId || Platform.OS === "web" || !seen || seen.has(showId)) return;
    seen.add(showId);
    void liveSelling.replays.incrementViews(showId);
  }, [showId]);

  // ─── Buying: every add from this screen is credited to the recording ──────────────────────────
  const credit = useMemo<{ lineAttributes?: CartLineAttribute[]; addedFromShow?: AddedFromShow; attributionSource?: ShowCredit["attributionSource"] }>(
    () =>
      showId
        ? {
            lineAttributes: replayCartAttributesFor(showId),
            addedFromShow: { streamType: "replay", streamId: showId },
            // The show's streamingId, not `showId` (the replay's feed id): attribution groups a replay with its show.
            attributionSource: replayAttributionSourceFor(streamingId) ?? undefined,
          }
        : {},
    [showId, streamingId],
  );
  const analytics = useAnalytics();
  const quickAdd = useQuickAdd(quickAddRoutes(nav, { credit, track: analytics.track }));
  const openVariantPage = useCallback(
    (product: Product) => {
      if (!credit.lineAttributes) return;
      nav.navigate("VariantSelector", { handle: product.handle, ...credit });
    },
    [nav, credit],
  );
  const pickFromSheet = useCallback(
    (product: Product) => {
      // Shown in the recording: to where the host first showed it, playing, so the pitch goes on behind
      // the variant page. Never shown (no time window): the player is left exactly as it was, where it
      // was and playing or paused; only the variant page opens (2026-10-05, Head of Engineering).
      const startMs = firstShownAt(product.id);
      if (startMs != null) {
        seekTo(startMs);
        setPausedByShopper(false);
      }
      openVariantPage(product);
    },
    [firstShownAt, seekTo, setPausedByShopper, openVariantPage],
  );
  const share = useCallback((product: Product) => shareAddress(productShareUrl(product)), []);

  const nowProduct = useMemo<ReplayNowProduct | null>(
    () =>
      onScreenProduct
        ? {
            id: onScreenProduct.id,
            title: onScreenProduct.title,
            price: formatMoney(onScreenProduct.priceRange.min),
            imageUrl: onScreenProduct.featuredImage?.url ?? onScreenProduct.images[0]?.url ?? null,
          }
        : onScreenLink
          ? { id: onScreenLink.id, title: onScreenLink.title, price: onScreenLink.price, imageUrl: onScreenLink.imageUrl, isLink: true, canOpen: !!onScreenLink.url }
          : null,
    [onScreenProduct, onScreenLink],
  );
  const auctionProductIds = useMemo(() => products.filter(isAuctioned).map((product) => product.id), [products]);
  const poster = (replay: Replay | null): ReplayShow | null => (replay ? { id: replay.id, posterUrl: replay.thumbnailUrl } : null);

  const leave = useCallback(() => {
    if (nav.canGoBack()) nav.goBack();
    else nav.navigate("Tabs", { screen: "Home" });
  }, [nav]);
  // ✕: the show stops, with no bubble.
  const close = useCallback(() => {
    setClosing(true);
    stop();
    leave();
  }, [stop, leave]);
  // Picture-in-picture: the show shrinks into the bubble, and the shopper goes back.
  const shrinkIntoBubble = useCallback(() => {
    if (holdsVideo(videoUrl)) showBubble();
    leave();
  }, [holdsVideo, videoUrl, showBubble, leave]);
  // The cart opens under the bubble, so the show plays on over it, as production's; coming back here ends the bubble.
  const openCart = useCallback(() => {
    if (holdsVideo(videoUrl)) showBubble();
    nav.navigate("Cart");
  }, [holdsVideo, videoUrl, showBubble, nav]);
  /**
   * A link the host added (2026-10-19): inside the app, never the phone's browser (`screenForLink`: the
   * store's product or collection on its screen, any other https page in the app's web page with the
   * lot's title), the show in the bubble as for the cart; coming back here ends the bubble. Nothing for
   * one that isn't https.
   */
  const openLink = useCallback(
    (link: Pick<ReplayShopLink, "url" | "title">) => {
      const screen = screenForLink(link.url, link.title);
      if (!screen) return;
      if (holdsVideo(videoUrl)) showBubble();
      nav.navigate(screen.route, screen.params);
    },
    [holdsVideo, videoUrl, showBubble, nav],
  );

  const playerShown = !missing;
  const showing = !!show;
  return {
    /** The video is on screen: light status bar text over it. */
    darkBehindStatusBar: playerShown && onScreen,
    player: {
      visible: playerShown,
      show: poster(show),
      previousShow: poster(previousShow),
      nextShow: poster(nextShow),
      // Drawn only once the player holds this recording, a new view per recording: on web a view still
      // showing the last one would load the new one twice (from `replace`, then from React setting its
      // `src`), and the second load aborts the first's `play()` (an unhandled `AbortError` inside
      // expo-video's web player). And one view at a time: while the bubble has the video, none here.
      player: holdsThisShow && !bubbleShown ? player : null,
      // The poster stands in for the picture while the bubble has it (the screen sliding away, or under the cart).
      videoReady: videoReady && !bubbleShown,
      buffering: !closing && !!videoUrl && status !== "error" && (status === "loading" || !videoReady),
      // The reel's play mark while the shopper has paused it.
      paused: holdsThisShow && replayPlayer.pausedByShopper,
      onVideoFirstFrame: () => {
        if (holdsThisShow) markVideoReady();
      },
      onTapVideo: togglePlay,
      onSwipeToNext: () => goTo(nextShow),
      onSwipeToPrevious: () => goTo(previousShow),
    },
    header: {
      title: show?.title ?? null,
      muted,
      canMute: showing,
      // Something to shrink: the player holds this recording.
      canPip: holdsThisShow,
      cartCount: itemCount,
      onClose: close,
      onToggleMute: () => {
        replayPlayer.setMuted(!muted);
        showControls();
      },
      onPip: shrinkIntoBubble,
      onCart: openCart,
    },
    controls: {
      visible: showing && controlsVisible,
      positionMs: shownPositionMs,
      durationMs,
      playing,
      onScrub: (atMs: number) => {
        setScrubMs(atMs);
        showControls();
      },
      onSeek: (atMs: number) => {
        seekTo(atMs);
        showControls();
      },
      onSkip: (changeMs: number) => {
        // From the time last asked for, so tapping +10 twice adds up while the first is still seeking.
        seekTo((pendingSeek.current?.targetMs ?? shownPositionMs) + changeMs);
        showControls();
      },
      onTogglePlay: togglePlay,
    },
    nowCard: {
      visible: showing,
      product: nowProduct,
      favorite: !!onScreenProduct && wishlist.has(onScreenProduct.id),
      onOpen: () => {
        if (onScreenProduct) openVariantPage(onScreenProduct);
        else if (onScreenLink) openLink(onScreenLink);
      },
      onToggleFavorite: () => {
        if (onScreenProduct) void wishlist.toggle(onScreenProduct);
      },
      onShare: () => {
        if (onScreenProduct) void share(onScreenProduct);
        else if (onScreenLink) void shareAddress(onScreenLink.url);
      },
    },
    comments: {
      visible: showing,
      comments: saidSoFar,
      hasChat: allComments.length > 0,
      hidden: chatHidden,
      onToggleHidden: () => setChatHidden((wasHidden) => !wasHidden),
    },
    shopBar: {
      visible: showing,
      products: shopItems,
      onScreenProductId: onScreenItem?.id ?? null,
      favoriteIds: wishlist.ids,
      auctionProductIds,
      onPressProduct: pickFromSheet,
      onOpenLink: openLink,
      onToggleFavorite: (product: Product) => void wishlist.toggle(product),
      onQuickAdd: quickAdd.add,
      addingProductIds: quickAdd.addingProductIds,
    },
    missing: {
      visible: missing,
      onAction: () => nav.navigate("Tabs", { screen: "Home" }),
    },
  };
}
