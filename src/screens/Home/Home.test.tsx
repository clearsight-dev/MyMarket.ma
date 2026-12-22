import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent, within } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Linking, type RefreshControlProps } from "react-native";
import { liveSelling } from "@tiledev/sdk-apptile-live-selling";
import { resetShowReminders } from "@/core/providers";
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
const mockRail = { onAir: null, videoActive: false, previewActive: false, replays: [], refresh: jest.fn(async () => undefined), viewed: jest.fn() };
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
  refresh: jest.fn(async () => undefined),
};
// What the phone says when Remind me reads it afresh; `push.enabled` can lag behind it (iOS, before push starts).
const mockPhone = { permission: "undetermined", optedIn: false };
jest.mock("@tiledev/sdk-tile-notification", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-tile-notification"),
  usePushNotifications: () => mockPush,
  onesignal: { getPermissionStatus: async () => mockPhone.permission, isOptedIn: async () => mockPhone.optedIn },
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
const mockShowToast = jest.fn();
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  showToast: (...args: unknown[]) => mockShowToast(...args),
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
  mockPush.enabled = false;
  mockPhone.permission = "undetermined";
  mockPhone.optedIn = false;
  jest.restoreAllMocks();
  resetShowReminders();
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

describe("Home's upcoming strip: Remind me opens the sheet", () => {
  const remindMe = () => screen.getByRole("button", { name: "Remind me: Holiday PJ restock" });
  const press = (name: string) => userEvent.setup().press(screen.getByRole("button", { name }));

  test("Turn on notifications asks the phone, and You're on the list follows when it allows", async () => {
    await renderTile(<Home />);
    await userEvent.setup().press(remindMe());
    expect(mockPush.turnOn).not.toHaveBeenCalled();
    await press("Turn on notifications");
    expect(mockPush.turnOn).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("header", { name: "You're on the list" })).toBeOnTheScreen();
    expect(mockPush.openSettings).not.toHaveBeenCalled();
  });

  test("a \"denied\" answer (Android's not-decided after Don't allow) turns the button into Open settings", async () => {
    mockPush.turnOn.mockResolvedValueOnce("denied");
    await renderTile(<Home />);
    await userEvent.setup().press(remindMe());
    await press("Turn on notifications");
    await press("Open settings");
    expect(mockPush.openSettings).toHaveBeenCalledTimes(1);
  });

  test("refused for good: Open settings, without asking", async () => {
    mockPush.permission = "denied";
    await renderTile(<Home />);
    await userEvent.setup().press(remindMe());
    await press("Open settings");
    expect(mockPush.turnOn).not.toHaveBeenCalled();
    expect(mockPush.openSettings).toHaveBeenCalledTimes(1);
  });

  test("notifications on, read afresh at the tap (push.enabled still says off): You're on the list, and Add to calendar opens the show's entry", async () => {
    mockPhone.permission = "granted";
    mockPhone.optedIn = true;
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue();
    await renderTile(<Home />);
    await userEvent.setup().press(remindMe());
    expect(screen.getByRole("header", { name: "You're on the list" })).toBeOnTheScreen();
    await press("Add to calendar");
    expect(openURL).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/calendar\.google\.com\/.*Holiday/));
    expect(mockPush.turnOn).not.toHaveBeenCalled();
    expect(mockPush.refresh).toHaveBeenCalled();
    // The Remind me counted on the show (ENG-1065).
    expect(liveSelling.streams.countReminder).toHaveBeenCalledWith("s1");
  });
});


describe("Home's upcoming strip: subscribed, and unsubscribing", () => {
  const remindMe = () => screen.getByRole("button", { name: "Remind me: Holiday PJ restock" });
  const subscribed = () => screen.getByRole("button", { name: "Reminder set, tap for options: Holiday PJ restock" });

  test("a counted Remind me turns the button into Reminder set with a tick; it opens the sheet, and only Remove reminder there takes it back", async () => {
    mockPhone.permission = "granted";
    mockPhone.optedIn = true;
    await renderTile(<Home />);
    await userEvent.setup().press(remindMe());
    // Right after a Remind me, the sheet already offers Remove reminder.
    expect(screen.getByRole("button", { name: "Remove reminder" })).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("button", { name: "Done" }));
    expect(subscribed()).toHaveTextContent("Reminder set");
    expect(within(subscribed()).getByTestId("icon:checkmark-circle")).toBeOnTheScreen();
    // Reminder set opens "You're on the list" again: nothing is taken back yet.
    await userEvent.setup().press(subscribed());
    expect(screen.getByRole("header", { name: "You're on the list" })).toBeOnTheScreen();
    expect(liveSelling.streams.uncountReminder).not.toHaveBeenCalled();
    // Done keeps it.
    await userEvent.setup().press(screen.getByRole("button", { name: "Done" }));
    expect(subscribed()).toBeOnTheScreen();
    // Remove reminder, small and red under Done, takes it back; the go-live push is the store's and unchanged.
    await userEvent.setup().press(subscribed());
    const remove = screen.getByRole("button", { name: "Remove reminder" });
    expect(within(remove).getByText("Remove reminder")).toHaveStyle({ color: "#D92D20", fontSize: 13 });
    await userEvent.setup().press(remove);
    expect(liveSelling.streams.uncountReminder).toHaveBeenCalledWith("s1");
    expect(remindMe()).toHaveTextContent("Remind me");
    expect(mockShowToast).toHaveBeenCalledWith("Reminder removed", "info");
  });

  test("an undo that fails says nothing: the reminder stays set, and so does the button", async () => {
    mockPhone.permission = "granted";
    mockPhone.optedIn = true;
    jest.mocked(liveSelling.streams.isReminded).mockResolvedValue(true);
    jest.mocked(liveSelling.streams.uncountReminder).mockResolvedValueOnce(null);
    mockShowToast.mockClear();
    await renderTile(<Home />);
    await userEvent.setup().press(await screen.findByRole("button", { name: "Reminder set, tap for options: Holiday PJ restock" }));
    await userEvent.setup().press(screen.getByRole("button", { name: "Remove reminder" }));
    expect(liveSelling.streams.uncountReminder).toHaveBeenCalledWith("s1");
    expect(await screen.findByRole("button", { name: "Reminder set, tap for options: Holiday PJ restock" })).toBeOnTheScreen();
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  test("a show this phone already counted reads Reminder set when Home opens", async () => {
    jest.mocked(liveSelling.streams.isReminded).mockResolvedValue(true);
    await renderTile(<Home />);
    expect(await screen.findByRole("button", { name: "Reminder set, tap for options: Holiday PJ restock" })).toBeOnTheScreen();
  });
});
