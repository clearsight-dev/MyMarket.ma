import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import type { AnalyticsAdapter } from "@tiledev/sdk-analytics-core";
import { act, render } from "@testing-library/react-native";
import { useEffect } from "react";
import { sendAfterTrackingAnswer } from "./sendAfterTrackingAnswer";

/**
 * Analytics waits for the App Tracking Transparency answer: each adapter on its own
 * (`sendAfterTrackingAnswer`), then the app's `AnalyticsProvider` as App.tsx mounts it, with
 * sdk-analytics-apptile's real provider and stand-in adapters that record what reaches them. The
 * answer is a promise each test settles (`answerTheQuestion`).
 */

// Jest lets a mock factory read only names that start with "mock".
const mockQuestion = { wait: Promise.resolve(), answer: () => undefined as void };
jest.mock("@/core/services/trackingPermission", () => ({ waitForTrackingAnswer: () => mockQuestion.wait }));

/** Everything that reached an adapter, in order, as `<adapter>.<call>` with its arguments. */
const mockReached: [string, ...unknown[]][] = [];
function mockRecordingAdapter(name: string): AnalyticsAdapter {
  return {
    name,
    init: async () => {
      mockReached.push([`${name}.init`]);
    },
    identify: (userId, traits) => mockReached.push([`${name}.identify`, userId, traits]),
    track: (event, properties) => mockReached.push([`${name}.track`, event, properties]),
    screen: (screenName, properties) => mockReached.push([`${name}.screen`, screenName, properties]),
    reset: () => mockReached.push([`${name}.reset`]),
  };
}

/** Analytics on, as in a prod store build on a phone (off in tests: `__DEV__`). */
jest.mock("@/config", () => {
  const actual = jest.requireActual<typeof import("@/config")>("@/config");
  return { ...actual, ANALYTICS: { ...actual.ANALYTICS, enabled: true } };
});
jest.mock("@tiledev/sdk-analytics-apptile", () => ({
  ...jest.requireActual<object>("@tiledev/sdk-analytics-apptile"),
  createApptileAnalyticsAdapter: () => mockRecordingAdapter("apptile"),
}));
jest.mock("@tiledev/sdk-tile-notification", () => ({
  createOneSignalAnalyticsAdapter: () => mockRecordingAdapter("onesignal"),
  onesignal: { getSubscriptionId: () => null },
}));
jest.mock("@/core/analytics/segmentAdapter", () => ({ createSegmentAnalyticsAdapter: () => ({ name: "segment" }) }));
jest.mock("@/core/analytics/installIdentity", () => ({
  installIdentity: {
    loadDeviceId: async () => "device-1",
    getDeviceId: () => "device-1",
    getInstallId: async () => "install-1",
    getLaunchKind: async () => ({ kind: "open" }),
  },
}));
// The navigator isn't mounted here: no page views.
jest.mock("@/navigation/navigationRef", () => ({
  navigationRef: { isReady: () => false, getCurrentRoute: () => undefined, addListener: () => () => undefined },
}));

/** Lets every promise callback so far run. */
const settle = () =>
  act(async () => {
    for (let tick = 0; tick < 10; tick++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

beforeEach(() => {
  mockReached.length = 0;
  mockQuestion.wait = new Promise<void>((resolve) => {
    mockQuestion.answer = resolve;
  });
});

const answerTheQuestion = () => mockQuestion.answer();

describe("an analytics adapter waits for the tracking answer", () => {
  test("nothing reaches it before the answer; after it, every call as it was made, in order", async () => {
    const held = sendAfterTrackingAnswer(mockRecordingAdapter("apptile"));
    void held.init?.();
    held.track?.("addToCart", { productId: "p1" });
    held.screen?.("Home", { pageName: "Home" });
    held.identify?.("install-1", { email: "jess@example.com" });
    held.reset?.();
    await settle();
    expect(mockReached).toEqual([]);

    answerTheQuestion();
    await settle();
    expect(mockReached).toEqual([
      ["apptile.init"],
      ["apptile.track", "addToCart", { productId: "p1" }],
      ["apptile.screen", "Home", { pageName: "Home" }],
      ["apptile.identify", "install-1", { email: "jess@example.com" }],
      ["apptile.reset"],
    ]);
  });

  test("init still resolves after the adapter's own, and a call that throws still rejects (the provider swallows it)", async () => {
    let initDone = false;
    const held = sendAfterTrackingAnswer({
      name: "slow",
      init: () => new Promise<void>((resolve) => setTimeout(() => ((initDone = true), resolve()), 5)),
      track: () => {
        throw new Error("adapter failed");
      },
    });
    answerTheQuestion();
    await held.init?.();
    expect(initDone).toBe(true);
    await expect(Promise.resolve(held.track?.("x"))).rejects.toThrow("adapter failed");
  });

  test("the adapter keeps its name", () => {
    expect(sendAfterTrackingAnswer(mockRecordingAdapter("onesignal")).name).toBe("onesignal");
  });
});

describe("the app's analytics, as App.tsx mounts it", () => {
  // Required here, after the mocks above.
  const { AnalyticsProvider, useAnalytics } = jest.requireActual<typeof import("@/core/providers/AnalyticsProvider")>(
    "@/core/providers/AnalyticsProvider",
  );

  /** A screen that sends an event as it opens. */
  function ScreenThatTracks() {
    const analytics = useAnalytics();
    useEffect(() => {
      analytics.track("tapped", { button: "Shop" });
    }, [analytics]);
    return null;
  }

  test("the launch, the install's identity and a screen's event wait for the answer, then all arrive unchanged", async () => {
    await render(
      <AnalyticsProvider>
        <ScreenThatTracks />
      </AnalyticsProvider>,
    );
    await settle();
    expect(mockReached).toEqual([]);

    answerTheQuestion();
    await settle();
    const stamped = { platform: "ios", source: "apptile_mobile_app" };
    for (const adapter of ["apptile", "onesignal"]) {
      const reached = mockReached.filter(([call]) => call.startsWith(`${adapter}.`));
      expect(reached).toEqual([
        // The screen's event was sent first (its effect ran first), as it was before the wait.
        [`${adapter}.track`, "tapped", { ...stamped, button: "Shop" }],
        [`${adapter}.init`],
        [`${adapter}.identify`, "install-1", undefined],
        // An ordinary open: the opening link's campaign, none here, in place of the stamped source.
        [`${adapter}.track`, "apptile_app_open", { platform: "ios", source: null, campaign: null, medium: null, dynamicLink: false }],
      ]);
    }
  });
});
