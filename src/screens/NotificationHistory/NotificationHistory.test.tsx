import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import type { NotificationHistoryPage, SentNotification } from "@tiledev/sdk-tile-notification";
import { Linking } from "react-native";
import { APP_INFO } from "@/core/providers";
import { renderTile } from "@/test/renderTile";
import NotificationHistory from "./index";

// Notification history on sdk-tile-notification's `useNotificationHistoryPage` (0.5, "Way 1"): the
// screen's wiring; a push's link leads where `pushLinks` says (its own test).

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true };
let mockFocusEffects: unknown[] = [];
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useFocusEffect: (effect: unknown) => {
    mockFocusEffects.push(effect);
  },
}));
let mockPage: NotificationHistoryPage;
jest.mock("@tiledev/sdk-tile-notification", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-tile-notification"),
  useNotificationHistoryPage: () => mockPage,
}));
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "notificationHistory.tile1": {"title": "Notifications", "showCart": false, "showDivider": false},
  "notificationHistory.tile2": {"icon": "notifications-outline", "title": "No notifications yet", "message": "Offers and product drops will show up here."},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

const push = (id: string, title: string, link: string | null) =>
  ({ id, title, body: "Tap to see", sentAt: "2026-10-12T10:00:00Z", imageUrl: null, link }) as SentNotification;

beforeEach(() => {
  jest.clearAllMocks();
  mockFocusEffects = [];
  mockPage = {
    notifications: [push("1", "New arrivals", "mymarket://collections/new"), push("2", "Hello", null)],
    status: "ready",
    refreshing: false,
    pullToRefresh: jest.fn(),
    refresh: jest.fn(),
    viewed: jest.fn(() => () => undefined),
  };
});

describe("notification history, on sdk-tile-notification's useNotificationHistoryPage", () => {
  test("marked seen while on screen (the SDK's viewed, on focus)", async () => {
    await renderTile(<NotificationHistory />);
    expect(mockFocusEffects).toContain(mockPage.viewed);
  });

  test("a push whose link leads somewhere opens it; one that leads nowhere isn't a button", async () => {
    const user = userEvent.setup();
    await renderTile(<NotificationHistory />);
    await user.press(screen.getByRole("button", { name: /New arrivals/ }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Collection", { handle: "new" });
    expect(screen.queryByRole("button", { name: /Hello/ })).not.toBeOnTheScreen();
  });

  test("the store's own link shape (collection/…, product/…) opens too; the app's bare address leads nowhere", async () => {
    mockPage = {
      ...mockPage,
      notifications: [push("4", "Friday", "shop.1.app://collection/blackfriday"), push("5", "Juice", "shop.1.app://product/guava"), push("6", "Bare", "shop.1.app://")],
    };
    const user = userEvent.setup();
    await renderTile(<NotificationHistory />);
    await user.press(screen.getByRole("button", { name: /Friday/ }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Collection", { handle: "blackfriday" });
    await user.press(screen.getByRole("button", { name: /Juice/ }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Product", { handle: "guava" });
    expect(screen.queryByRole("button", { name: /Bare/ })).not.toBeOnTheScreen();
  });

  test("a website's page and the app's other pages open as well", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    mockPage = { ...mockPage, notifications: [push("7", "Read", "https://example.com/news"), push("8", "Basket", "shop.1.app://cart")] };
    const user = userEvent.setup();
    await renderTile(<NotificationHistory />);
    await user.press(screen.getByRole("button", { name: /Read/ }));
    expect(openURL).toHaveBeenCalledWith("https://example.com/news");
    await user.press(screen.getByRole("button", { name: /Basket/ }));
    expect(openURL).toHaveBeenLastCalledWith(expect.stringMatching(/:\/\/cart$/));
  });

  test("a live show's push opens nothing: the D2C base has no live selling, so its row isn't a button", async () => {
    mockPage = { ...mockPage, notifications: [push("3", "We're live!", "mymarket://live-selling/abc123")] };
    await renderTile(<NotificationHistory />);
    expect(screen.getByText("We're live!")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /We're live!/ })).not.toBeOnTheScreen();
  });

  test("a push with no image shows the app's own icon in its place (ENG-949)", async () => {
    await renderTile(<NotificationHistory />);
    const placeholders = screen.getAllByTestId("notification-placeholder");
    expect(placeholders).toHaveLength(2);
    for (const placeholder of placeholders) expect(placeholder).toHaveProp("source", APP_INFO.icon);
  });

  test("nothing sent yet: the empty state", async () => {
    mockPage = { ...mockPage, notifications: [], status: "empty" };
    await renderTile(<NotificationHistory />);
    expect(screen.getByText("No notifications yet")).toBeOnTheScreen();
  });
});
