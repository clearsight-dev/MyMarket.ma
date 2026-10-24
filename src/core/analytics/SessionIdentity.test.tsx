import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render, waitFor } from "@testing-library/react-native";
import app from "../../../app.json";
import { SessionIdentity } from "./SessionIdentity";

/**
 * The app-user registration as SessionIdentity makes it (sdk-analytics-apptile's `registerAppUser`, run
 * for real here): Apptile's register route is a stand-in for `fetch`, the phone's storage is
 * AsyncStorage's test copy, and the signed-in customer is sdk-shopify's `useCustomer`, set per test. The
 * App Tracking Transparency question is already answered unless a test says otherwise.
 */

const REGISTER_URL = "https://api.apptile.io/registry/users/register";
const SHOPPER = { id: "gid://shopify/Customer/77", email: "jess@example.com", firstName: "Jess", lastName: null, acceptsMarketing: false };

// Jest lets a mock factory read only names that start with "mock".
let mockCustomerState: { loggedIn: boolean; customer: typeof SHOPPER | null; restoring?: boolean } = { loggedIn: false, customer: null };
jest.mock("@tiledev/sdk-shopify", () => ({ useCustomer: () => mockCustomerState }));

/** Analytics on, as in a prod store build on a phone (off in tests: `__DEV__`). */
let mockAnalyticsOn = true;
jest.mock("@/config", () => {
  const actual = jest.requireActual<typeof import("@/config")>("@/config");
  // A getter, read when SessionIdentity runs (a spread would read it once, here).
  return { ...actual, ANALYTICS: Object.defineProperty({ ...actual.ANALYTICS }, "enabled", { get: () => mockAnalyticsOn }) };
});

/** The tracking question's wait: over, unless a test holds it (`holdTheTrackingAnswer`). */
const mockQuestion = { wait: Promise.resolve(), answer: () => undefined as void };
jest.mock("@/core/services/trackingPermission", () => ({ waitForTrackingAnswer: () => mockQuestion.wait }));
function holdTheTrackingAnswer() {
  mockQuestion.wait = new Promise<void>((resolve) => {
    mockQuestion.answer = resolve;
  });
}

const mockNoShopperSignedIn = jest.fn(async () => undefined);
jest.mock("@tiledev/sdk-tile-notification", () => ({ onesignal: { noShopperSignedIn: () => mockNoShopperSignedIn() } }));

const mockAnalytics = { identifyInstall: jest.fn(), reset: jest.fn() };
jest.mock("@/core/providers/AnalyticsProvider", () => ({ useAnalytics: () => mockAnalytics }));
jest.mock("@/core/services/cartHold", () => ({ setCartHoldCustomer: () => undefined }));
const mockCaptureWarning = jest.fn();
jest.mock("@tiledev/sdk-app-monitoring", () => ({
  identifyUser: () => undefined,
  resetUser: () => undefined,
  captureError: () => undefined,
  captureWarning: (...args: unknown[]) => mockCaptureWarning(...args),
}));

/** How the register route answers: a status, or no answer at all (`offline`). */
let registryAnswers: number | "offline" = 201;
const fetchMock = jest.fn(async (_url: string, _init?: RequestInit) => {
  if (registryAnswers === "offline") throw new TypeError("Network request failed");
  return { ok: registryAnswers >= 200 && registryAnswers < 300, status: registryAnswers } as Response;
});

