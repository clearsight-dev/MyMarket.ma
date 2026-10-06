import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { Alert } from "react-native";
import { OPT_IN_SETTLE_MS, useNotificationSettingsPage } from "./useNotificationSettingsPage";

// Jest lets a mock factory read only names that start with "mock".
const mockTurnOn = jest.fn<() => Promise<"on" | "denied">>();
const mockRefresh = jest.fn<() => Promise<void>>();
const mockIsOptedIn = jest.fn<() => Promise<boolean>>();
const mockShowToast = jest.fn();

jest.mock("@/core/notifications", () => ({
  usePushNotifications: () => ({
    permission: "granted",
    optedIn: false,
    enabled: false,
    turnOn: mockTurnOn,
    turnOff: jest.fn(),
    refresh: mockRefresh,
  }),
}));
jest.mock("@tiledev/sdk-tile-notification", () => ({ onesignal: { isOptedIn: () => mockIsOptedIn() } }));
jest.mock("@/core/providers", () => ({ showToast: (...args: unknown[]) => mockShowToast(...args) }));

/** Turns the switch on and lets the grace period pass. */
async function switchOn() {
  const { result } = await renderHook(() => useNotificationSettingsPage());
  await act(async () => {
    result.current.general.onChange(true);
    await jest.advanceTimersByTimeAsync(OPT_IN_SETTLE_MS + 10);
  });
}

describe("the Notifications switch", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockTurnOn.mockResolvedValue("on");
    mockRefresh.mockResolvedValue(undefined);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test("turning on quietly when the opt-in takes at once", async () => {
    mockIsOptedIn.mockResolvedValue(true);
    await switchOn();
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  test("an opt-in that lands within the grace period shows nothing, and the switch is read again", async () => {
    mockIsOptedIn.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await switchOn();
    expect(mockRefresh).toHaveBeenCalled();
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  test("an opt-in that never takes (no push token) says so instead of flipping back silently", async () => {
    mockIsOptedIn.mockResolvedValue(false);
    await switchOn();
    expect(mockShowToast).toHaveBeenCalledWith("Couldn't turn on notifications. Try again later.", "error");
  });

  test("permission refused in Settings offers Open Settings, not the message", async () => {
    mockTurnOn.mockResolvedValue("denied");
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    await switchOn();
    expect(alert).toHaveBeenCalledWith("Notifications are off", expect.any(String), expect.any(Array));
    expect(mockShowToast).not.toHaveBeenCalled();
  });
});
