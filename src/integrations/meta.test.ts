import { afterEach, describe, expect, jest, test } from "@jest/globals";
import type { AnalyticsAdapter } from "@tiledev/sdk-analytics-core";

/**
 * Meta App Events is an opt-in (fleet-lift-2 story 29, ruling 6): the base declares neither
 * `@tiledev/sdk-analytics-meta` nor `react-native-fbsdk-next`, so both are virtual mocks here. The wrapper's
 * stand-in sends every adapter call to the mocked Facebook SDK, so a call that reaches the SDK is counted.
 * app.json is mocked in each test: these cases never read the app's own Meta values (an app that opts in keeps
 * them green).
 */

// The 33.0.0 Android APK crashed right after the notification prompt: the Meta adapter asked for the tracking
// answer and loaded expo-tracking-transparency, which Android doesn't link. In a release build Metro makes that
// load fatal, so the guard must stop Android before the require, not catch after it.
const mockLoad = jest.fn(() => ({
  getTrackingPermissionsAsync: async () => ({ status: "granted" }),
}));
jest.mock("expo-tracking-transparency", () => mockLoad());

const mockFacebook = {
  Settings: { setAppID: jest.fn(), setClientToken: jest.fn(), initializeSDK: jest.fn(), setAdvertiserTrackingEnabled: jest.fn() },
  AppEventsLogger: { logEvent: jest.fn(), logPurchase: jest.fn(), setUserID: jest.fn(), clearUserID: jest.fn(), setUserData: jest.fn() },
};
jest.mock("react-native-fbsdk-next", () => mockFacebook, { virtual: true });

type MetaOptions = { appId: string; clientToken?: string; getTrackingAuthorized: () => Promise<boolean> };
const mockWrapperLoaded = jest.fn();
const mockCreateMetaAnalyticsAdapter = jest.fn((options: MetaOptions): AnalyticsAdapter => {
  const { Settings, AppEventsLogger } = require("react-native-fbsdk-next") as typeof mockFacebook;
  return {
    name: "meta",
    init() {
      Settings.setAppID(options.appId);
      if (options.clientToken) Settings.setClientToken(options.clientToken);
      Settings.initializeSDK();
    },
    identify: (userId) => AppEventsLogger.setUserID(userId),
    track: (event, properties) =>
      event === "purchase" ? AppEventsLogger.logPurchase(1, "USD", properties) : AppEventsLogger.logEvent(event, properties),
    screen: (name) => AppEventsLogger.logEvent("screen_view", { name }),
    reset: () => AppEventsLogger.clearUserID(),
    setUserProperties: (properties) => AppEventsLogger.setUserData(properties),
    logError: (error) => AppEventsLogger.logEvent("error", { message: error.message }),
  };
});
jest.mock(
  "@tiledev/sdk-analytics-meta",
  () => {
    mockWrapperLoaded();
    return { createMetaAnalyticsAdapter: mockCreateMetaAnalyticsAdapter };
  },
  { virtual: true },
);

const mockCaptureWarning = jest.fn();
jest.mock("@/core/utils/log", () => ({ captureWarning: mockCaptureWarning, captureError: jest.fn() }));

type MetaAds = { fb_appId?: string; fb_clientToken?: string };

/** meta.ts, fresh, on `platform`, with app.json's `extra.integrations.metaAds` as given (absent when undefined). */
function load({ platform = "ios", metaAds }: { platform?: "ios" | "android"; metaAds?: MetaAds } = {}) {
  jest.resetModules();
  jest.doMock("../../app.json", () => ({ expo: { extra: metaAds ? { integrations: { metaAds } } : {} } }));
  const { Platform } = jest.requireActual<typeof import("react-native")>("react-native");
  jest.replaceProperty(Platform, "OS", platform);
  return require("./meta") as typeof import("./meta");
}

/** Every call an analytics adapter takes: init, then each track path the provider drives. */
async function driveEveryPath(adapters: AnalyticsAdapter[]) {
  for (const adapter of adapters) {
    await adapter.init?.();
    adapter.identify?.("shopper-1", { email: "shopper@example.com" });
    adapter.track?.("add_to_cart", { product_id: "p1", price: 10 });
    adapter.track?.("purchase", { value: 10, currency: "USD" });
    adapter.screen?.("Cart", { from: "Home" });
    adapter.setUserProperties?.({ tier: "gold" });
    adapter.logError?.(new Error("boom"), { at: "test" });
    adapter.reset?.();
  }
}

const facebookCalls = () =>
  [...Object.values(mockFacebook.Settings), ...Object.values(mockFacebook.AppEventsLogger)].reduce(
    (sum, fn) => sum + fn.mock.calls.length,
    0,
  );

afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  jest.dontMock("../../app.json");
});

describe("the tracking answer Meta's adapter reads", () => {
  test("Android: no, without loading the module", async () => {
    const { isTrackingAuthorized } = load({ platform: "android" });
    await expect(isTrackingAuthorized()).resolves.toBe(false);
    expect(mockLoad).not.toHaveBeenCalled();
  });

  test("iOS: the shopper's answer, from the module", async () => {
    const { isTrackingAuthorized } = load({ platform: "ios" });
    await expect(isTrackingAuthorized()).resolves.toBe(true);
    expect(mockLoad).toHaveBeenCalledTimes(1);
  });
});

