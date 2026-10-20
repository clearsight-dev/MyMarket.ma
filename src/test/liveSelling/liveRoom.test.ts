/**
 * These test sdk-apptile-live-selling's announcement to a live show's room (`announceAddToLiveRoom`)
 * inside the base app: ported from the app's own tests (src/core/services/liveRoom.test.ts) on
 * 2026-10-21, when the code moved to the SDK (0.14.0), until the SDK has a React Native test setup.
 */
import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, render } from "@testing-library/react-native";
import { createElement } from "react";
import { memoryStorage } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client";
import { announceAddToLiveRoom } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveRoom";
import { LiveSellingProvider } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider";

// Jest lets a mock factory read only names that start with "mock".
const mockSendCartAnnouncement = jest.fn<(productTitle: string, sellId?: string | null) => Promise<void>>();
// The SDK's engine (Zego's, on a phone), which `announceAddToLiveRoom` calls.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/engine", () => ({
  engine: { sendCartAnnouncement: (productTitle: string, sellId?: string | null) => mockSendCartAnnouncement(productTitle, sellId) },
}));
// The gateway's client, which the provider configures as it mounts: nothing to reach here.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveSelling", () => ({ liveSelling: { configure: () => undefined } }));

/** The app's error reports: `LiveSellingProvider`'s `onWarning` (App.tsx passes Sentry's `captureWarning`). */
const onWarning = jest.fn();

describe("telling the live show's room about an add", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await render(createElement(LiveSellingProvider, { config: { apiUrl: "https://live-selling.test", companyId: "test", storage: memoryStorage() }, onWarning, children: null }));
  });

  test("sends the product's title and its lot number to the room, through the SDK's engine", () => {
    mockSendCartAnnouncement.mockResolvedValue(undefined);
    announceAddToLiveRoom("Everyday Crew Tee", { lotNumber: "104" });
    expect(mockSendCartAnnouncement).toHaveBeenCalledWith("Everyday Crew Tee", "104");
    announceAddToLiveRoom("Silk Scarf", { lotNumber: null });
    expect(mockSendCartAnnouncement).toHaveBeenLastCalledWith("Silk Scarf", null);
  });

  test("a send that fails is reported, never thrown at the add that landed", async () => {
    const failure = new Error("room gone");
    mockSendCartAnnouncement.mockRejectedValue(failure);
    expect(() => announceAddToLiveRoom("Everyday Crew Tee", { lotNumber: "104" })).not.toThrow();
    await act(async () => undefined);
    expect(onWarning).toHaveBeenCalledWith(failure, expect.objectContaining({ at: "announceAddToLiveRoom" }));
  });
});
