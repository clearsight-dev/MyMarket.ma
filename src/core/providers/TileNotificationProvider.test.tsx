import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, render } from "@testing-library/react-native";
import app from "../../../app.json";
import { TileNotificationProvider } from "./TileNotificationProvider";

/**
 * Push registers only after the App Tracking Transparency answer: `onesignal.init()` raises the
 * notification prompt, and iOS shows one system alert at a time. The answer is a promise each test
 * settles; OneSignal is a stand-in that records its `init`.
 */

// Jest lets a mock factory read only names that start with "mock".
const mockQuestion = { wait: Promise.resolve(), answer: () => undefined as void };
jest.mock("@/core/services/trackingPermission", () => ({ waitForTrackingAnswer: () => mockQuestion.wait }));

const mockInit = jest.fn(async (_options: { appId: string }) => undefined);
jest.mock("@tiledev/sdk-tile-notification", () => ({
  onesignal: { init: (options: { appId: string }) => mockInit(options), optOut: async () => undefined },
}));
jest.mock("@/core/providers/AnalyticsProvider", () => ({ useAnalytics: () => ({ track: () => undefined }) }));

/** Push on, as on a phone (off on the web). */
let mockPushOn = true;
jest.mock("@/config", () => {
  const actual = jest.requireActual<typeof import("@/config")>("@/config");
  return { ...actual, PUSH: Object.defineProperty({ ...actual.PUSH }, "enabled", { get: () => mockPushOn }) };
});

/** Lets every promise callback so far run. */
const settle = () =>
  act(async () => {
    for (let tick = 0; tick < 10; tick++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

beforeEach(() => {
  mockInit.mockClear();
  mockPushOn = true;
  mockQuestion.wait = new Promise<void>((resolve) => {
    mockQuestion.answer = resolve;
  });
});

describe("push waits for the tracking answer", () => {
  test("no push prompt (OneSignal's init) until the tracking question is answered, then one", async () => {
    await render(<TileNotificationProvider>{null}</TileNotificationProvider>);
    await settle();
    expect(mockInit).not.toHaveBeenCalled();

    mockQuestion.answer();
    await settle();
    expect(mockInit).toHaveBeenCalledTimes(1);
    expect(mockInit.mock.calls[0][0].appId).toBe(app.expo.extra.push.oneSignalAppId);
  });

  test("push off (the web): nothing waits and nothing registers", async () => {
    mockPushOn = false;
    await render(<TileNotificationProvider>{null}</TileNotificationProvider>);
    mockQuestion.answer();
    await settle();
    expect(mockInit).not.toHaveBeenCalled();
  });
});
