/**
 * The app's one player for pre-recorded shows (docs/pre-recorded-live.md, "The bubble and the phone's
 * window"), as the SDK's `ReplayPlayerProvider` is for recordings. Mounted above the navigator, because the
 * bubble outlives the screen that opened it: a player made in the screen is released as the screen closes,
 * which is exactly when the bubble needs it. Pre Record Live borrows it (`usePreRecordedLivePage`), and
 * `PreRecordedBubble` draws it.
 *
 * - **One show at a time.** `watch` with the show already held changes nothing, so a show coming back from
 *   the bubble plays on; another show takes the player's place and the bubble closes.
 * - **When it plays:** on air by the shared clock (`usePreRecordedPlayback`), and something shows it: the
 *   bubble, or Pre Record Live while on show (a sheet over it counts). Anything else pauses it.
 * - **One view at a time:** while the bubble is up only the bubble draws the video.
 * - **Stopping** (the bubble's ✕, the screen closing with no bubble, the show ending while in the bubble)
 *   takes the video out and closes the bubble.
 * - **Ended while in the bubble.** The comment room belongs to the screen, so with the screen gone the
 *   show's record is read again every `RECHECK_MS`: ended early from the dashboard, the bubble closes.
 * - **The phone's own window.** Put away with the show on screen or in the bubble, the phone takes it into
 *   a window (`systemWindow.ts`); with no window a moment later it pauses, and picks up at the shared moment
 *   on return. Closing the window with the app away pauses it too.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";

import { usePreRecordedPlayback, type PreRecordedPlayback } from "@/core/hooks/usePreRecordedPlayback";
import { checkShow, type PreRecordedShow } from "@/core/services/preRecorded";
import { backgroundGuard } from "@/core/services/preRecorded/systemWindow";

/** How often the show is read again while only the bubble or the phone's window has it. */
export const RECHECK_MS = 20_000;

/** Nothing to play: an idle player with no source. */
const NO_SHOW: PreRecordedShow = {
  streamingId: "",
  title: "",
  posterUrl: null,
  status: 1,
  startMs: 0,
  durationMs: 0,
  playbackUrl: "",
  videoReady: false,
  wsUrl: null,
  productIds: [],
  lotNumbers: {},
  schedule: [],
  viewerMultiplier: 1,
  replayFeedId: null,
};

export interface PreRecordedPlayer {
  /** The show the player holds, or null. */
  show: PreRecordedShow | null;
  /** Its video and where it is: for the show the player holds only (check `show`). */
  playback: PreRecordedPlayback;
  bubbleShown: boolean;
  muted: boolean;
  setMuted: (muted: boolean) => void;
  /** Hold this show (the screen, on arrival and as its record is read again). */
  watch: (show: PreRecordedShow) => void;
  /** The show's room said it is over (the brand ended it from the dashboard). */
  roomEnded: (streamingId: string) => void;
  /** Into the bubble, when the held show is on air. Says whether it went. */
  shrink: (streamingId?: string) => boolean;
  hideBubble: () => void;
  stop: () => void;
  /** The screen with the route key `screenKey` is on show (or not). */
  setScreenShowing: (screenKey: string, showing: boolean) => void;
  /** The screen closed: the show stops unless the bubble has it. */
  screenClosed: (screenKey: string) => void;
  /** The phone's window took the picture, or gave it back. */
  noteSystemWindow: (shown: boolean) => void;
}

const PreRecordedPlayerContext = createContext<PreRecordedPlayer | null>(null);

/** The app's pre-recorded player. Only inside `PreRecordedPlayerProvider`. */
export function usePreRecordedPlayer(): PreRecordedPlayer {
  const value = useContext(PreRecordedPlayerContext);
  if (!value) throw new Error("usePreRecordedPlayer must be used inside PreRecordedPlayerProvider");
  return value;
}

