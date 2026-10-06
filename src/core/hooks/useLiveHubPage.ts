import { useFocusEffect, useIsFocused, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { canPlayInCard, useLiveSelling, useLiveSession, useOngoingLive, useReplays } from "@tiledev/sdk-apptile-live-selling";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LiveNowShow, ReplayGridItem } from "@/components/modules";

/** Recordings per read: the gateway's own page size, as old Amore. */
const PAGE_SIZE = 20;

/**
 * Everything the Live tab wires, so the screen stays plain tiles.
 *
 * - **The show on air** is the SDK's one app-wide read (`useOngoingLive`, the same one Home's rail
 *   shows). Its card (`LiveNowCard01`) plays it muted over its poster (decided 2026-10-05, Head of
 *   Engineering) when the app's live session (`AppLiveSessionProvider`) is in its room and playing,
 *   this tab is on show and the show isn't in the bubble (the SDK's `canPlayInCard`); the session's
 *   viewer count shows once the room has said it. A tap opens it (`Live`). "Live now" and the card show
 *   only while a show is on air.
 * - **The recordings** are the SDK's `useReplays`, playable ones only, a page of 20 at a time: the grid
 *   asks for the next page half a screen from the end, through the whole archive (332 on 2026-10-05;
 *   old Amore stopped at the first 20). One ask at a time; the SDK moves each ask on by what the gateway
 *   sent, so no page is asked for twice and an empty page ends the archive. A tap opens the recording
 *   (`Replay`).
 * - **Rehearsals are hidden** by the SDK (`hiddenShows`, src/core/liveSelling.tsx): a show titled with
 *   `apptiletest` is the team practising, seen only by a shopper signed in with an `@apptile.io` email.
 *   Live and recorded alike: the SDK leaves it out of the show on air and the recordings. When
 *   everything read so far was left out and the archive goes on, the hook reads on by itself rather
 *   than say "No shows yet".
 * - **Refreshed on focus and on pull.** Each visit reads the show on air again. A return visit also
 *   reads the recordings' first page again, unless the shopper has scrolled past it: `useReplays`'
 *   refresh keeps only the first page, so it would drop the pages below and the shopper's place. A pull
 *   reads both again.
 * - **Empty and failed** are the screen's own states in place of the grid: "No shows yet" (Start
 *   Shopping goes Home) and "Couldn't load the shows" (Try again). Never while a show is on air: the
 *   grid stays, so the live card is the page, rather than say "No shows yet" over a running show.
 */
