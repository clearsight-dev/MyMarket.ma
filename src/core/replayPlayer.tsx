import type { Replay } from "@tiledev/sdk-apptile-live-selling";
import { useVideoPlayer, type VideoPlayer, type VideoPlayerStatus } from "expo-video";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState, Platform } from "react-native";

/** The poster comes off by now even if the video never says it has a picture. */
const POSTER_AT_MOST_MS = 4000;
/** Web: how long after the video moves to another view it is played again (see the play effect). */
const WEB_PLAY_AGAIN_MS = 300;
/**
 * A recording starts with sound on a phone, as old Amore. Browsers refuse to start a video with sound
 * before the visitor has touched the page (Chrome's autoplay policy; the dashboard preview opens screens
 * without a tap, and the refusal is an unhandled `NotAllowedError` inside expo-video's web `play()`), so
 * on web it starts muted, the sound button a tap away.
 */
const STARTS_MUTED = Platform.OS === "web";

export interface ReplayPlayerState {
  /** The app's one video player for recorded shows: the Replay screen and the bubble both draw it. */
  player: VideoPlayer;
  /** The recording the player holds, or null when it holds nothing. */
  recording: Replay | null;
  /** That recording's video, the player's source. */
  videoUrl: string | null;
  /** The video has its first picture, so a poster over it can come off. */
  videoReady: boolean;
  status: VideoPlayerStatus;
  playing: boolean;
  muted: boolean;
  /** The shopper paused the recording; a new recording starts unpaused. */
  pausedByShopper: boolean;
  /** The floating bubble shows the video, over whatever screen is open. */
  bubbleShown: boolean;
  /** Puts this recording in the player, from the start. Nothing changes if the player already holds it. */
  openRecording: (recording: Replay) => void;
  /** Whether the player holds this video now (read at the moment it is asked, not at the last render). */
  holdsVideo: (videoUrl: string | null) => boolean;
  /** Pauses, takes the video out of the player and closes the bubble. */
  stop: () => void;
  /** The video moves into the bubble. Nothing happens when the player holds nothing. */
  showBubble: () => void;
  /** The bubble closes and the video goes on playing, for the Replay screen to show. */
  hideBubble: () => void;
  setMuted: (muted: boolean) => void;
  setPausedByShopper: (paused: boolean) => void;
  /** A view drew the video's first picture. */
  markVideoReady: () => void;
  /** A Replay screen (its route key) is on show with the player's recording, or no longer is. */
  setScreenShowing: (screenKey: string, showing: boolean) => void;
  /** A Replay screen closed: the video stops, unless the bubble or another Replay screen shows it. */
  screenClosed: (screenKey: string) => void;
}

const ReplayPlayerContext = createContext<ReplayPlayerState | null>(null);

/** The app's replay player, for the Replay screen's hook and the bubble. Only inside `ReplayPlayerProvider`. */
export function useReplayPlayer(): ReplayPlayerState {
  const value = useContext(ReplayPlayerContext);
  if (!value) throw new Error("useReplayPlayer must be used inside ReplayPlayerProvider");
  return value;
}

/**
 * The app's one player for recorded shows (production Amber's `ReplayPipProvider`, rebuilt; decided
 * 2026-10-05, Head of Engineering: a picture-in-picture button and a cart on the Replay screen, with an
 * in-app bubble). Mounted in App.tsx above the navigator, because the bubble outlives the screen that
 * opened it: a player made in the screen is released when the screen closes, which is exactly when the
 * bubble needs it. The Replay screen borrows it (`useReplayPage`); nothing is loaded until a recording
 * is opened, so a session that never opens one has an idle player and no requests.
 *
 * - **One recording at a time,** one source per recording: opening the one the player already holds
 *   changes nothing, so a recording coming back from the bubble plays on where it was.
 * - **When it plays:** it holds a recording, the shopper hasn't paused it, and something shows it, the
 *   bubble or the Replay screen of that recording while that screen is on show (a sheet over it, like
 *   the variant page, counts as on show). Anything else pauses it.
 * - **One view at a time:** while the bubble is up only the bubble draws the video; the Replay screen
 *   draws it again once the bubble closes. A second view on the same player would have two native
 *   views competing for it.
 * - **Stopping** (the bubble's ✕, the screen's close, the recording ending in the bubble, or the last
 *   Replay screen closing with no bubble) pauses, takes the video out, closes the bubble and puts the
 *   sound back to how a recording starts.
 * - **On web** a view is a `<video>` element of its own that starts at 0, so moving between the screen
 *   and the bubble carries the time across by hand.
 * - **No system picture-in-picture**: it needs expo-video's picture-in-picture flag, the audio
 *   background mode and a native build (docs/ARCHITECTURE.md, "Replay today").
 */
