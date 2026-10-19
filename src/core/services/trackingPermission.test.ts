import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";

/**
 * The App Tracking Transparency question at launch (`trackingPermission.ts`), on a pretend iPhone: the
 * app's state is set by each test (`moveAppTo`), iOS's answers too (`mockIos`), and each test is a
 * fresh launch (a new module registry, so the one-per-launch wait starts again).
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
  appState = "active";
  appStateListeners.clear();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("the tracking question at launch", () => {
  test("asked once the app is active, after a moment; not while it's still inactive", async () => {
    appState = "inactive";
    const { askForTracking } = launch();
    askForTracking();
    await after(5_000);
    expect(mockRequest).not.toHaveBeenCalled();

    moveAppTo("active");
    await after(599);
    expect(mockRequest).not.toHaveBeenCalled();
    await after(1);
    expect(mockRead).toHaveBeenCalledTimes(1);
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  test("the wait lasts until the shopper answers, whatever the answer", async () => {
    const { askForTracking, waitForTrackingAnswer } = launch();
    askForTracking();
    const wait = watch(waitForTrackingAnswer());
    await after(600);
    expect(mockRequest).toHaveBeenCalledTimes(1);
    await after(3_000);
    expect(wait.over).toBe(false);

    mockIos.answerShown?.("denied");
    await after(0);
    expect(wait.over).toBe(true);
    // Answered: nothing more is asked this launch.
    moveAppTo("background");
    moveAppTo("active");
    await after(10_000);
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  test("answered on an earlier launch, or the phone doesn't let apps ask: no prompt, the wait ends", async () => {
    mockIos.status = "granted";
    let { waitForTrackingAnswer } = launch();
    let wait = watch(waitForTrackingAnswer());
    await after(600);
    expect(wait.over).toBe(true);

    mockIos.status = "denied";
    ({ waitForTrackingAnswer } = launch());
    wait = watch(waitForTrackingAnswer());
    await after(600);
    expect(wait.over).toBe(true);

    // "Allow Apps to Request to Track" off.
    mockIos.status = "undetermined";
    mockIos.canAskAgain = false;
    ({ waitForTrackingAnswer } = launch());
    wait = watch(waitForTrackingAnswer());
    await after(600);
    expect(wait.over).toBe(true);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  test("a request iOS dropped is asked again: 1.5 s later, then 3 s", async () => {
    mockIos.requests = ["dropped", "dropped", "shown"];
    const { waitForTrackingAnswer } = launch();
    const wait = watch(waitForTrackingAnswer());
    await after(600);
    expect(mockRequest).toHaveBeenCalledTimes(1);
    await after(1_499);
    expect(mockRequest).toHaveBeenCalledTimes(1);
    await after(1);
    expect(mockRequest).toHaveBeenCalledTimes(2);
    await after(3_000);
    expect(mockRequest).toHaveBeenCalledTimes(3);
    expect(wait.over).toBe(false);

    mockIos.answerShown?.("granted");
    await after(0);
    expect(wait.over).toBe(true);
    expect(mockWarning).not.toHaveBeenCalled();
  });

  test("dropped at every launch try: a warning, the wait ends, and it's asked again when the app is next active", async () => {
    mockIos.requests = ["dropped", "dropped", "dropped", "dropped"];
    const { waitForTrackingAnswer } = launch();
    const wait = watch(waitForTrackingAnswer());
    await after(600 + 1_500 + 3_000);
    expect(mockRequest).toHaveBeenCalledTimes(3);
    expect(wait.over).toBe(true);
    expect(mockWarning).toHaveBeenCalledTimes(1);
    expect(String(mockWarning.mock.calls[0][0])).toMatch(/wasn't shown at launch/);

    // Back to the front (the push prompt closing): dropped again, then shown on the next return.
    moveAppTo("inactive");
    moveAppTo("active");
    await after(600);
    expect(mockRequest).toHaveBeenCalledTimes(4);
    moveAppTo("inactive");
    moveAppTo("active");
    await after(600);
    expect(mockRequest).toHaveBeenCalledTimes(5);
    mockIos.answerShown?.("granted");
    await after(0);

    // Answered: no more tries.
    moveAppTo("inactive");
    moveAppTo("active");
    await after(600);
    expect(mockRequest).toHaveBeenCalledTimes(5);
  });

  test("the app leaves the front during the pause: that try waits for it to come back", async () => {
    const { askForTracking } = launch();
    askForTracking();
    await after(300);
    moveAppTo("background");
    await after(300);
    expect(mockRequest).not.toHaveBeenCalled();
    await after(10_000);
    expect(mockRequest).not.toHaveBeenCalled();

    moveAppTo("active");
    await after(1_500);
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  test("the wait ends after 10 s at the latest, with the question still up", async () => {
    const { askForTracking, waitForTrackingAnswer } = launch();
    askForTracking();
    await after(2_000);
    // A later caller (push, mounting) gets the same wait, counted from the first ask.
    const wait = watch(waitForTrackingAnswer());
    await after(7_999);
    expect(wait.over).toBe(false);
    await after(1);
    expect(wait.over).toBe(true);
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  test("every caller gets the one wait of this launch, and the question is asked once", async () => {
    const { askForTracking, waitForTrackingAnswer } = launch();
    askForTracking();
    askForTracking();
    expect(waitForTrackingAnswer()).toBe(waitForTrackingAnswer());
    await after(600);
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  test("Android and the web have no question: the wait is over at once", async () => {
    for (const platform of ["android", "web"] as const) {
      const { askForTracking, waitForTrackingAnswer } = launch(platform);
      askForTracking();
      const wait = watch(waitForTrackingAnswer());
      await after(0);
      expect(wait.over).toBe(true);
    }
    expect(mockRead).not.toHaveBeenCalled();
    expect(mockRequest).not.toHaveBeenCalled();
  });

  test("never throws: a failing module is a warning, and the wait ends", async () => {
    mockIos.failing = true;
    const { askForTracking, waitForTrackingAnswer } = launch();
    expect(() => askForTracking()).not.toThrow();
    const wait = watch(waitForTrackingAnswer());
    await after(600);
    expect(wait.over).toBe(true);
    expect(mockWarning).toHaveBeenCalledWith(expect.any(Error), { at: "trackingPermission.ask" });
  });

  test("a binary without the native module (built before it): a warning, no crash, the wait ends", async () => {
    const { askForTracking, waitForTrackingAnswer } = launch();
    // As expo-tracking-transparency does when the binary hasn't got its native module.
    jest.doMock("expo-tracking-transparency", () => {
      throw new Error("Cannot find native module 'ExpoTrackingTransparency'");
    });
    expect(() => askForTracking()).not.toThrow();
    const wait = watch(waitForTrackingAnswer());
    await after(0);
    expect(wait.over).toBe(true);
    expect(mockWarning).toHaveBeenCalledWith(expect.any(Error), { at: "trackingPermission.load" });
    expect(mockRequest).not.toHaveBeenCalled();
    jest.doMock("expo-tracking-transparency", () => mockTrackingModule());
  });
});
