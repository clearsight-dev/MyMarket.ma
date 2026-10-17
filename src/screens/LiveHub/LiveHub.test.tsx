import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import type { LiveHubPage, LiveStream, Replay } from "@tiledev/sdk-apptile-live-selling";
import { renderTile } from "@/test/renderTile";
import LiveHub from "./index";

// The Live tab on sdk-apptile-live-selling's `useLiveHubPage` (0.11, "Way 1"), moved from
// `useLiveHubPage`: the screen's wiring. Paging, states and the card's picture rule are the SDK's.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn() };
let mockFocusEffects: unknown[] = [];
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useIsFocused: () => true,
  useFocusEffect: (effect: unknown) => {
    mockFocusEffects.push(effect);
  },
}));
let mockPage: LiveHubPage;
let mockOptions: { screenOnShow?: boolean } = {};
jest.mock("@tiledev/sdk-apptile-live-selling", () => ({
  ...jest.requireActual<Record<string, unknown>>("../../test/stand-ins/liveSelling"),
  useLiveHubPage: (options: typeof mockOptions) => {
    mockOptions = options;
    return mockPage;
  },
}));
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCart: () => ({ itemCount: 0 }),
  // The header's wishlist button reads the saved products' count.
  useWishlist: () => ({ ids: [] }),
}));
jest.mock("@/core/hooks/notifications", () => ({ useUnreadNotificationCount: () => 0 }));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (_path: unknown, defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults }),
}));

const REPLAY = { id: "feed-1", streamingId: "s-1", title: "Fall Drop", videoUrl: "https://v/1.m3u8", thumbnailUrl: null, productIds: [], viewCount: 12, publishedAt: "2026-10-01T10:00:00Z" } as Replay;

function page(overrides: Partial<LiveHubPage> = {}): LiveHubPage {
  return {
    onAir: null,
    viewerCount: null,
    videoActive: false,
    replays: [REPLAY],
    status: "ready",
    loadingMore: false,
    loadMore: jest.fn(),
    refreshing: false,
    pullToRefresh: jest.fn(),
    refresh: jest.fn(),
    viewed: jest.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockFocusEffects = [];
  mockPage = page();
});

describe("the Live tab, on sdk-apptile-live-selling's useLiveHubPage", () => {
  test("the card may play only while the tab is on show; each visit reads again", async () => {
    await renderTile(<LiveHub />);
    expect(mockOptions.screenOnShow).toBe(true);
    expect(mockFocusEffects).toContain(mockPage.viewed);
  });

  test("a recording opens its replay; \"Shop Past lives\" heads them", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveHub />);
    expect(screen.getByText("Shop Past lives")).toBeOnTheScreen();
    await user.press(screen.getAllByRole("button", { name: /Fall Drop/ })[0]);
    expect(mockNav.navigate).toHaveBeenCalledWith("Replay", { feedId: "feed-1" });
  });

  test("a show on air: \"Live now\" and its card, which opens the show", async () => {
    const user = userEvent.setup();
    const show = { streamingId: "s-9", title: "Friday Live", thumbnailUrl: null, startedAtMs: Date.now() - 60_000, isAuction: false, products: [], status: "live" } as unknown as LiveStream;
    mockPage = page({ onAir: show });
    await renderTile(<LiveHub />);
    expect(screen.getByText("Live now")).toBeOnTheScreen();
    await user.press(screen.getAllByRole("button", { name: /Friday Live/ })[0]);
    expect(mockNav.navigate).toHaveBeenCalledWith("Live", { streamId: "s-9" });
  });

  test("nothing to show: \"No shows yet\" goes Home; a failed read offers Try again", async () => {
    const user = userEvent.setup();
    mockPage = page({ status: "empty", replays: [] });
    await renderTile(<LiveHub />);
    await user.press(screen.getByRole("button", { name: "Start Shopping" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "Home" });
    mockPage = page({ status: "failed", replays: [] });
    await renderTile(<LiveHub />);
    await user.press(screen.getByRole("button", { name: "Try again" }));
    expect(mockPage.refresh).toHaveBeenCalledTimes(1);
  });
});
