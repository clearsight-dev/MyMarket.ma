import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Alert } from "react-native";
import { renderTile } from "@/test/renderTile";
import Notifications from "./index";

// The switch's rules are sdk-tile-notification's (`usePushNotifications`, 0.5): this renders the screen
// with that real hook over a stand-in OneSignal, moved from `useNotificationSettingsPage.test.tsx`.

// Jest lets a mock factory read only names that start with "mock".
const mockOneSignal = {
  isReady: jest.fn(() => true),
  getPermissionStatus: jest.fn(async () => "granted" as string),
  isOptedIn: jest.fn<() => Promise<boolean>>(),
  requestPermission: jest.fn(async () => "granted" as string),
  optIn: jest.fn(async () => undefined),
  optOut: jest.fn(async () => undefined),
};
const mockShowToast = jest.fn();
// The package's own provider module, as Jest resolves it (read at call time: the factory runs first).
jest.mock("../../../node_modules/@tiledev/sdk-tile-notification/dist/provider.native", () => ({
  get onesignal() {
    return mockOneSignal;
  },
}));
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "notifications.tile1": {"title": "Notifications", "showCart": false, "showDivider": false},
  "notifications.tile2": {"title": "Notification Preference", "titleTypography": {"fontSize": 21}, "spacing": {"paddingTop": 16, "paddingRight": 16, "paddingBottom": 16, "paddingLeft": 16}},
  "notifications.tile3": {"label": "General", "description": "Push notifications about your orders,\ndeliveries, and account on your device.", "confirmTurnOff": true},
  "notifications.tile4": {"icon": "notifications-off-outline", "title": "Notifications are off for this app", "message": "You turned them off in your device settings, so we can't switch them back on from here.", "actionLabel": "Open Settings"},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  showToast: (...args: unknown[]) => mockShowToast(...args),
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => ({ navigate: jest.fn(), canGoBack: () => true, goBack: jest.fn() }),
}));

const wait = (ms: number) => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, ms));
});

/** Turns the switch on and lets OneSignal's grace period (1.5 s) pass. */
async function switchOn() {
  await renderTile(<Notifications />);
  await wait(10);
  await fireEvent(screen.getByRole("switch"), "valueChange", true);
  await wait(1600);
}

describe("the Notifications switch, on sdk-tile-notification's usePushNotifications", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOneSignal.requestPermission.mockResolvedValue("granted");
    mockOneSignal.getPermissionStatus.mockResolvedValue("granted");
  });

  test("turning on quietly when the opt-in takes at once", async () => {
    mockOneSignal.isOptedIn.mockResolvedValue(false).mockResolvedValueOnce(false).mockResolvedValue(true);
    await switchOn();
    expect(mockOneSignal.optIn).toHaveBeenCalled();
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  test("an opt-in that never takes (no push token) says so instead of flipping back silently", async () => {
    mockOneSignal.isOptedIn.mockResolvedValue(false);
    await switchOn();
    expect(mockShowToast).toHaveBeenCalledWith("Couldn't turn on notifications. Try again later.", "error");
  });

  test("permission refused in Settings offers Open Settings, not the message, and the notice shows", async () => {
    mockOneSignal.isOptedIn.mockResolvedValue(false);
    mockOneSignal.getPermissionStatus.mockResolvedValue("denied");
    mockOneSignal.requestPermission.mockResolvedValue("denied");
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    await switchOn();
    expect(alert).toHaveBeenCalledWith("Notifications are off", expect.any(String), expect.any(Array));
    expect(mockShowToast).not.toHaveBeenCalled();
    expect(screen.getByText("Notifications are off for this app")).toBeOnTheScreen();
  });
});
