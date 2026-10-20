import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, render } from "@testing-library/react-native";
import { AppState } from "react-native";
import { LaunchPermissions } from "./LaunchPermissions";

/**
 * When the tracking question starts: once the first render is done, then 1.5 s, with no AppState event
 * involved. The rounds themselves are `trackingPermission.test.ts`'s.
 */

// Jest lets a mock factory read only names that start with "mock".
const mockAskForTracking = jest.fn();
jest.mock("@/core/services/trackingPermission", () => ({ askForTracking: () => mockAskForTracking() }));

/** Moves the clock on, running each timer and the promise callbacks it starts. */
const after = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  jest.useFakeTimers();
  mockAskForTracking.mockClear();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("LaunchPermissions", () => {
  test("asks 1.5 s after the first frame, with no AppState event", async () => {
    const listening = jest.spyOn(AppState, "addEventListener");
    await render(<LaunchPermissions />);
    await after(1_499);
    expect(mockAskForTracking).not.toHaveBeenCalled();
    await after(1);
    expect(mockAskForTracking).toHaveBeenCalledTimes(1);
    expect(listening).not.toHaveBeenCalled();
    listening.mockRestore();
  });

  test("gone before then (the tree remounting): nothing asked from it", async () => {
    const { unmount } = await render(<LaunchPermissions />);
    await after(1_000);
    await unmount();
    await after(5_000);
    expect(mockAskForTracking).not.toHaveBeenCalled();
  });

  test("draws nothing", async () => {
    expect((await render(<LaunchPermissions />)).toJSON()).toBeNull();
  });
});
