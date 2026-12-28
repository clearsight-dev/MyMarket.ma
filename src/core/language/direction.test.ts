import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { I18nManager, Platform } from "react-native";
import { applyDirection } from "./direction";
import { LANGUAGES } from "./languages";

const mockReload = jest.fn(async () => undefined);
jest.mock("@tiledev/tile-updater", () => ({ TileUpdater: { reload: () => mockReload() } }));

const arabic = LANGUAGES.find((language) => language.rtl)!;
const french = LANGUAGES.find((language) => !language.rtl)!;

beforeEach(async () => {
  jest.useFakeTimers();
  mockReload.mockClear();
  await AsyncStorage.clear();
  jest.spyOn(I18nManager, "forceRTL").mockImplementation(() => undefined);
  jest.spyOn(I18nManager, "allowRTL").mockImplementation(() => undefined);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("applyDirection", () => {
  test("Android: the direction is given time to be saved before the restart ends the app", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const restarting = applyDirection(arabic);
    await jest.advanceTimersByTimeAsync(300);
    expect(I18nManager.forceRTL).toHaveBeenCalledWith(true);
    expect(mockReload).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(200);
    expect(mockReload).toHaveBeenCalledTimes(1);
    expect(await restarting).toBe(true);
  });

  test("once per direction: still in the old one after the restart, it opens as it is", async () => {
    const first = applyDirection(arabic);
    await jest.advanceTimersByTimeAsync(500);
    await first;
    expect(await applyDirection(arabic)).toBe(false);
    expect(mockReload).toHaveBeenCalledTimes(1);
  });

  test("already in the language's direction: no restart", async () => {
    expect(await applyDirection(french)).toBe(false);
    expect(mockReload).not.toHaveBeenCalled();
  });
});
