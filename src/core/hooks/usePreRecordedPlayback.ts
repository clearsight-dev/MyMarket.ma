/**
 * A pre-recorded show's video, at the same moment for every viewer.
 *
 * - **The moment** is the server's clock minus the show's start (`serverNow`, synced from each gateway
 *   answer and each room `hello`), so a phone whose own clock is minutes out still plays in step.
 * - **Keeping to it**, once a second while on show (`driftAction`): within half a second it is left
 *   alone; up to three seconds it plays 5% faster or slower until back within a quarter second; beyond
 *   that it seeks, once the moment has loaded.
 * - **Buffering** is waited out: a seek then would throw away what has loaded and start it again, which on
 *   a weak connection never ends.
 * - **Not on show** (`active` false: nothing shows it, or the app is away with no window): paused, and
 *   seeked back to the moment on return, as a live show would have gone on without the shopper.
 * - **Held by the app** (`PreRecordedPlayerProvider`), not by the screen, so the bubble and the phone's
 *   window can carry it on after the screen closes.
 * - **Ended** when the video has played out, when the record says so, or when the show's room says so
 *   (`ended`: the brand ended it early from the dashboard). Paused at once, and the player shows the ended
 *   cover, as a Zego show's does when its host ends it.
 * - **Which product is on screen** follows the same clock (`activeSegmentAt` over the show's schedule),
 *   so it changes at the planned second for everyone, whether or not this phone's video has caught up.
 */
import { useVideoPlayer, type VideoPlayer } from "expo-video";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import {
  activeSegmentAt,
  canSeekTo,
  driftAction,
  expectedPositionS,
  preRecordedPhase,
  serverNow,
  type PreRecordedPhase,
  type PreRecordedShow,
} from "@/core/services/preRecorded";

/** As the Live player tile draws it (`LivePlayerStatus`). */
export type PreRecordedPlayerStatus = "connecting" | "waitingForHost" | "playing" | "ended" | "error";

export const PLAYBACK_TICK_MS = 1_000;

export interface PreRecordedPlayback {
  player: VideoPlayer;
  phase: PreRecordedPhase;
  status: PreRecordedPlayerStatus;
  /** The bare id of the product the schedule has on screen now, or null. */
  scheduledProductId: string | null;
}

export function usePreRecordedPlayback(
  show: PreRecordedShow,
  { active, muted, ended = false }: { active: boolean; muted: boolean; ended?: boolean }
): PreRecordedPlayback {
  const player = useVideoPlayer(show.videoReady ? show.playbackUrl : null, (created) => {
    created.loop = false;
    created.muted = muted;
    // The phone's own window (systemWindow.ts): on iOS expo-video pauses every player as the app goes to the
    // background unless its view is already in a window, which races the window opening; kept active, the
    // show reaches the window, and the provider's guard pauses it if none opens. iOS also opens no window
    // over a mixable audio session.
    if (Platform.OS === "ios") created.staysActiveInBackground = true;
    if (Platform.OS !== "web") created.audioMixingMode = "doNotMix";
  });

  const phaseNow = () => (ended ? "ended" : preRecordedPhase(show.startMs, show.durationMs, serverNow(), show.status));
  const [phase, setPhase] = useState<PreRecordedPhase>(phaseNow);
  const [picture, setPicture] = useState<"loading" | "playing" | "error">("loading");
  const [scheduledProductId, setScheduledProductId] = useState<string | null>(null);
  /** A rate change is under way (`driftAction`'s `correcting`). */
  const correcting = useRef(false);
  /** Told to play and not paused since: not playing then means it is buffering (or the phone paused it). */
  const started = useRef(false);

  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  // The clock: once a second, and at once when the video becomes ready.
  const tickRef = useRef<() => void>(() => undefined);
  tickRef.current = () => {
    const now = serverNow();
    const next: PreRecordedPhase = ended ? "ended" : preRecordedPhase(show.startMs, show.durationMs, now, show.status);
    setPhase(next);
    const positionMs = Math.max(0, now - show.startMs);
    setScheduledProductId(activeSegmentAt(show.schedule, positionMs)?.productId ?? null);

    if (!active || next !== "live") {
      // Also while it is still buffering, or it would start by itself once loaded.
      if (player.playing || started.current) player.pause();
      started.current = false;
      return;
    }
    if (player.status !== "readyToPlay") return;
    const expectedS = expectedPositionS(now, show.startMs);
    const seekToMoment = () => {
      player.currentTime = expectedS;
      player.playbackRate = 1;
      correcting.current = false;
    };
    if (!player.playing) {
      // (Re)starting: straight to the moment everyone is at. Buffering since: only asked to go on.
      if (!started.current) seekToMoment();
      started.current = true;
      player.play();
      return;
    }
    const canSeek = canSeekTo(expectedS, player.currentTime, player.bufferedPosition);
    const action = driftAction(player.currentTime - expectedS, correcting.current, canSeek);
    switch (action.kind) {
      case "seek":
        seekToMoment();
        break;
      case "rate":
        if (player.playbackRate !== action.rate) player.playbackRate = action.rate;
        correcting.current = true;
        break;
      case "settle":
        if (player.playbackRate !== 1) player.playbackRate = 1;
        correcting.current = false;
        break;
      case "none":
        break;
    }
  };

  // Before the clock's effect below: a video already loaded starts in that effect's first tick, and resetting
  // after it forgot the start, so the next buffering seeked and threw away what had loaded.
  useEffect(() => {
    // A new player (another show: the app's player outlives each one) has no picture yet.
    setPicture("loading");
    correcting.current = false;
    started.current = false;
    const statusChange = player.addListener("statusChange", ({ status }) => {
      if (status === "error") setPicture("error");
      else if (status === "readyToPlay") tickRef.current();
    });
    const playingChange = player.addListener("playingChange", ({ isPlaying }) => {
      setPicture((was) => (was === "error" ? was : isPlaying ? "playing" : "loading"));
    });
    return () => {
      statusChange.remove();
      playingChange.remove();
    };
  }, [player]);

  useEffect(() => {
    tickRef.current();
    const timer = setInterval(() => tickRef.current(), PLAYBACK_TICK_MS);
    return () => clearInterval(timer);
  }, [player, active, ended, show.startMs, show.durationMs, show.status]);

  let status: PreRecordedPlayerStatus;
  if (!show.videoReady) status = "error";
  else if (phase === "upcoming") status = "waitingForHost";
  else if (phase === "ended") status = "ended";
  else if (picture === "error") status = "error";
  else status = picture === "playing" ? "playing" : "connecting";

  return { player, phase, status, scheduledProductId };
}
