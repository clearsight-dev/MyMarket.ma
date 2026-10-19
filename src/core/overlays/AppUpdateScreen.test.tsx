import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";
import app from "../../../app.json";
import { SPLASH } from "@/config";
import { APP_UPDATE_WORDS, AppUpdateScreen, inkFor } from "./AppUpdateScreen";
import { ThemeProvider } from "../providers/ThemeProvider";

// The update screen (Freckled Poppy's, 2026-10-13): the splash while an update downloads, and a toast
// when one fails. tile-updater's state is the stand-in's (src/test/setup.ts), replaced per test.

type UpdaterState = { isDownloading: boolean; progress: number; error: { kind: string } | null; dismissError: () => void };
const updater = jest.requireMock<{ TileUpdater: { isSupported: boolean }; useTileUpdater: () => UpdaterState }>("@tiledev/tile-updater");

// Jest lets a mock factory read only names that start with "mock".
const mockShowToast = jest.fn();
let mockPublished: Record<string, unknown> | undefined;
jest.mock("../providers/ToastProvider", () => ({ showToast: (...args: unknown[]) => mockShowToast(...args) }));
jest.mock("../providers/LiveLayerProvider", () => ({
  useLL: (path: readonly string[]) => (path.join(".") === "settings.alerts.appUpdate" ? mockPublished : undefined),
}));

/** Inside the theme, as App.tsx mounts it. */
const inTheme = { wrapper: ThemeProvider };

let state: UpdaterState;
const original = updater.useTileUpdater;

beforeEach(() => {
  jest.clearAllMocks();
  mockPublished = undefined;
  state = { isDownloading: false, progress: 0, error: null, dismissError: jest.fn() };
  updater.TileUpdater.isSupported = true;
  updater.useTileUpdater = () => state;
});

afterEach(() => {
  jest.restoreAllMocks();
  updater.TileUpdater.isSupported = false;
  updater.useTileUpdater = original;
});

describe("the update screen", () => {
  test("draws nothing while no update downloads (a check alone doesn't show it)", async () => {
    await render(<AppUpdateScreen />, inTheme);
    expect(screen.queryByTestId("AppUpdateScreen")).not.toBeOnTheScreen();
  });

  test("while an update downloads: the splash, its words and the bar, filled as far as the download", async () => {
    state = { ...state, isDownloading: true, progress: 0.42 };
    await render(<AppUpdateScreen />, inTheme);
    expect(screen.getByTestId("AppUpdateScreen")).toBeOnTheScreen();
    expect(screen.getByText("Getting latest updates")).toBeOnTheScreen();
    expect(screen.getByTestId("AppUpdateProgress")).toHaveStyle({ width: "42%" });
    expect(screen.getByRole("progressbar")).toHaveAccessibilityValue({ now: 42 });
  });

  test("in the app's own splash colours: app.json's splash background, the bar in the ink that reads on it", async () => {
    state = { ...state, isDownloading: true, progress: 0.5 };
    await render(<AppUpdateScreen />, inTheme);
    const splashInAppJson = (app.expo.plugins as unknown[]).find(
      (plugin): plugin is [string, { backgroundColor?: string }] => Array.isArray(plugin) && plugin[0] === "expo-splash-screen",
    )?.[1];
    expect(SPLASH.backgroundColor).toBe(splashInAppJson?.backgroundColor ?? "#FFFFFF");
    expect(screen.getByTestId("AppUpdateScreen")).toHaveStyle({ backgroundColor: SPLASH.backgroundColor });
    expect(screen.getByTestId("AppUpdateProgress")).toHaveStyle({ backgroundColor: inkFor(SPLASH.backgroundColor) });
  });

  test("the bar stays inside its track whatever tile-updater reports", async () => {
    state = { ...state, isDownloading: true, progress: 1.7 };
    await render(<AppUpdateScreen />, inTheme);
    expect(screen.getByTestId("AppUpdateProgress")).toHaveStyle({ width: "100%" });
  });

  test("never where updates aren't supported", async () => {
    updater.TileUpdater.isSupported = false;
    state = { ...state, isDownloading: true, progress: 0.5 };
    await render(<AppUpdateScreen />, inTheme);
    expect(screen.queryByTestId("AppUpdateScreen")).not.toBeOnTheScreen();
  });

  test("never on web, where the preview's tile-updater stand-in answers its hook with nothing", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    updater.useTileUpdater = () => null as unknown as UpdaterState;
    await render(<AppUpdateScreen />, inTheme);
    expect(screen.queryByTestId("AppUpdateScreen")).not.toBeOnTheScreen();
  });

  test("a PM's words replace the default; emptied, the bar shows alone", async () => {
    state = { ...state, isDownloading: true, progress: 0.1 };
    mockPublished = { downloading: "Updating Amore…" };
    await render(<AppUpdateScreen />, inTheme);
    expect(screen.getByText("Updating Amore…")).toBeOnTheScreen();
    mockPublished = { downloading: "" };
    await render(<AppUpdateScreen />, inTheme);
    expect(screen.queryByText("Getting latest updates")).not.toBeOnTheScreen();
    expect(screen.getByTestId("AppUpdateProgress")).toBeOnTheScreen();
  });
});

