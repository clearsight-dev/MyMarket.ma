/**
 * The phone's own picture-in-picture window for a pre-recorded show, as sdk-apptile-live-selling does it for
 * a recording (its `systemPictureInPicture.ts`, 0.15.2, ENG-941; not exported from the SDK's root, so the
 * plain part is repeated here and the hook is `useAutoPictureInPicture`).
 *
 * - **Arming, said again across the hand-over.** On Android expo-video keeps the automatic-window flag on
 *   the activity, and a view leaving the screen clears it after the view arriving has set it (the screen
 *   shrinking into the bubble). So the arming is said again across about two seconds, each time false for a
 *   frame and back to true, as expo-video ignores a set to the value it already has.
 * - **Away with no window, it stops.** On iOS the player stays active in the background so the window can
 *   take it; if no window has the picture `WINDOW_GRACE_MS` after the app goes, the show is paused, and it
 *   picks up at the shared moment when the app comes back.
 */

/** When the arming is said again: at once, then across the second or so in which the other view may still go. */
export const REARM_AT_MS: readonly number[] = [250, 600, 1_200, 2_000];

/** How long the phone has to open its window, after the app goes to the background, before the show stops. */
export const WINDOW_GRACE_MS = 1_200;

export interface BackgroundGuardOptions {
  /** Whether the phone's window shows the show now (the surfaces report it). Read when the time is up. */
  inWindow: () => boolean;
  /** The app went away and no window took the show. */
  away: () => void;
  /** The app is back. */
  back: () => void;
  graceMs?: number;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
}

/** Follows the app going away and coming back (fed AppState's changes). Plain, so it is tested on its own. */
export function backgroundGuard({
  inWindow,
  away,
  back,
  graceMs = WINDOW_GRACE_MS,
  setTimer = (run, ms) => setTimeout(run, ms),
  clearTimer = (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
}: BackgroundGuardOptions) {
  let timer: unknown = null;
  const cancel = () => {
    if (timer !== null) clearTimer(timer);
    timer = null;
  };
  return {
    appStateChanged(state: string) {
      if (state === "active") {
        cancel();
        back();
        return;
      }
      if (state !== "background") return;
      cancel();
      timer = setTimer(() => {
        timer = null;
        if (!inWindow()) away();
      }, graceMs);
    },
    stop: cancel,
  };
}
