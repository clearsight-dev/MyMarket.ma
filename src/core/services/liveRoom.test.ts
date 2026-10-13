import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act } from "@testing-library/react-native";
import { announceAddToLiveRoom } from "./liveRoom";

// Jest lets a mock factory read only names that start with "mock".
const mockSendCartAnnouncement = jest.fn<(productTitle: string, sellId?: string | null) => Promise<void>>();
jest.mock("@tiledev/sdk-apptile-live-selling", () => ({
  liveEngine: { sendCartAnnouncement: (productTitle: string, sellId?: string | null) => mockSendCartAnnouncement(productTitle, sellId) },
}));
const mockCaptureWarning = jest.fn();
jest.mock("@/core/utils/log", () => ({ captureWarning: (...args: unknown[]) => mockCaptureWarning(...args) }));

describe("telling the live show's room about an add", () => {
  beforeEach(() => {
    jest.clearAllMocks();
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
    expect(mockCaptureWarning).toHaveBeenCalledWith(failure, expect.objectContaining({ at: "announceAddToLiveRoom" }));
  });
});
