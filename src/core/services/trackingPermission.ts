import { AppState, Platform } from "react-native";
import { ASK_TO_TRACK } from "@/config";
import { captureWarning } from "@/core/utils/log";

/**
 * The App Tracking Transparency question ("Allow … to track your activity across other companies' apps
 * and websites?"), asked once at launch on iOS, and the wait that analytics and push hold on until it is
 * answered. Decided 2026-10-20 by the Head of Engineering, "Ask first, data unchanged", after App Review
 * rejected a store's build under Guideline 5.1.2: its App Store privacy answers say the app tracks (User
 * ID), and the app never asked. The next build was rejected the same way (it asked, but only after the
 * push prompt or not at all), and the same day the question moved to rounds after the first frame, as
 * an earlier app asks it (docs/ARCHITECTURE.md §8.2, "Launch permissions").
 *
 * - **Asked in rounds, after the first frame.** `LaunchPermissions` starts the rounds once the first
 *   screen is drawn. A request iOS can't show (the app not active yet, another alert up) is dropped with
 *   nothing shown and answers `undetermined` at once, as if nobody had asked. So every 2.5 s, for up to
 *   2 minutes, it reads the answer and asks again while it is still `undetermined`.
 * - **Nothing waits for an AppState event.** At launch React Native's `AppState.currentState` can say
 *   "inactive" while the app is active, and correct itself with no "change" event: the earlier version
 *   waited for that event and, on such a launch, asked only after the push prompt, or never. An
 *   "active" event only cuts a wait between rounds short.
 * - **Only while undetermined.** iOS shows the question once per install; after that it answers from
 *   the stored choice. A phone with "Allow Apps to Request to Track" off is never asked.
 * - **Before push.** `onesignal.init()` raises the notification prompt and iOS shows one system alert
 *   at a time, so push waits for this answer (`TileNotificationProvider`), for as long as the rounds go.
 * - **What waits, and what doesn't change.** Analytics (Segment, Apptile's events, OneSignal's events,
 *   the app-user registration) and push start once it is answered, or the rounds have given up, or after
 *   `LONGEST_WAIT_MS` at the latest so nothing waits forever, then send exactly what they sent before,
 *   whatever the answer.
 * - **iOS only.** Android and the web have no such question: the wait ends at once.
 * - **Off in MyMarket** (`ASK_TO_TRACK`, src/config): nothing is asked and the wait ends at once, on iOS too.
 * - **Never throws.** A failure, or a binary without the native module, is a warning, and the wait ends.
 */

/** expo-tracking-transparency's functions, typed from the package (loaded in `loadTrackingModule`). */
type TrackingModule = typeof import("expo-tracking-transparency");

/**
 * How long the rounds go on while the question is still open. A person, not a timer, is what they wait
 * for: whatever holds iOS's one alert at a time (another app's, the system's) stays up until somebody
 * reads it and taps. The earlier app's first version stopped after 15 s, and on a phone the window
 * closed before the shopper answered (2026-08-17); two minutes is what it has used since.
 */
const KEEP_ASKING_MS = 120_000;

/** The wait between two rounds. Each round is one status read, and a request while the question is open. */
const TIME_BETWEEN_TRIES_MS = 2_500;

/**
 * The longest analytics and push wait, counted from the first call (the providers mounting, at launch).
 * The rounds' 2 minutes, plus their start (the first frame and `LaunchPermissions`' pause), plus slack:
 * longer than the rounds, so it never ends the wait while the question is still being asked, and push
 * can't come first. A backstop, not a schedule: if the rounds never start, or a shown question is left
 * up, push still registers and analytics still start, late rather than never.
 */
const LONGEST_WAIT_MS = 150_000;

/** Whether this app asks at all: iOS only, and only with `ASK_TO_TRACK` on. */
const hasQuestion = () => Platform.OS === "ios" && ASK_TO_TRACK;

/** The one wait of this launch, made by the first call, and what ends it. */
let answerOrLongestWait: Promise<void> | null = null;
let endTheWait: () => void = () => undefined;

/** Whether this launch's rounds have started: they run once, however often `askForTracking` is called. */
let asking = false;

