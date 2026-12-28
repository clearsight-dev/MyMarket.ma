import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import type { StoreCreditEntry, StoreCreditPage } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import StoreCredit from "./index";

// Store Credit on sdk-shopify's `useStoreCreditPage` (0.15, "Way 1"): the screen's wiring.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true };
let mockFocusEffects: unknown[] = [];
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useIsFocused: () => true,
  useFocusEffect: (effect: unknown) => {
    mockFocusEffects.push(effect);
  },
}));
let mockPage: StoreCreditPage;
const mockSignInStart = jest.fn();
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useStoreCreditPage: () => mockPage,
  useCustomer: () => ({ loggedIn: false }),
  useSignIn: () => ({ start: mockSignInStart, signingIn: false, failed: false }),
  useCart: () => ({ itemCount: 0 }),
}));
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "storeCredit.tile1": {"title": "Store Credit"},
  "storeCredit.tile2": {"icon": "wallet-outline", "title": "Sign in to see your credit", "message": "Your store credit and the transactions behind it will appear here once you sign in.", "actionLabel": "Sign In"},
  "storeCredit.tile4": {"title": "Activity", "showCount": false, "spacing": {"paddingTop": 0, "paddingRight": 16, "paddingBottom": 4, "paddingLeft": 16}},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

const ENTRY = { id: "e1", kind: "credit", isCredit: true, amount: { amount: "20.00", currencyCode: "USD" }, createdAt: "2026-10-05T15:00:00Z", note: null, orderName: null } as unknown as StoreCreditEntry;

beforeEach(() => {
  jest.clearAllMocks();
  mockFocusEffects = [];
  mockPage = {
    signedOut: false,
    balance: { amount: "50.00", currencyCode: "USD" },
    balanceLoading: false,
    balanceFailed: false,
    history: { source: "tile", available: true, entries: [ENTRY], loading: false, loadingMore: false, hasMore: false, error: null, loadMore: jest.fn(), refresh: jest.fn(async () => undefined) },
    historyShown: true,
    historyLoading: false,
    historyFailed: false,
    refreshing: false,
    pullToRefresh: jest.fn(),
    retrying: false,
    retry: jest.fn(),
    viewed: jest.fn(),
  };
});

describe("Store Credit, on sdk-shopify's useStoreCreditPage", () => {
  test("the balance and the activity, read again on each visit", async () => {
    await renderTile(<StoreCredit />);
    expect(mockFocusEffects).toContain(mockPage.viewed);
    expect(screen.getByText("$50.00")).toBeOnTheScreen();
    expect(screen.getByText("Activity")).toBeOnTheScreen();
    expect(screen.getAllByText(/\$20\.00/).length).toBeGreaterThan(0);
  });

  test("signed out: the prompt, which signs in, and no activity", async () => {
    const user = userEvent.setup();
    mockPage = { ...mockPage, signedOut: true, balance: null, historyShown: false };
    await renderTile(<StoreCredit />);
    expect(screen.queryByText("Activity")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Sign In" }));
    expect(mockSignInStart).toHaveBeenCalledTimes(1);
  });

  test("a first load that failed: Retry reads the balance and the activity again (ENG-674)", async () => {
    const user = userEvent.setup();
    mockPage = { ...mockPage, balance: null, balanceFailed: true, history: { ...mockPage.history, entries: [] }, historyFailed: true };
    await renderTile(<StoreCredit />);
    await user.press(screen.getByRole("button", { name: "Retry" }));
    expect(mockPage.retry).toHaveBeenCalledTimes(1);
    expect(mockPage.history.refresh).not.toHaveBeenCalled();
  });

  test("while Retry runs: the card's and the list's spinners, not their errors", async () => {
    mockPage = { ...mockPage, balance: null, balanceLoading: true, history: { ...mockPage.history, entries: [] }, historyLoading: true, retrying: true };
    await renderTile(<StoreCredit />);
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load your activity")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Loading your activity")).toBeOnTheScreen();
    expect(screen.getByLabelText("Loading your store credit")).toBeOnTheScreen();
  });
});
