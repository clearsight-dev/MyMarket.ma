/**
 * Where a pre-recorded show stands, and how its player keeps to the shared timeline. Pure.
 *
 * Drift is where the player is minus where everyone is (seconds; negative is behind):
 * - under 0.5 s: left alone;
 * - 0.5 s to 3 s: played a little faster or slower until within 0.25 s, so nothing visibly jumps;
 * - over 3 s: a seek straight to the right moment, when the player can make it without buffering again
 *   (`canSeek`); until then it plays on at normal speed, as playing faster would only empty the buffer.
 *
 * The web widget's `preRecordedSync` and `preRecordedPhase` (apptile-live-web), so a phone and a
 * storefront are at the same moment of the same show.
 */

export const DRIFT_IGNORE_S = 0.5;
export const DRIFT_SEEK_S = 3;
export const DRIFT_SETTLED_S = 0.25;
export const CATCH_UP_RATE = 1.05;
export const SLOW_DOWN_RATE = 0.95;
/** This far behind, a seek is worth throwing away what has loaded. */
export const UNBUFFERED_SEEK_S = 60;

export type DriftAction = { kind: "none" } | { kind: "seek" } | { kind: "rate"; rate: number } | { kind: "settle" };

/**
 * What to do about `driftS`; `correcting` says a rate change is already under way, `canSeek` that a seek
 * now is worth it (`canSeekTo`).
 */
export function driftAction(driftS: number, correcting: boolean, canSeek = true): DriftAction {
  const size = Math.abs(driftS);
  if (size > DRIFT_SEEK_S) return { kind: canSeek ? "seek" : "settle" };
  if (correcting) {
    if (size < DRIFT_SETTLED_S) return { kind: "settle" };
  } else if (size < DRIFT_IGNORE_S) {
    return { kind: "none" };
  }
  return { kind: "rate", rate: driftS < 0 ? CATCH_UP_RATE : SLOW_DOWN_RATE };
}

/**
 * Whether a seek to `targetS` is worth it: that moment has loaded already, or the player is very far behind.
 * On a weak connection a seek past the buffer takes longer to load than the drift it corrects, so seeking
 * every time the drift is over the limit would never get to play.
 */
export function canSeekTo(targetS: number, positionS: number, bufferedToS: number): boolean {
  return targetS < bufferedToS || targetS - positionS > UNBUFFERED_SEEK_S;
}

/** Seconds into the video everyone is at. */
export const expectedPositionS = (serverNowMs: number, startTimeMs: number): number => (serverNowMs - startTimeMs) / 1000;

export type PreRecordedPhase = "upcoming" | "live" | "ended";

/** The gateway's `streaming_status` for a show that is over (ended, or cancelled). */
export const STATUS_ENDED = 3;

/**
 * The show's phase by the server's clock. An ended status wins (the merchant ended it early); otherwise
 * the backend's timer can be up to 15 s behind, so the clock decides.
 */
export function preRecordedPhase(startTimeMs: number, durationMs: number, nowMs: number, status: number): PreRecordedPhase {
  if (status >= STATUS_ENDED) return "ended";
  if (nowMs < startTimeMs) return "upcoming";
  if (durationMs > 0 && nowMs >= startTimeMs + durationMs) return "ended";
  return "live";
}

/** Join the comment room this long before the start (not hours early: every open socket takes a room's slot). */
export const COMMENTS_CONNECT_BEFORE_MS = 5 * 60_000;
