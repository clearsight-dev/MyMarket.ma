import { expect, jest, test } from "@jest/globals";
import { createSegmentAnalyticsAdapter } from "./segmentAdapter.native";

// Jest lets a mock factory read only names that start with "mock".
const mockSegment = { identify: jest.fn(async () => undefined), track: jest.fn(async () => undefined), screen: jest.fn(async () => undefined), reset: jest.fn(async () => undefined) };
const mockCreate = jest.fn((_config: { writeKey: string }) => mockSegment);
jest.mock("@segment/analytics-react-native", () => ({ createClient: (config: { writeKey: string }) => mockCreate(config) }));

test("Segment hears the plan's events and one screen per page, and nothing else", async () => {
  const adapter = createSegmentAnalyticsAdapter("key");
  await adapter.init?.();
  expect(mockCreate).toHaveBeenCalledWith({ writeKey: "key" });
  adapter.identify?.("install-1");
  adapter.track?.("search", { term: "lait", totalItemsSearch: 98, platform: "ios" });
  adapter.track?.("banner_click", {});
  // The provider sends both for a page.
  adapter.screen?.("Home", {});
  adapter.track?.("pageView", { pageId: "Home", pageName: "Home" });
  expect(mockSegment.identify).toHaveBeenCalledWith("install-1", undefined);
  expect(mockSegment.track.mock.calls).toEqual([["search", { term: "lait" }]]);
  expect(mockSegment.screen.mock.calls).toEqual([["pageView", { pageId: "Home", pageName: "Home" }]]);
});
