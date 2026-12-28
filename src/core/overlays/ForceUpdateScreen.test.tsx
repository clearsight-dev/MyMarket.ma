import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { render, screen, userEvent } from "@testing-library/react-native";
import { Platform } from "react-native";
import { LANGUAGES, setCurrentLanguage } from "@/core/language/languages";
import { ThemeProvider } from "../providers/ThemeProvider";
import { ForceUpdateScreen } from "./ForceUpdateScreen";

// tile-updater is the stand-in's (src/test/setup.ts): each test says whether this version is blocked.
const updater = jest.requireMock<{ useUpdateGate: () => unknown; useTileUpdater: () => unknown }>("@tiledev/tile-updater");
const original = { ...updater };
const openStore = jest.fn(async () => true);
const inTheme = { wrapper: ThemeProvider };
const speak = (code: string) => setCurrentLanguage(LANGUAGES.find((language) => language.code === code) ?? LANGUAGES[0]);

beforeEach(() => {
  openStore.mockClear();
  updater.useUpdateGate = () => ({ blocked: true, openStore });
});

afterEach(() => {
  jest.restoreAllMocks();
  Object.assign(updater, original);
  speak("EN");
});

describe("the force update wall", () => {
  test("draws nothing on a version that may still run", async () => {
    updater.useUpdateGate = original.useUpdateGate;
    await render(<ForceUpdateScreen />, inTheme);
    expect(screen.queryByTestId("ForceUpdateScreen")).not.toBeOnTheScreen();
  });

  test("on a blocked version: the words, and a button that opens the store", async () => {
    await render(<ForceUpdateScreen />, inTheme);
    expect(screen.getByRole("header", { name: "Time to update the app" })).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("button", { name: "Update now" }));
    expect(openStore).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["FR", "Mettez l’application à jour", "Mettre à jour"],
    ["AR", "حان وقت تحديث التطبيق", "تحديث الآن"],
  ])("in the shopper's language: %s", async (code, title, button) => {
    speak(code);
    await render(<ForceUpdateScreen />, inTheme);
    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: button })).toBeOnTheScreen();
    expect(screen.queryByText(/no longer supported/)).not.toBeOnTheScreen();
  });

  test("waits while an over-the-air update downloads, which may be the fix", async () => {
    updater.useTileUpdater = () => ({ isDownloading: true, progress: 0.4, error: null, dismissError: () => undefined });
    await render(<ForceUpdateScreen />, inTheme);
    expect(screen.queryByTestId("ForceUpdateScreen")).not.toBeOnTheScreen();
  });

  test("never on web", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    await render(<ForceUpdateScreen />, inTheme);
    expect(screen.queryByTestId("ForceUpdateScreen")).not.toBeOnTheScreen();
  });
});
