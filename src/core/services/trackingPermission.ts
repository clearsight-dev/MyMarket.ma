import { AppState, Platform } from "react-native";
import { captureWarning } from "@/core/utils/log";

/**
 * The App Tracking Transparency question ("Allow … to track your activity across other companies' apps
 * and websites?"), asked once at launch on iOS, and the wait that analytics and push hold on until it is
 * answered. Decided 2026-10-20 by the Head of Engineering, "Ask first, data unchanged", after App Review
 * rejected a store's build under Guideline 5.1.2: its App Store privacy answers say the app tracks (User
 * ID), and the app never asked (docs/ARCHITECTURE.md §8.2, "Launch permissions").
 *
 * - **Asked when iOS will show it.** A request made while the app isn't active (the splash closing, an
 *   update reloading the bundle, the first render, another alert) is dropped with nothing shown, and
 *   answers `undetermined` at once, as if nobody had asked. So each try waits for the app to be active,
 *   then a moment more, and `undetermined` after a request means "try again": three tries at launch,
 *   then each time the app comes back to the front, until iOS shows it.
 * - **Only while undetermined.** iOS shows the question once per install; after that it answers from
 *   the stored choice. A phone with "Allow Apps to Request to Track" off is never asked.
 * - **Before push.** `onesignal.init()` raises the notification prompt and iOS shows one system alert
 *   at a time, so push waits for this answer (`TileNotificationProvider`).
 * - **What waits, and what doesn't change.** Analytics (Segment, Apptile's events, OneSignal's events,
 *   the app-user registration) and push start once it is answered, or after `LONGEST_WAIT_MS` at the
 *   latest so nothing waits forever, then send exactly what they sent before, whatever the answer.
 * - **iOS only.** Android and the web have no such question: the wait ends at once.
 * - **Never throws.** A failure, or a binary without the native module, is a warning, and the wait ends.
 */

/** expo-tracking-transparency's functions, typed from the package (loaded in `loadTrackingModule`). */
type TrackingModule = typeof import("expo-tracking-transparency");

/** What one try came to: answered (now, on an earlier launch, or the phone doesn't let apps ask), dropped by iOS, or failed. */
type TryResult = "answered" | "dropped" | "failed";

/**
 * The longest analytics and push wait, counted from the first ask (App.tsx, at launch). A backstop, not a
 * schedule: if the answer never comes (a shopper who leaves the question up, an app that never becomes
 * active), push still registers and analytics still start, late rather than never.
 */
const LONGEST_WAIT_MS = 10_000;

/**
 * How long each try at launch waits once the app is active. Being active isn't enough at launch: the
 * splash closing, an update reloading the bundle and the first render each leave the app briefly
 * inactive, and App Review saw no prompt at all on iPadOS 26.6.1 from an app that asked straight away.
 * About 5 s in all, inside `LONGEST_WAIT_MS`, so push never starts over a question still to come.
 */
const PAUSES_BEFORE_EACH_TRY_MS = [600, 1_500, 3_000] as const;

/** The one wait of this launch, made by the first call. */
let answerOrLongestWait: Promise<void> | null = null;

/** Starts the question, once per launch (App.tsx, at module scope, so the wait counts from launch). */
export function askForTracking(): void {
  void waitForTrackingAnswer();
}

/**
 * Resolves once the shopper has answered the tracking question, or straight away when there is nothing
 * to ask (answered on an earlier launch, Android, the web), or after `LONGEST_WAIT_MS` at the latest.
 * Never rejects. The first call asks; every later one gets the same wait, and its callbacks run in the
 * order they were added (`sendAfterTrackingAnswer` relies on that to keep events in order).
 */
export function waitForTrackingAnswer(): Promise<void> {
  if (answerOrLongestWait) return answerOrLongestWait;
  if (Platform.OS !== "ios") {
    answerOrLongestWait = Promise.resolve();
    return answerOrLongestWait;
  }
  const answer = askAtLaunch().catch((error: unknown) => captureWarning(error, { at: "trackingPermission" }));
  const longestWait = new Promise<void>((resolve) => setTimeout(resolve, LONGEST_WAIT_MS));
  answerOrLongestWait = Promise.race([answer, longestWait]);
  return answerOrLongestWait;
}

/** The three tries at launch; then, if iOS dropped all three, a try each time the app is next active. */
async function askAtLaunch(): Promise<void> {
  const tracking = loadTrackingModule();
  if (!tracking) return;
  for (const pause of PAUSES_BEFORE_EACH_TRY_MS) {
    await whenAppIsActive();
    await new Promise((resolve) => setTimeout(resolve, pause));
    // Left the front during the pause: the next try waits for it to come back.
    if (AppState.currentState !== "active") continue;
    if ((await tryToAsk(tracking)) !== "dropped") return;
  }
  captureWarning("The tracking question wasn't shown at launch: asking again when the app is next active", {
    at: "trackingPermission",
  });
  askAgainWhenAppIsActive(tracking);
}

/**
 * After the launch tries: ask again each time the app comes back to the front, until iOS shows the
 * question. Usually that's as the push prompt closes, which hands the app back to active. Analytics and
 * push don't wait for these tries.
 */
function askAgainWhenAppIsActive(tracking: TrackingModule): void {
  let asking = false;
  const subscription = AppState.addEventListener("change", (state) => {
    if (state !== "active" || asking) return;
    asking = true;
    // The same pause as the first try: becoming active is when an alert window is still closing.
    setTimeout(() => {
      if (AppState.currentState !== "active") {
        asking = false;
        return;
      }
      void tryToAsk(tracking).then((result) => {
        asking = false;
        if (result !== "dropped") subscription.remove();
      });
    }, PAUSES_BEFORE_EACH_TRY_MS[0]);
  });
}

/** Asks if the question is still open. A shown question resolves when the shopper answers it; a dropped one at once. */
async function tryToAsk(tracking: TrackingModule): Promise<TryResult> {
  try {
    const current = await tracking.getTrackingPermissionsAsync();
    // Answered on an earlier launch, or the phone doesn't let apps ask: nothing to show.
    if (current.status !== "undetermined" || !current.canAskAgain) return "answered";
    const answer = await tracking.requestTrackingPermissionsAsync();
    return answer.status === "undetermined" ? "dropped" : "answered";
  } catch (error) {
    captureWarning(error, { at: "trackingPermission.ask" });
    return "failed";
  }
}

/** Resolves once the app is in the front and active (at once if it is). */
function whenAppIsActive(): Promise<void> {
  if (AppState.currentState === "active") return Promise.resolve();
  return new Promise((resolve) => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      subscription.remove();
      resolve();
    });
    // Read again after subscribing: a change between the first read and the subscription would be missed.
    if (AppState.currentState === "active") {
      subscription.remove();
      resolve();
    }
  });
}

/**
 * expo-tracking-transparency, loaded when first needed, never imported at the top of a file: its
 * JavaScript reaches for its native module as it loads, and throws in a binary without it (one built
 * before the module, which an update must not crash). Null then, with a warning. iOS only: Android
 * doesn't link the module (package.json's `expo.autolinking.android.exclude`), so loading it there would
 * throw too.
 */
function loadTrackingModule(): TrackingModule | null {
  try {
    return require("expo-tracking-transparency") as TrackingModule;
  } catch (error) {
    captureWarning(error, { at: "trackingPermission.load" });
    return null;
  }
}