export function ReplayPlayerProvider({ children }: { children: ReactNode }) {
  const player = useVideoPlayer(null, (created) => {
    created.loop = false;
    // Muted from the start on web: the first source starts playing as it is applied.
    created.muted = STARTS_MUTED;
  });

  const [recording, setRecording] = useState<Replay | null>(null);
  const [bubbleShown, setBubbleShown] = useState(false);
  /** The route key of the Replay screen on show with the player's recording, if one is. */
  const [screenShowingKey, setScreenShowingKey] = useState<string | null>(null);
  const [muted, setMuted] = useState(STARTS_MUTED);
  const [pausedByShopper, setPausedByShopper] = useState(false);
  const [playing, setPlaying] = useState(player.playing);
  const [status, setStatus] = useState<VideoPlayerStatus>(player.status);
  const [videoReady, setVideoReady] = useState(false);

  const videoUrl = recording?.videoUrl ?? null;
  const shouldPlay = !!videoUrl && !pausedByShopper && (bubbleShown || screenShowingKey !== null);

  // Read by callbacks the moment they run: a screen closing straight after `showBubble`, or a load
  // finishing, must see what was just decided, not the last render.
  const videoUrlNow = useRef<string | null>(null);
  const bubbleShownNow = useRef(false);
  const screenShowingKeyNow = useRef<string | null>(null);
  const shouldPlayNow = useRef(shouldPlay);
  shouldPlayNow.current = shouldPlay;
  /** The status the player reports next belongs to this source only once it has left the last one's "ready". */
  const statusIsThisSource = useRef(false);
  /** Web only: where the video was when it moved between the screen and the bubble, for the new view. */
  const handover = useRef<{ videoUrl: string; atSeconds: number } | null>(null);

  const timeNow = useCallback(() => {
    try {
      return player.currentTime || 0;
    } catch {
      return 0;
    }
  }, [player]);

  const openRecording = useCallback(
    (next: Replay) => {
      const nextUrl = next.videoUrl;
      if (!nextUrl || videoUrlNow.current === nextUrl) return;
      videoUrlNow.current = nextUrl;
      handover.current = null;
      statusIsThisSource.current = player.status !== "readyToPlay";
      setVideoReady(false);
      setPausedByShopper(false);
      setRecording(next);
      player
        .replaceAsync(nextUrl)
        .then(() => {
          if (videoUrlNow.current === nextUrl && shouldPlayNow.current) player.play();
        })
        // A source that won't open reports `error` through its status.
        .catch(() => undefined);
    },
    [player],
  );

  const holdsVideo = useCallback((url: string | null) => !!url && videoUrlNow.current === url, []);

  const stop = useCallback(() => {
    const held = videoUrlNow.current;
    videoUrlNow.current = null;
    bubbleShownNow.current = false;
    handover.current = null;
    try {
      player.pause();
    } catch {
      // Already released (the app is closing).
    }
    if (held) void player.replaceAsync(null).catch(() => undefined);
    setRecording(null);
    setBubbleShown(false);
    setPausedByShopper(false);
    setVideoReady(false);
    setMuted(STARTS_MUTED);
  }, [player]);

  const showBubble = useCallback(() => {
    if (!videoUrlNow.current || bubbleShownNow.current) return;
    handover.current = { videoUrl: videoUrlNow.current, atSeconds: timeNow() };
    bubbleShownNow.current = true;
    setBubbleShown(true);
  }, [timeNow]);

  const hideBubble = useCallback(() => {
    if (!bubbleShownNow.current) return;
    if (videoUrlNow.current) handover.current = { videoUrl: videoUrlNow.current, atSeconds: timeNow() };
    bubbleShownNow.current = false;
    setBubbleShown(false);
  }, [timeNow]);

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
      // Nothing left to show the video: it stops rather than stay loaded, paused, out of sight.
      if (!bubbleShownNow.current && screenShowingKeyNow.current === null) stop();
    },
    [setScreenShowing, stop],
  );

  const markVideoReady = useCallback(() => setVideoReady(true), []);

  // Web: the view that now shows the video is a new `<video>` element at 0; it starts where the last
  // one was. Declared before the play effect, so the time is set before it plays.
  useEffect(() => {
    const moved = handover.current;
    handover.current = null;
    if (Platform.OS !== "web" || !moved || moved.videoUrl !== videoUrlNow.current) return;
    try {
      player.currentTime = moved.atSeconds;
    } catch {
      // No view yet: it starts from the beginning.
    }
  }, [player, bubbleShown, screenShowingKey]);

  // Also when the view showing it changes: on web the player plays through the view it is shown in.
  useEffect(() => {
    if (!videoUrl) return;
    if (!shouldPlay) {
      player.pause();
      return;
    }
    player.play();
    if (Platform.OS !== "web") return;
    // Web: the `<video>` element that just went away pauses as the browser removes it, and expo-video's
    // web player passes that pause on to every view it has, the new one included (seen in the preview:
    // the bubble came up paused). Played again once that has happened.
    const timer = setTimeout(() => {
      if (shouldPlayNow.current) player.play();
    }, WEB_PLAY_AGAIN_MS);
    return () => clearTimeout(timer);
  }, [player, videoUrl, shouldPlay, bubbleShown, screenShowingKey]);

  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  // The phone pauses the video when the app goes to the background; coming back picks it up again.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && shouldPlayNow.current) player.play();
    });
    return () => subscription.remove();
  }, [player]);

  useEffect(() => {
    const playingChange = player.addListener("playingChange", ({ isPlaying }) => setPlaying(isPlaying));
    const statusChange = player.addListener("statusChange", ({ status: next }) => {
      setStatus(next);
      if (next !== "readyToPlay") statusIsThisSource.current = true;
      else if (statusIsThisSource.current) setVideoReady(true);
    });
    // The bubble outlives the screen, so nothing else would take it down at the end of the recording:
    // it would sit over the app on a frozen last frame.
    const ended = player.addListener("playToEnd", () => {
      if (bubbleShownNow.current) stop();
    });
    return () => {
      playingChange.remove();
      statusChange.remove();
      ended.remove();
    };
  }, [player, stop]);

  // The poster's backstop, unless the video failed: then the poster stays rather than a black picture.
  useEffect(() => {
    if (videoReady || !videoUrl || status === "error") return;
    const timer = setTimeout(() => setVideoReady(true), POSTER_AT_MOST_MS);
    return () => clearTimeout(timer);
  }, [videoReady, videoUrl, status]);

  const value = useMemo<ReplayPlayerState>(
    () => ({
      player,
      recording,
      videoUrl,
      videoReady,
      status,
      playing,
      muted,
      pausedByShopper,
      bubbleShown,
      openRecording,
      holdsVideo,
      stop,
      showBubble,
      hideBubble,
      setMuted,
      setPausedByShopper,
      markVideoReady,
      setScreenShowing,
      screenClosed,
    }),
    [
      player,
      recording,
      videoUrl,
      videoReady,
      status,
      playing,
      muted,
      pausedByShopper,
      bubbleShown,
      openRecording,
      holdsVideo,
      stop,
      showBubble,
      hideBubble,
      markVideoReady,
      setScreenShowing,
      screenClosed,
    ],
  );

  return <ReplayPlayerContext.Provider value={value}>{children}</ReplayPlayerContext.Provider>;
}