describe("the ink on the splash (inkFor)", () => {
  test("white or near-black, whichever has more contrast with the splash's background", () => {
    // Old Amore's brown: white 7.0:1, near-black 2.7:1.
    expect(inkFor("#6C5444")).toBe("#FFFFFF");
    expect(inkFor("#000")).toBe("#FFFFFF");
    expect(inkFor("#FFFFFF")).toBe("#111111");
    expect(inkFor("#f9f9f9")).toBe("#111111");
    // Mid grey: near-black 4.8:1, white 4.0:1.
    expect(inkFor("#808080")).toBe("#111111");
  });
});

describe("a failed update", () => {
  test("is one error toast in the words for its cause, then cleared so it isn't shown twice", async () => {
    state = { ...state, error: { kind: "offline" } };
    await render(<AppUpdateScreen />, inTheme);
    expect(mockShowToast).toHaveBeenCalledTimes(1);
    expect(mockShowToast).toHaveBeenCalledWith(APP_UPDATE_WORDS.offline, "error");
    expect(state.dismissError).toHaveBeenCalledTimes(1);
  });

  test("causes with the same words share them; one tile-updater adds later gets the catch-all", async () => {
    state = { ...state, error: { kind: "signature" } };
    await render(<AppUpdateScreen />, inTheme);
    expect(mockShowToast).toHaveBeenLastCalledWith(APP_UPDATE_WORDS.damaged, "error");
    state = { ...state, error: { kind: "something-new" } };
    await render(<AppUpdateScreen />, inTheme);
    expect(mockShowToast).toHaveBeenLastCalledWith(APP_UPDATE_WORDS.unknownError, "error");
  });

  test("a PM's words for a cause replace the default; emptied, that failure shows no toast but is still cleared", async () => {
    mockPublished = { diskFull: "Your phone is full." };
    state = { ...state, error: { kind: "disk-space" } };
    await render(<AppUpdateScreen />, inTheme);
    expect(mockShowToast).toHaveBeenCalledWith("Your phone is full.", "error");
    mockShowToast.mockClear();
    mockPublished = { offline: "" };
    state = { ...state, error: { kind: "offline" }, dismissError: jest.fn() };
    await render(<AppUpdateScreen />, inTheme);
    expect(mockShowToast).not.toHaveBeenCalled();
    expect(state.dismissError).toHaveBeenCalledTimes(1);
  });

  test("a download that keeps reporting progress doesn't show the same failure again", async () => {
    state = { ...state, isDownloading: true, progress: 0.2, error: { kind: "timeout" } };
    const { rerender } = await render(<AppUpdateScreen />, inTheme);
    state = { ...state, progress: 0.3 };
    await act(async () => rerender(<AppUpdateScreen />));
    expect(mockShowToast).toHaveBeenCalledTimes(1);
  });
});
