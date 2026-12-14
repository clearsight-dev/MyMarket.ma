import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import Account from "./index";

// Account on sdk-shopify ("Way 1"): the profile tile takes the SDK's customer and its save
// (`updateProfile`, whose "Profile updated" is the SDK's alert), sign-in is `useSignIn`, the store-credit
// row the SDK's balance, Logout the SDK's `logout` (moved from `useEditProfile` and `useSignIn`).

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useFocusEffect: jest.fn(),
}));
let mockSignInOptions: { onOpenSignInPage?: (method: string) => void } = {};
const mockLogout = jest.fn(async () => undefined);
let mockLoggedIn = true;
// The app's store-credit source (app.json `extra.storeCredit`): null when the app has none.
let mockCreditSource: string | null = "tile";
const mockOpenWebPage = jest.fn();
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  openWebPage: (...args: unknown[]) => mockOpenWebPage(...args),
  useCart: () => ({ itemCount: 0 }),
  useCustomer: () => ({
    loggedIn: mockLoggedIn,
    restoring: false,
    customer: mockLoggedIn ? { id: "gid://shopify/Customer/7", firstName: "Jess", lastName: "Marie", email: "jess@example.com", acceptsMarketing: false } : null,
    logout: mockLogout,
    updateProfile: jest.fn(async () => true),
    refresh: jest.fn(async () => null),
  }),
  useStoreCredit: () => ({
    source: mockCreditSource,
    balance: mockLoggedIn && mockCreditSource ? { amount: "50.00", currencyCode: "USD" } : null,
    available: mockLoggedIn && !!mockCreditSource,
    refresh: jest.fn(async () => undefined),
  }),
  useSignIn: (options: typeof mockSignInOptions) => {
    mockSignInOptions = options;
    return { start: jest.fn(async () => undefined), signingIn: false, failed: false };
  },
}));
jest.mock("@tiledev/sdk-tile-notification", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-tile-notification"),
  usePushNotifications: () => ({ permission: null, enabled: false }),
}));
// What the Live Layer has published, by tile ("account.tile10"): nothing unless a test sets it.
let mockPublished: Record<string, object> = {};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockLoggedIn = true;
  mockCreditSource = "tile";
  mockPublished = {};
});

describe("Account, on sdk-shopify", () => {
  test("who is signed in, by the SDK's customer; the store credit row shows the SDK's balance", async () => {
    await renderTile(<Account />);
    expect(screen.getByText(/Jess Marie/)).toBeOnTheScreen();
    expect(screen.getByText("$50.00")).toBeOnTheScreen();
  });

  test("an app with no store credit has no Store Credit row, whatever the Live Layer says", async () => {
    mockCreditSource = null;
    mockPublished = { "account.tile8": { showStoreCredit: true } };
    await renderTile(<Account />);
    expect(screen.getByText(/Jess Marie/)).toBeOnTheScreen();
    expect(screen.queryByText("Store Credit")).toBeNull();
  });

  test("Logout asks first, then is the SDK's logout", async () => {
    const user = userEvent.setup();
    await renderTile(<Account />);
    await user.press(screen.getAllByRole("button", { name: "Logout" })[0]);
    await user.press(screen.getAllByRole("button", { name: "Logout" }).at(-1)!);
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  test("Notification Center is off until the Live Layer turns it on; then it opens the notifications sent", async () => {
    const user = userEvent.setup();
    await renderTile(<Account />);
    expect(screen.queryByRole("button", { name: "Notification Center" })).not.toBeOnTheScreen();
    mockPublished = { "account.tile10": { showNotificationHistory: true } };
    await renderTile(<Account />);
    await user.press(screen.getByRole("button", { name: "Notification Center" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("NotificationHistory");
  });

  // Apple's Guideline 5.1.1(v): an app with sign-in offers a way to delete the account (2026-10-26).
  test("the delete-account row shows only when the store gives its deletion page, and opens it", async () => {
    const user = userEvent.setup();
    await renderTile(<Account />);
    expect(screen.queryByRole("link", { name: "Delete my account" })).not.toBeOnTheScreen();
    mockPublished = { "account.tile19": { url: "https://example.com/pages/delete-account" } };
    await renderTile(<Account />);
    await user.press(screen.getByRole("link", { name: "Delete my account" }));
    expect(mockOpenWebPage).toHaveBeenCalledWith("https://example.com/pages/delete-account");
  });

  test("signing in on the app's own page goes to SignIn with the method", async () => {
    await renderTile(<Account />);
    mockSignInOptions.onOpenSignInPage?.("password");
    expect(mockNav.navigate).toHaveBeenCalledWith("SignIn", { method: "password" });
  });

  // DEL-4089: the Edit Profile sheet (a Modal) takes its touches through this ScrollView; with the default
  // ("never") a tap while the keyboard was up only closed the keyboard, and Update Profile never ran.
  test("a tap on the Edit Profile sheet's button reaches it while the keyboard is up", async () => {
    await renderTile(<Account />);
    expect(screen.getByTestId("account-scroll").props.keyboardShouldPersistTaps).toBe("handled");
  });
});
