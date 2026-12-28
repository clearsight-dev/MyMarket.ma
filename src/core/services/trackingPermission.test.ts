import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";

/**
 * The App Tracking Transparency question at launch (`trackingPermission.ts`), on a pretend iPhone: the
 * app's state is set by each test (`moveAppTo`), iOS's answers too (`mockIos`), and each test is a
 * fresh launch (a new module registry, so the one-per-launch wait starts again). `askForTracking` is
 * what `LaunchPermissions` calls after the first frame (its own test covers that part).
 */

type Status = "undetermined" | "granted" | "denied";

// Jest lets a mock factory read only names that start with "mock".
const mockIos = {
  /** What the phone has stored: `undetermined` until the shopper answers. */
  status: "undetermined" as Status,
  /** False when the phone doesn't let apps ask ("Allow Apps to Request to Track" off). */
  canAskAgain: true,
  /** What the next requests do: `shown` waits for `shopperAnswers`, `dropped` answers `undetermined` at once. */
  requests: [] as ("shown" | "dropped")[],
  /** The shown question's answer, once the shopper taps. */
  answerShown: null as ((status: Status) => void) | null,
  /** A broken module: reading the status fails. */
  failing: false,
};
const response = (status: Status) => ({ status, canAskAgain: mockIos.canAskAgain, granted: status === "granted", expires: "never" });
const mockRead = jest.fn(async () => {
  if (mockIos.failing) throw new Error("tracking read failed");
  return response(mockIos.status);
});
const mockRequest = jest.fn(
  () =>
    new Promise<ReturnType<typeof response>>((resolve) => {
      if ((mockIos.requests.shift() ?? "shown") === "dropped") return resolve(response("undetermined"));
      mockIos.answerShown = (status) => {
        mockIos.status = status;
        resolve(response(status));
      };
    }),
);
const mockTrackingModule = () => ({
  getTrackingPermissionsAsync: () => mockRead(),
  requestTrackingPermissionsAsync: () => mockRequest(),
});
jest.mock("expo-tracking-transparency", () => mockTrackingModule());

const mockWarning = jest.fn();
jest.mock("@/core/utils/log", () => ({
  captureWarning: (...args: unknown[]) => mockWarning(...args),
  captureError: () => undefined,
}));

// The question is off in MyMarket (`ASK_TO_TRACK`): on here, so its rounds stay tested, and off in the last test.
let mockAskToTrack = true;
jest.mock("@/config", () => ({
  get ASK_TO_TRACK() {
    return mockAskToTrack;
  },
}));

/** The app's state as iOS reports it, and who is listening for changes. */
let appState = "active";
const appStateListeners = new Set<(state: string) => void>();

function moveAppTo(state: string) {
  appState = state;
  for (const listener of [...appStateListeners]) listener(state);
}

/** A new launch on `platform`: a fresh module registry, React Native's AppState answering from `appState`. */
function launch(platform: "ios" | "android" | "web" = "ios") {
  jest.resetModules();
  const { AppState, Platform } = jest.requireActual<typeof import("react-native")>("react-native");
  jest.replaceProperty(Platform, "OS", platform);
  Object.defineProperty(AppState, "currentState", { configurable: true, get: () => appState });
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    appStateListeners.add(listener as (state: string) => void);
    return { remove: () => appStateListeners.delete(listener as (state: string) => void) } as ReturnType<
      typeof AppState.addEventListener
    >;
  });
  return jest.requireActual<typeof import("./trackingPermission")>("./trackingPermission");
}

/** Whether a wait has ended, read after the promise callbacks so far have run. */
function watch(wait: Promise<void>) {
  const seen = { over: false };
  void wait.then(() => {
    seen.over = true;
  });
  return seen;
}

