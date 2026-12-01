import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import type { ReactElement } from "react";
import type { RefreshControlProps } from "react-native";
import { renderTile, type HostElement } from "@/test/renderTile";
import Home from "./index";

// Home's live rail on sdk-apptile-live-selling's `useLiveRail` (0.11, "Way 1"), moved from
// `useHomeLiveRail.test.ts`: each visit reads the show on air (`viewed`), and the grid's pull reads the
// rail with the grid (found 2026-10-05: the pull read only the grid).

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn() };
let mockFocusEffects: (() => void)[] = [];
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useIsFocused: () => true,
  useFocusEffect: (effect: () => void) => {
    mockFocusEffects.push(effect);
  },
}));
const mockRail = { onAir: null, videoActive: false, replays: [], refresh: jest.fn(async () => undefined), viewed: jest.fn() };
let mockRailOptions: { screenOnShow?: boolean } = {};
// One show on the upcoming strip, a day off, so its Remind me can be pressed.
const mockUpcoming = {
  shows: [{ streamingId: "s1", title: "Holiday PJ restock", status: "scheduled", scheduledAtMs: Date.now() + 24 * 3_600_000 }],
  nowMs: Date.now(),
  loading: false,
  refresh: async () => {},
};
jest.mock("@tiledev/sdk-apptile-live-selling", () => ({
  ...jest.requireActual<Record<string, unknown>>("../../test/stand-ins/liveSelling"),
  useLiveRail: (options: typeof mockRailOptions) => {
    mockRailOptions = options;
    return mockRail;
  },
  useUpcomingShows: () => mockUpcoming,
}));
// The phone's notifications, as sdk-tile-notification reports them.
const mockPush = {
  permission: "undetermined" as string | null,
  enabled: false,
  turnOn: jest.fn(async (): Promise<"on" | "denied" | "failed"> => "on"),
  openSettings: jest.fn(),
};
jest.mock("@tiledev/sdk-tile-notification", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-tile-notification"),
  usePushNotifications: () => mockPush,
}));
const mockGridRefresh = jest.fn();
let mockHandle: string | undefined;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCollectionPage: (options: { handle?: string }) => {
    mockHandle = options.handle;
    return {
      title: null, products: [], availableFilters: [], selectedFilters: [], loading: false, loadingMore: false, error: false,
      loadMore: jest.fn(), retry: jest.fn(), refresh: mockGridRefresh, setFilters: jest.fn(), sortId: "featured", setSortId: jest.fn(), removeFilter: jest.fn(),
    };
  },
  useGridColumns: () => ({ columns: "2", setColumns: jest.fn() }),
  useWishlist: () => ({ ids: [], toggle: jest.fn() }),
  useQuickAdd: () => ({ add: jest.fn(), addingProductIds: [] }),
}));
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "home.tile2": {"collectionHandle": "new-arrivals"},
  "home.tile1": {"title": "Past Streams", "cardStyle": "below", "timeFormat": "date", "cardWidthFraction": 0.36, "cardRadius": 10, "showAction": true},
  "home.tile4": {"title": "Featured", "showTitle": false},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

/** Every scroller drawn, as the host renders it. */
function scrollers(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "RCTScrollView") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockFocusEffects = [];
  mockPush.permission = "undetermined";
});

describe("Home, on sdk-apptile-live-selling's useLiveRail", () => {
  test("the rail plays only while Home is on show, and each visit reads the show on air", async () => {
    await renderTile(<Home />);
    expect(mockRailOptions.screenOnShow).toBe(true);
    expect(mockFocusEffects).toContain(mockRail.viewed);
  });

  test("the grid is the tab's collection (the tile's `collectionHandle`)", async () => {
    await renderTile(<Home />);
    expect(mockHandle).toBe("new-arrivals");
  });

  test("one pull reads the grid and the live rail", async () => {
    await renderTile(<Home />);
    // The grid's scroller carries the pull (React Native's stand-in draws none of its props).
    const pull = scrollers()[0].props.refreshControl as ReactElement<RefreshControlProps>;
    await act(async () => pull.props.onRefresh?.());
    expect(mockGridRefresh).toHaveBeenCalledTimes(1);
    expect(mockRail.refresh).toHaveBeenCalledTimes(1);
  });
});

describe("Home's upcoming strip: Remind me turns notifications on", () => {
  const remindMe = () => screen.getByRole("button", { name: "Remind me: Holiday PJ restock" });

  test("asks the phone, and stops there when it allows", async () => {
    await renderTile(<Home />);
    await userEvent.setup().press(remindMe());
    expect(mockPush.turnOn).toHaveBeenCalledTimes(1);
    expect(mockPush.openSettings).not.toHaveBeenCalled();
  });

  test("a \"denied\" answer (Android's not-decided after Don't allow) opens Settings", async () => {
    mockPush.turnOn.mockResolvedValueOnce("denied");
    await renderTile(<Home />);
    await userEvent.setup().press(remindMe());
    expect(mockPush.openSettings).toHaveBeenCalledTimes(1);
  });

  test("refused for good: straight to Settings, without asking", async () => {
    mockPush.permission = "denied";
    await renderTile(<Home />);
    await userEvent.setup().press(remindMe());
    expect(mockPush.turnOn).not.toHaveBeenCalled();
    expect(mockPush.openSettings).toHaveBeenCalledTimes(1);
  });
});