export function useLiveHubPage() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const isFocused = useIsFocused();
  const { ready } = useLiveSelling();
  const session = useLiveSession();
  const onAir = useOngoingLive();
  const recordings = useReplays({ pageSize: PAGE_SIZE, playableOnly: true });
  const { refresh: refreshOnAir } = onAir;
  // `hasRead`: the first read has finished; until then an empty list is still loading, not "No shows yet".
  const { refresh: refreshRecordings, loadMore, hasRead, hasMore, loading, error } = recordings;

  const shows = useMemo<ReplayGridItem[]>(
    () =>
      recordings.replays.map((replay) => ({
        id: replay.id,
        title: replay.title,
        thumbnailUrl: replay.thumbnailUrl,
        viewCount: replay.viewCount,
        publishedAt: replay.publishedAt,
      })),
    [recordings.replays],
  );

  const onAirShow = onAir.liveNow;
  // The app's live session is in this show's room: the card can play it and knows its viewers.
  const sessionInTheRoom = !!onAirShow && session.stream?.streamingId === onAirShow.streamingId;
  const viewerCount = sessionInTheRoom && session.viewerCount > 0 ? session.viewerCount : null;
  const live = useMemo<LiveNowShow | null>(
    () =>
      onAirShow
        ? {
            title: onAirShow.title,
            thumbnailUrl: onAirShow.thumbnailUrl,
            startedAtMs: onAirShow.startedAtMs,
            viewerCount,
            productCount: onAirShow.products.length,
            isAuction: onAirShow.isAuction,
          }
        : null,
    [onAirShow, viewerCount],
  );

  // The next page, only once the first read has finished and no read is running. Asked once at a time:
  // `useReplays` moves its offset on with every answer, so two asks at once would skip a page. Not
  // after a first read that failed with nothing to show: the failed state's Try again reads again.
  const [loadingNextPage, setLoadingNextPage] = useState(false);
  const askingForNextPage = useRef(false);
  const loadNextPage = useCallback(() => {
    if (askingForNextPage.current || !ready || !hasRead || !hasMore || loading || (!!error && shows.length === 0)) return;
    askingForNextPage.current = true;
    setLoadingNextPage(true);
    void loadMore().finally(() => {
      askingForNextPage.current = false;
      setLoadingNextPage(false);
    });
  }, [ready, hasRead, hasMore, loading, error, shows.length, loadMore]);

  // Everything read so far was left out (a rehearsal this shopper can't see), and the store has more: read on.
  const readingOn = shows.length === 0 && hasRead && hasMore && !error;
  useEffect(() => {
    if (readingOn && !loading) loadNextPage();
  }, [readingOn, loading, loadNextPage]);

  const [pulling, setPulling] = useState(false);
  const refreshAll = useCallback(() => Promise.all([refreshOnAir(), refreshRecordings()]), [refreshOnAir, refreshRecordings]);
  const pullToRefresh = useCallback(() => {
    setPulling(true);
    void refreshAll().finally(() => setPulling(false));
  }, [refreshAll]);

  // On focus: read with what the screen has at that moment. Kept in a ref, so the focus callback keeps
  // one identity (a new one re-runs it while the tab is on screen).
  const latest = useRef({ ready, loading, shownCount: recordings.replays.length, refreshOnAir, refreshRecordings });
  latest.current = { ready, loading, shownCount: recordings.replays.length, refreshOnAir, refreshRecordings };
  const visitedBefore = useRef(false);
  useFocusEffect(
    useCallback(() => {
      const firstVisit = !visitedBefore.current;
      visitedBefore.current = true;
      const screen = latest.current;
      if (!screen.ready) return; // The SDK's hooks read by themselves once it is ready.
      void screen.refreshOnAir();
      // The first visit's recordings are `useReplays`' own first read.
      if (!firstVisit && !screen.loading && screen.shownCount <= PAGE_SIZE) void screen.refreshRecordings();
    }, []),
  );

  const firstLoad = !hasRead || (loading && shows.length === 0) || readingOn;
  const nothingToShow = !firstLoad && shows.length === 0;
  // Never over a show on air: the grid stays, with the live card.
  const noShows = nothingToShow && !error && !live;
  const loadFailed = nothingToShow && !!error && !live;

  return {
    grid: {
      hidden: noShows || loadFailed,
      replays: shows,
      loading: firstLoad,
      loadingMore: loadingNextPage && shows.length > 0,
      refreshing: pulling,
      onRefresh: pullToRefresh,
      onEndReached: loadNextPage,
      onPressReplay: (replay: ReplayGridItem) => nav.navigate("Replay", { feedId: replay.id }),
    },
    liveHeading: { visible: !!live },
    liveCard: {
      live,
      // One surface at a time: not while the bubble has the show, or another screen is over this tab.
      videoActive: canPlayInCard({ session, show: onAirShow, screenOnShow: isFocused }),
      onPress: () => {
        if (onAirShow) nav.navigate("Live", { streamId: onAirShow.streamingId });
      },
    },
    pastHeading: { visible: shows.length > 0 },
    noShows: {
      visible: noShows,
      onAction: () => nav.navigate("Tabs", { screen: "Home" }),
    },
    loadFailed: {
      visible: loadFailed,
      onAction: () => void refreshAll(),
    },
  };
}