/** The module, once loaded (null: it couldn't be). */
let trackingModule: TrackingModule | null | undefined;

/**
 * Starts the rounds, once per launch (`LaunchPermissions`, after the first frame). Asks at once: the
 * caller has already waited for the app to be on screen.
 */
export function askForTracking(): void {
  if (asking) return;
  asking = true;
  void waitForTrackingAnswer();
  if (!hasQuestion()) return;
  void askInRounds()
    .catch((error: unknown) => captureWarning(error, { at: "trackingPermission.ask" }))
    .finally(() => endTheWait());
}

/**
 * Resolves once the shopper has answered the tracking question, or straight away when there is nothing
 * to ask (answered on an earlier launch, the phone doesn't let apps ask, Android, the web), or when the
 * rounds give up, or after `LONGEST_WAIT_MS` at the latest. Never rejects. Only `askForTracking` asks;
 * every call gets the same wait, and its callbacks run in the order they were added
 * (`sendAfterTrackingAnswer` relies on that to keep events in order).
 */
export function waitForTrackingAnswer(): Promise<void> {
  if (answerOrLongestWait) return answerOrLongestWait;
  answerOrLongestWait = new Promise<void>((resolve) => {
    endTheWait = resolve;
  });
  if (!hasQuestion()) {
    endTheWait();
    return answerOrLongestWait;
  }
  setTimeout(() => endTheWait(), LONGEST_WAIT_MS);
  // Answered on an earlier launch: analytics and push start now, not after the first frame. A status read
  // shows nothing, so it's fine before the app is on screen. A failure is the rounds' to report.
  void isAnswered()
    .then((answered) => answered && endTheWait())
    .catch(() => undefined);
  return answerOrLongestWait;
}

/** Reads the answer, and asks while it's open, every `TIME_BETWEEN_TRIES_MS` for `KEEP_ASKING_MS`. */
async function askInRounds(): Promise<void> {
  const tracking = loadTrackingModule();
  if (!tracking) return;
  const stopAt = Date.now() + KEEP_ASKING_MS;
  while (Date.now() < stopAt) {
    if (await isAnswered()) return;
    // Shown: resolves when the shopper taps. Dropped: `undetermined` at once, and the next round asks again.
    const answer = await tracking.requestTrackingPermissionsAsync();
    if (answer.status !== "undetermined") return;
    await pauseBetweenTries();
  }
  captureWarning("The tracking question wasn't shown in 2 minutes of tries at launch", { at: "trackingPermission" });
}

/** Whether there's nothing left to ask: answered (now or on an earlier launch), or the phone doesn't let apps ask. */
async function isAnswered(): Promise<boolean> {
  const tracking = loadTrackingModule();
  if (!tracking) return true;
  const current = await tracking.getTrackingPermissionsAsync();
  return current.status !== "undetermined" || !current.canAskAgain;
}

/**
 * The wait between two rounds, cut short when the app becomes active: an alert has just closed, or the
 * shopper is back from elsewhere, the moments iOS can show the question. Nothing depends on that event:
 * without it, the wait is `TIME_BETWEEN_TRIES_MS`.
 */
function pauseBetweenTries(): Promise<void> {
  return new Promise((resolve) => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") done();
    });
    const timer = setTimeout(done, TIME_BETWEEN_TRIES_MS);
    function done() {
      subscription.remove();
      clearTimeout(timer);
      resolve();
    }
  });
}

/**
 * expo-tracking-transparency, loaded when first needed, never imported at the top of a file: its
 * JavaScript reaches for its native module as it loads, and throws in a binary without it (one built
 * before the module, which an update must not crash). Null then, with one warning. iOS only: Android
 * doesn't link the module (package.json's `expo.autolinking.android.exclude`), so loading it there would
 * throw too.
 */
function loadTrackingModule(): TrackingModule | null {
  if (trackingModule !== undefined) return trackingModule;
  try {
    trackingModule = require("expo-tracking-transparency") as TrackingModule;
  } catch (error) {
    captureWarning(error, { at: "trackingPermission.load" });
    trackingModule = null;
  }
  return trackingModule;
}