/** Lets the registration's storage reads, request and mark finish. */
const settle = () =>
  act(async () => {
    for (let tick = 0; tick < 5; tick++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

const signedIn = (customer = SHOPPER) => ({ loggedIn: true, customer });
const signedOut = { loggedIn: false, customer: null };

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  global.fetch = fetchMock as unknown as typeof fetch;
  registryAnswers = 201;
  mockAnalyticsOn = true;
  mockCustomerState = signedOut;
  mockQuestion.wait = Promise.resolve();
});

describe("SessionIdentity registers the signed-in customer with Apptile", () => {
  test("a sign-in: one request, the store's Apptile app and the customer's gid, then marked", async () => {
    const screen = await render(<SessionIdentity />);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();

    mockCustomerState = signedIn();
    await screen.rerender(<SessionIdentity />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(REGISTER_URL);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      platformName: "SHOPIFY",
      appId: app.expo.extra.apptile.appId,
      platformUserId: "gid://shopify/Customer/77",
    });
    await settle();
    expect(await AsyncStorage.getItem("registry.appUser.gid://shopify/Customer/77")).toBeTruthy();
  });

  test("not before the App Tracking Transparency question is answered (or its wait runs out)", async () => {
    holdTheTrackingAnswer();
    mockCustomerState = signedIn();
    await render(<SessionIdentity />);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();

    mockQuestion.answer();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });

  test("a session restored at launch is registered too", async () => {
    mockCustomerState = signedIn();
    await render(<SessionIdentity />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });

  test("signed out, or signed in with the profile still loading: nothing sent", async () => {
    await render(<SessionIdentity />);
    await settle();
    mockCustomerState = { loggedIn: true, customer: null };
    await render(<SessionIdentity />);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("the same customer again: nothing more, on a profile re-read or the next launch", async () => {
    mockCustomerState = signedIn();
    const screen = await render(<SessionIdentity />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await settle();

    // The profile read again (a new object, the same customer).
    mockCustomerState = signedIn({ ...SHOPPER, firstName: "Jessica" });
    await screen.rerender(<SessionIdentity />);
    await settle();
    // The next launch: the mark on the phone.
    await screen.unmount();
    await render(<SessionIdentity />);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("a phone old Amore registered isn't registered again (its key)", async () => {
    await AsyncStorage.setItem("registry.appUser.gid://shopify/Customer/77", "1758000000000");
    mockCustomerState = signedIn();
    await render(<SessionIdentity />);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("a failure doesn't throw: a warning, not marked, and tried again on the next launch", async () => {
    registryAnswers = 500;
    mockCustomerState = signedIn();
    const screen = await render(<SessionIdentity />);
    await waitFor(() => expect(mockCaptureWarning).toHaveBeenCalledTimes(1));
    expect(String(mockCaptureWarning.mock.calls[0][0])).toMatch(/responded 500/);
    expect(mockCaptureWarning.mock.calls[0][1]).toEqual({ at: "SessionIdentity.registerAppUser" });
    expect(await AsyncStorage.getItem("registry.appUser.gid://shopify/Customer/77")).toBeNull();

    registryAnswers = "offline";
    await screen.unmount();
    const nextLaunch = await render(<SessionIdentity />);
    await waitFor(() => expect(mockCaptureWarning).toHaveBeenCalledTimes(2));
    expect(mockCaptureWarning.mock.calls[1][0]).toBeInstanceOf(TypeError);

    registryAnswers = 201;
    await nextLaunch.unmount();
    await render(<SessionIdentity />);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(await AsyncStorage.getItem("registry.appUser.gid://shopify/Customer/77")).toBeTruthy();
  });

  test("analytics off (dev builds, the web preview): nothing sent", async () => {
    mockAnalyticsOn = false;
    mockCustomerState = signedIn();
    await render(<SessionIdentity />);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("SessionIdentity tells OneSignal when nobody is signed in at launch (sdk-tile-notification 0.7.0)", () => {
  test("the stored session checked and nobody there: once, so a login left from a session that ended while the app was closed is logged out", async () => {
    mockCustomerState = { ...signedOut, restoring: true };
    const screen = await render(<SessionIdentity />);
    await settle();
    expect(mockNoShopperSignedIn).not.toHaveBeenCalled();
    mockCustomerState = { ...signedOut, restoring: false };
    await screen.rerender(<SessionIdentity />);
    await settle();
    expect(mockNoShopperSignedIn).toHaveBeenCalledTimes(1);
    // Signing in and out later is the sign-out's own (analytics' logout), not another launch check.
    mockCustomerState = signedIn();
    await screen.rerender(<SessionIdentity />);
    mockCustomerState = signedOut;
    await screen.rerender(<SessionIdentity />);
    await settle();
    expect(mockNoShopperSignedIn).toHaveBeenCalledTimes(1);
  });

  test("a session restored at launch: OneSignal isn't told nobody is signed in", async () => {
    mockCustomerState = { ...signedOut, restoring: true };
    const screen = await render(<SessionIdentity />);
    mockCustomerState = { ...signedIn(), restoring: false };
    await screen.rerender(<SessionIdentity />);
    await settle();
    expect(mockNoShopperSignedIn).not.toHaveBeenCalled();
  });
});
