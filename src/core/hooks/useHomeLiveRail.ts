import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import { canPlayInCard, useLiveSession, useOngoingLive, useReplays } from "@tiledev/sdk-apptile-live-selling";
import { useCallback } from "react";

/**
 * Home's live rail: the show on air and the recent recordings, read again whenever the shopper asks
 * the page to be fresh (found 2026-10-05: Home's pull-to-refresh re-read only the product grid, so a
 * show that had just gone live, or just ended, kept its old state until the slow global poll).
 *
 * - **Pull to refresh** re-reads the show on air and the first page of recordings, alongside the
 *   grid's own refresh (`refreshWith`).
 * - **Each visit** re-reads the show on air (the recordings keep their place).
 * - **The live card plays the show, muted** (`videoActive`, fixed 2026-10-05: it showed only the
 *   poster, and Amore's posters are mostly the wide, transparent Apptile logo, which read as a broken
 *   image). The SDK's `canPlayInCard`, the Live tab card's rule (`useLiveHubPage`): the app's live
 *   session is in this show's room and playing, Home is on show, and the show isn't in the bubble.
 *   - **One picture at a time.** "Home is on show" is `useIsFocused`, true only while this tab is the
 *     one showing, its bottom tab is selected and no screen is pushed over the tabs. Exactly one screen
 *     is focused at a time, so Home's card, the Live tab's card (tabs stay mounted) and the Live screen
 *     never claim together; the bubble claims only while the session's `pipMode` isn't "none", which
 *     every other surface waits for.
 * - **Rehearsals** (`apptiletest`) a shopper can't see are never on the rail, live or recorded: the
 *   SDK leaves them out of the show on air and the recordings (`hiddenShows`, src/core/liveSelling.tsx;
 *   since "SDK move 5", 2026-10-06; until then Home listed them and only never played one).
 *
 * The show on air is the SDK's one app-wide store, so the "We are live now!" banner and the Live tab
 * follow the same read.
 */
export function useHomeLiveRail() {
  const isFocused = useIsFocused();
  const session = useLiveSession();
  const { liveNow, refresh: refreshOnAir } = useOngoingLive();
  const { replays, refresh: refreshRecordings } = useReplays({ pageSize: 20, playableOnly: true });

  useFocusEffect(
    useCallback(() => {
      void refreshOnAir();
    }, [refreshOnAir]),
  );

  /** The grid's own refresh plus the live rail's, as one pull. */
  const refreshWith = useCallback(
    (refreshGrid?: () => unknown) => () =>
      Promise.all([Promise.resolve(refreshGrid?.()), refreshOnAir(), refreshRecordings()]).then(() => undefined),
    [refreshOnAir, refreshRecordings],
  );

  const videoActive = canPlayInCard({ session, show: liveNow, screenOnShow: isFocused });

  return { live: liveNow, videoActive, replays, refreshWith };
}
