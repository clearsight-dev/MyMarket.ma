/**
 * The live-selling backend's clock, as this phone sees it (pre-recorded shows).
 *
 * A pre-recorded show plays from its start time for everyone at once, so every phone has to agree on
 * what time it is, and a phone's own clock can be minutes out. The server's is the reference: each
 * answer that carries the server's time is one sample. The server stamped it somewhere between the ask
 * going out and the answer coming back, so the midpoint is the best guess, and the sample with the
 * shortest round trip is the tightest one. The tightest wins.
 *
 * The web widget's `serverClock` (apptile-live-web), unchanged.
 */

/** A new sample replaces a tighter one only when its round trip is within this much of it. */
const RTT_SLACK_MS = 100;

let offsetMs = 0;
let bestRttMs = Number.POSITIVE_INFINITY;
let synced = false;

/** The offset (server minus phone) from one sample. */
export const offsetFromSample = (serverTimeMs: number, sentAtMs: number, receivedAtMs: number): number =>
  serverTimeMs - (sentAtMs + receivedAtMs) / 2;

/**
 * Takes one sample: the server's time from an answer (epoch ms), with this phone's `Date.now()` just
 * before the ask went out and as the answer arrived. Anything that isn't a time is ignored.
 */
export function syncServerClock(serverTimeMs: unknown, sentAtMs: number, receivedAtMs: number): void {
  if (typeof serverTimeMs !== "number" || !Number.isFinite(serverTimeMs) || serverTimeMs <= 0) return;
  const rtt = Math.max(0, receivedAtMs - sentAtMs);
  if (synced && rtt > bestRttMs + RTT_SLACK_MS) return;
  offsetMs = offsetFromSample(serverTimeMs, sentAtMs, receivedAtMs);
  bestRttMs = Math.min(bestRttMs, rtt);
  synced = true;
}

/** The server's time now, in epoch ms (the phone's own until the first sample). */
export const serverNow = (): number => Date.now() + offsetMs;

export const isServerClockSynced = (): boolean => synced;

/** For tests: forget every sample. */
export function resetServerClock(): void {
  offsetMs = 0;
  bestRttMs = Number.POSITIVE_INFINITY;
  synced = false;
}