// DEL-3864: the 1.0.0 (1000000) Android APK aborted at launch. Importing the Meta SDK loads react-native-fbsdk-next,
// whose FBAccessToken reads its native module as it loads, and that throws on Android when no App Id initialised
// the Facebook SDK. With no App Id, neither the file nor the adapter list may load it.
describe("no Facebook App Id: no opt-in", () => {
  test.each<[string, MetaAds | undefined]>([
    ["no integrations entry", undefined],
    ["empty values", { fb_appId: "", fb_clientToken: "" }],
    ["blank App Id", { fb_appId: "   ", fb_clientToken: "token" }],
    ["a template's placeholder", { fb_appId: "__FB_APP_ID__", fb_clientToken: "__FB_CLIENT_TOKEN__" }],
  ])("%s: loading meta.ts and building the adapter list never loads the Meta SDK", (_case, metaAds) => {
    const { META, createMetaAdapters } = load({ platform: "android", metaAds });
    expect(META.fbAppId).toBe("");
    expect(createMetaAdapters()).toEqual([]);
    expect(mockWrapperLoaded).not.toHaveBeenCalled();
  });

  // meta.ts loads with AnalyticsProvider at launch, so a value app.json gives in another shape must not throw.
  test.each<[string, unknown, unknown, string]>([
    ["a numeric App Id", 1234567890, 98765, "1234567890"],
    ["a placeholder behind a space", " __FB_APP_ID__", "", ""],
    ["a non-text value", { id: 1 }, null, ""],
  ])("%s: loads without throwing", (_case, fbAppId, fbClientToken, expected) => {
    const { META } = load({ metaAds: { fb_appId: fbAppId, fb_clientToken: fbClientToken } as unknown as MetaAds });
    expect(META.fbAppId).toBe(expected);
  });

  // Ruling 17: the opt-in's "makes no call", pinned on the Facebook SDK itself.
  test.each(["ios", "android"] as const)(
    "%s: init and every track path make no call on react-native-fbsdk-next",
    async (platform) => {
      const { createMetaAdapters } = load({ platform, metaAds: { fb_appId: "", fb_clientToken: "" } });
      await driveEveryPath(createMetaAdapters());
      expect(facebookCalls()).toBe(0);
      expect(mockCreateMetaAnalyticsAdapter).not.toHaveBeenCalled();
    },
  );
});

describe("an app that opts in (App Id set, both packages added)", () => {
  test("gets one Meta adapter, made with its App Id, Client Token and the tracking answer", async () => {
    const { createMetaAdapters, isTrackingAuthorized } = load({
      metaAds: { fb_appId: " 1234567890 ", fb_clientToken: "client-token" },
    });
    expect(createMetaAdapters()).toHaveLength(1);
    expect(mockCreateMetaAnalyticsAdapter).toHaveBeenCalledWith({
      appId: "1234567890",
      clientToken: "client-token",
      getTrackingAuthorized: isTrackingAuthorized,
    });
  });

  // The other side of ruling 17's 0: the same paths do reach the SDK once the app opts in.
  test("init and the track paths reach react-native-fbsdk-next", async () => {
    const { createMetaAdapters } = load({ metaAds: { fb_appId: "1234567890" } });
    await driveEveryPath(createMetaAdapters());
    expect(mockFacebook.Settings.initializeSDK).toHaveBeenCalledTimes(1);
    expect(mockFacebook.AppEventsLogger.logEvent).toHaveBeenCalledWith("add_to_cart", { product_id: "p1", price: 10 });
    expect(mockCreateMetaAnalyticsAdapter.mock.calls[0][0].clientToken).toBeUndefined();
  });

  test("a wrapper that throws while making the adapter: no adapter, a warning, no crash", () => {
    const { createMetaAdapters } = load({ metaAds: { fb_appId: "1234567890" } });
    mockCreateMetaAnalyticsAdapter.mockImplementationOnce(() => {
      throw new Error("createMetaAnalyticsAdapter is not a function");
    });
    expect(createMetaAdapters()).toEqual([]);
    expect(mockCaptureWarning).toHaveBeenCalledTimes(1);
  });

  test("App Id set but the Meta package not added: no adapter, a warning, no crash", () => {
    load({ metaAds: { fb_appId: "1234567890" } });
    jest.doMock(
      "@tiledev/sdk-analytics-meta",
      () => {
        throw Object.assign(new Error("Cannot find module '@tiledev/sdk-analytics-meta'"), { code: "MODULE_NOT_FOUND" });
      },
      { virtual: true },
    );
    const { createMetaAdapters } = require("./meta") as typeof import("./meta");
    expect(createMetaAdapters()).toEqual([]);
    expect(mockCaptureWarning).toHaveBeenCalledTimes(1);
    jest.doMock(
      "@tiledev/sdk-analytics-meta",
      () => {
        mockWrapperLoaded();
        return { createMetaAnalyticsAdapter: mockCreateMetaAnalyticsAdapter };
      },
      { virtual: true },
    );
  });
});