/** Moves the clock on, running each timer and the promise callbacks it starts. */
const after = (ms: number) => jest.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  jest.useFakeTimers();
  Object.assign(mockIos, { status: "undetermined", canAskAgain: true, requests: [], answerShown: null, failing: false });
  mockRead.mockClear();
  mockRequest.mockClear();
  mockWarning.mockClear();
  mockAskToTrack = true;
  appState = "active";
  appStateListeners.clear();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("the tracking question at launch", () => {
  test("the rejected launch: AppState says inactive and never sends a change, and the question is still asked", async () => {
    // React Native reads the state as the app starts ("inactive") and corrects it later with no "change"
    // event. The earlier version waited for that event, so on this launch it never asked (or only after
    // the push prompt, the next real change): App Review's 5.1.2 rejection.
    appState = "inactive";
    const { askForTracking, waitForTrackingAnswer } = launch();
    const wait = watch(waitForTrackingAnswer());
    askForTracking();
    await after(0);
    expect(mockRequest).toHaveBeenCalledTimes(1);
    // The wait (and so push) is still on: the question is up.
    await after(20_000);
    expect(wait.over).toBe(false);

    mockIos.answerShown?.("granted");
    await after(0);
    expect(wait.over).toBe(true);
  });

  test("asked at once when the rounds start, with no AppState event; the wait lasts until the shopper answers", async () => {
    const { askForTracking, waitForTrackingAnswer } = launch();
    const wait = watch(waitForTrackingAnswer());
    await after(5_000);
    // Nothing is asked until `LaunchPermissions` starts the rounds.
    expect(mockRequest).not.toHaveBeenCalled();
    expect(wait.over).toBe(false);

    askForTracking();
    await after(0);
    expect(mockRequest).toHaveBeenCalledTimes(1);
    await after(60_000);
    expect(wait.over).toBe(false);

    mockIos.answerShown?.("denied");
    await after(0);
    expect(wait.over).toBe(true);
    // Answered: nothing more is asked this launch.
    moveAppTo("background");
    moveAppTo("active");
    await after(120_000);
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockWarning).not.toHaveBeenCalled();
  });

  test("a request iOS dropped is asked again the next round, 2.5 s later, until it's shown", async () => {
    mockIos.requests = ["dropped", "dropped", "shown"];
    const { askForTracking, waitForTrackingAnswer } = launch();
    const wait = watch(waitForTrackingAnswer());
    askForTracking();
    await after(0);
    expect(mockRequest).toHaveBeenCalledTimes(1);
    await after(2_499);
    expect(mockRequest).toHaveBeenCalledTimes(1);
    await after(1);
    expect(mockRequest).toHaveBeenCalledTimes(2);
    await after(2_500);
    expect(mockRequest).toHaveBeenCalledTimes(3);
    expect(wait.over).toBe(false);

    mockIos.answerShown?.("granted");
    await after(0);
    expect(wait.over).toBe(true);
    // Answered: the rounds stop.
    await after(10_000);
    expect(mockRequest).toHaveBeenCalledTimes(3);
    expect(mockWarning).not.toHaveBeenCalled();
  });

  test("answered between rounds (say, from Settings): the next round reads it and stops, asking nothing", async () => {
    mockIos.requests = ["dropped"];
    const { askForTracking, waitForTrackingAnswer } = launch();
    const wait = watch(waitForTrackingAnswer());
    askForTracking();
    await after(0);
    mockIos.status = "denied";
    await after(2_500);
    expect(wait.over).toBe(true);
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  test("the app becoming active cuts the wait between rounds short", async () => {
    mockIos.requests = ["dropped", "shown"];
    const { askForTracking } = launch();
    askForTracking();
    await after(1_000);
    expect(mockRequest).toHaveBeenCalledTimes(1);
    moveAppTo("inactive");
    expect(mockRequest).toHaveBeenCalledTimes(1);
    moveAppTo("active");
    await after(0);
    expect(mockRequest).toHaveBeenCalledTimes(2);
  });

  test("dropped for 2 minutes: the wait holds push back the whole time, then the rounds give up with a warning", async () => {
    mockIos.requests = Array<"dropped">(100).fill("dropped");
    const { askForTracking, waitForTrackingAnswer } = launch();
    const wait = watch(waitForTrackingAnswer());
    askForTracking();
    await after(10_000);
    // Push waits on this: still holding, so its prompt can't take iOS's one alert while the rounds go on.
    expect(wait.over).toBe(false);
    await after(109_999);
    expect(wait.over).toBe(false);
    expect(mockWarning).not.toHaveBeenCalled();

    await after(1);
    expect(wait.over).toBe(true);
    // One try at the start and one every 2.5 s, for 2 minutes.
    expect(mockRequest).toHaveBeenCalledTimes(48);
    expect(mockWarning).toHaveBeenCalledTimes(1);
    expect(String(mockWarning.mock.calls[0][0])).toMatch(/wasn't shown in 2 minutes/);
    await after(60_000);
    expect(mockRequest).toHaveBeenCalledTimes(48);
  });

  test("answered on an earlier launch, or the phone doesn't let apps ask: no prompt, and the wait ends before any round", async () => {
    mockIos.status = "granted";
    let { askForTracking, waitForTrackingAnswer } = launch();
    let wait = watch(waitForTrackingAnswer());
    await after(0);
    expect(wait.over).toBe(true);

    mockIos.status = "denied";
    ({ askForTracking, waitForTrackingAnswer } = launch());
    wait = watch(waitForTrackingAnswer());
    await after(0);
    expect(wait.over).toBe(true);
    askForTracking();
    await after(0);

    // "Allow Apps to Request to Track" off.
    mockIos.status = "undetermined";
    mockIos.canAskAgain = false;
    ({ askForTracking, waitForTrackingAnswer } = launch());
    wait = watch(waitForTrackingAnswer());
    await after(0);
    expect(wait.over).toBe(true);
    askForTracking();
    await after(0);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  test("the wait ends after 2.5 minutes at the latest: the rounds never started, or the question was left up", async () => {
    let { askForTracking, waitForTrackingAnswer } = launch();
    let wait = watch(waitForTrackingAnswer());
    await after(149_999);
    expect(wait.over).toBe(false);
    await after(1);
    expect(wait.over).toBe(true);
    expect(mockRequest).not.toHaveBeenCalled();

    ({ askForTracking, waitForTrackingAnswer } = launch());
    wait = watch(waitForTrackingAnswer());
    await after(3_000);
    askForTracking();
    // A later caller (push, mounting) gets the same wait, counted from the first call.
    const laterWait = watch(waitForTrackingAnswer());
    await after(146_999);
    expect(laterWait.over).toBe(false);
    await after(1);
    expect(wait.over).toBe(true);
    expect(laterWait.over).toBe(true);
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  test("every caller gets the one wait of this launch, and the rounds run once", async () => {
    const { askForTracking, waitForTrackingAnswer } = launch();
    askForTracking();
    askForTracking();
    expect(waitForTrackingAnswer()).toBe(waitForTrackingAnswer());
    await after(0);
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  test("Android and the web have no question: the wait is over at once", async () => {
    for (const platform of ["android", "web"] as const) {
      const { askForTracking, waitForTrackingAnswer } = launch(platform);
      const wait = watch(waitForTrackingAnswer());
      askForTracking();
      await after(0);
      expect(wait.over).toBe(true);
    }
    expect(mockRead).not.toHaveBeenCalled();
    expect(mockRequest).not.toHaveBeenCalled();
  });

  test("never throws: a failing module is a warning, and the wait ends", async () => {
    mockIos.failing = true;
    const { askForTracking, waitForTrackingAnswer } = launch();
    const wait = watch(waitForTrackingAnswer());
    expect(() => askForTracking()).not.toThrow();
    await after(0);
    expect(wait.over).toBe(true);
    expect(mockWarning).toHaveBeenCalledTimes(1);
    expect(mockWarning).toHaveBeenCalledWith(expect.any(Error), { at: "trackingPermission.ask" });
  });

  test("a binary without the native module (built before it): a warning, no crash, the wait ends", async () => {
    const { askForTracking, waitForTrackingAnswer } = launch();
    // As expo-tracking-transparency does when the binary hasn't got its native module.
    jest.doMock("expo-tracking-transparency", () => {
      throw new Error("Cannot find native module 'ExpoTrackingTransparency'");
    });
    const wait = watch(waitForTrackingAnswer());
    expect(() => askForTracking()).not.toThrow();
    await after(0);
    expect(wait.over).toBe(true);
    expect(mockWarning).toHaveBeenCalledTimes(1);
    expect(mockWarning).toHaveBeenCalledWith(expect.any(Error), { at: "trackingPermission.load" });
    expect(mockRequest).not.toHaveBeenCalled();
    jest.doMock("expo-tracking-transparency", () => mockTrackingModule());
  });
});

describe("with the question off (ASK_TO_TRACK)", () => {
  test("an iPhone is never asked, the module isn't touched, and nothing waits", async () => {
    mockAskToTrack = false;
    const { askForTracking, waitForTrackingAnswer } = launch();
    const wait = watch(waitForTrackingAnswer());
    askForTracking();
    await after(0);
    expect(wait.over).toBe(true);
    await after(10_000);
    expect(mockRead).not.toHaveBeenCalled();
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockWarning).not.toHaveBeenCalled();
  });
});