export function PreRecordedPlayerProvider({ children }: { children: ReactNode }) {
  const [show, setShow] = useState<PreRecordedShow | null>(null);
  const [bubbleShown, setBubbleShown] = useState(false);
  const [screenShowingKey, setScreenShowingKey] = useState<string | null>(null);
  const [endedId, setEndedId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [awayPaused, setAwayPaused] = useState(false);

  // Read by callbacks the moment they run: a screen closing straight after `shrink` must see the bubble.
  const showNow = useRef<PreRecordedShow | null>(null);
  const bubbleShownNow = useRef(false);
  const screenShowingKeyNow = useRef<string | null>(null);
  const inWindow = useRef(false);
  /**
   * The app's state as last reported (AppState's own `currentState` lags on some phones). React Native 0.88
   * types `currentState` as possibly empty before the first report.
   */
  const appStateNow = useRef<string | null | undefined>(AppState.currentState);

  const held = show ?? NO_SHOW;
  const active = !!show && !awayPaused && (bubbleShown || screenShowingKey !== null);
  const playback = usePreRecordedPlayback(held, { active, muted, ended: !!show && endedId === show.streamingId });
  const phaseNow = useRef(playback.phase);
  phaseNow.current = playback.phase;

  const stop = useCallback(() => {
    showNow.current = null;
    bubbleShownNow.current = false;
    setShow(null);
    setBubbleShown(false);
    setEndedId(null);
    setMuted(false);
  }, []);

  const watch = useCallback((next: PreRecordedShow) => {
    const was = showNow.current;
    showNow.current = next;
    setShow(next);
    if (was?.streamingId !== next.streamingId) {
      bubbleShownNow.current = false;
      setBubbleShown(false);
      setEndedId(null);
    }
  }, []);

  const roomEnded = useCallback((streamingId: string) => setEndedId(streamingId), []);

  const shrink = useCallback((streamingId?: string) => {
    const current = showNow.current;
    if (!current || (streamingId && current.streamingId !== streamingId) || phaseNow.current !== "live") return false;
    bubbleShownNow.current = true;
    setBubbleShown(true);
    return true;
  }, []);

  const hideBubble = useCallback(() => {
    if (!bubbleShownNow.current) return;
    bubbleShownNow.current = false;
    setBubbleShown(false);
  }, []);

  const setScreenShowing = useCallback((screenKey: string, showing: boolean) => {
    if (showing) {
      screenShowingKeyNow.current = screenKey;
      setScreenShowingKey(screenKey);
    } else if (screenShowingKeyNow.current === screenKey) {
      screenShowingKeyNow.current = null;
      setScreenShowingKey(null);
    }
  }, []);

  const screenClosed = useCallback(
    (screenKey: string) => {
      setScreenShowing(screenKey, false);
      if (!bubbleShownNow.current && screenShowingKeyNow.current === null) stop();
    },
    [setScreenShowing, stop]
  );

  const noteSystemWindow = useCallback((shown: boolean) => {
    inWindow.current = shown;
    // The window closed with the app still away: nothing shows the show, so its sound stops too.
    if (!shown && appStateNow.current === "background") setAwayPaused(true);
  }, []);

  // Put away: the phone's window may take the video; with none a moment later, it pauses until the app is back.
  useEffect(() => {
    const guard = backgroundGuard({
      inWindow: () => inWindow.current,
      away: () => setAwayPaused(true),
      back: () => setAwayPaused(false),
    });
    const subscription = AppState.addEventListener("change", (state) => {
      appStateNow.current = state;
      guard.appStateChanged(state);
    });
    return () => {
      subscription.remove();
      guard.stop();
    };
  }, []);

  // The bubble outlives the screen, so nothing else would take it down when the show is over.
  const onlyBubble = bubbleShown && !!show;
  useEffect(() => {
    if (onlyBubble && playback.phase === "ended") stop();
  }, [onlyBubble, playback.phase, stop]);

  // Ended early from the dashboard while only the bubble has it: the record says so.
  const bubbleShowId = bubbleShown && show ? show.streamingId : null;
  useEffect(() => {
    if (!bubbleShowId) return;
    const timer = setInterval(() => {
      checkShow(bubbleShowId, 0)
        .then((read) => {
          if (read && showNow.current?.streamingId === bubbleShowId) watch(read);
        })
        .catch(() => undefined);
    }, RECHECK_MS);
    return () => clearInterval(timer);
  }, [bubbleShowId, watch]);

  const value = useMemo<PreRecordedPlayer>(
    () => ({
      show,
      playback,
      bubbleShown,
      muted,
      setMuted,
      watch,
      roomEnded,
      shrink,
      hideBubble,
      stop,
      setScreenShowing,
      screenClosed,
      noteSystemWindow,
    }),
    [show, playback, bubbleShown, muted, watch, roomEnded, shrink, hideBubble, stop, setScreenShowing, screenClosed, noteSystemWindow]
  );

  return <PreRecordedPlayerContext.Provider value={value}>{children}</PreRecordedPlayerContext.Provider>;
}
