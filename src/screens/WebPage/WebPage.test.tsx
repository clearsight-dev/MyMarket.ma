import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { BackHandler, Linking } from "react-native";
import { STORE_WEB_HOSTS } from "@/config";
import { inAppLanguage } from "@/core/services/storeLinks";
import { renderTile } from "@/test/renderTile";
import WebPage from "./index";
import { tabPage } from "@/navigation/tabPage";

// A store page in the app's own frame (2026-10-19): the route's page in WebPage01 under SettingsHeader01,
// the bar's title the route's or the page's own, back inside the page first, other sites on the phone.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: jest.fn(() => true) };
let mockParams: { url?: string; title?: string } | undefined;
let mockOnShow = true;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
  useIsFocused: () => mockOnShow,
}));
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCart: () => ({ itemCount: 2 }),
}));
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "webPage.tile1": {"showCart": false, "showDivider": true},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({ type: "opened" })) }));
/** The web view's own "go back a page": the shared stand-in has no commands. */
const mockGoBackInPage = jest.fn();
jest.mock("react-native-webview", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const WebView = React.forwardRef(function WebView(props: Record<string, unknown>, ref) {
    React.useImperativeHandle(ref, () => ({ goBack: () => mockGoBackInPage(), injectJavaScript: () => undefined }));
    return React.createElement(View, { ...props, testID: "webview" });
  });
  return { WebView, default: WebView };
});

const FAQ = `https://${STORE_WEB_HOSTS[0]}/pages/faq`;
const RETURNS = `https://${STORE_WEB_HOSTS[0]}/pages/returns`;

const webPage = () => screen.getByTestId("webview", { includeHiddenElements: true });
const backButton = () => screen.getByRole("button", { name: "Go back" });

/** The web view loads a page, with the title it reports. */
async function pageLoads(url: string, title: string) {
  const onLoad = webPage().props.onLoad as (event: { nativeEvent: { url: string; title: string } }) => void;
  await act(async () => onLoad({ nativeEvent: { url, title } }));
}

/** The web view reports whether it can go back (its navigation state, handed over as it is). */
async function pageCanGoBack(canGoBack: boolean) {
  const report = webPage().props.onNavigationStateChange as (state: { url: string; canGoBack: boolean; loading: boolean }) => void;
  await act(async () => report({ url: RETURNS, canGoBack, loading: false }));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { url: FAQ, title: "FAQ" };
  mockOnShow = true;
});

describe("a store page in the app's own frame", () => {
  test("the route's page in the web view, the route's title in the bar, no cart, a line under the bar", async () => {
    await renderTile(<WebPage />);
    expect(webPage()).toHaveProp("source", { uri: inAppLanguage(FAQ) });
    expect(screen.getByText("FAQ")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Cart/ })).not.toBeOnTheScreen();
    // The route's title stays, whatever the page calls itself.
    await pageLoads(FAQ, "Frequently Asked Questions – Skandi");
    expect(screen.getByText("FAQ")).toBeOnTheScreen();
  });

  test("without a title, the bar shows the page's own once it has loaded, and follows the page", async () => {
    mockParams = { url: FAQ };
    await renderTile(<WebPage />);
    await pageLoads(FAQ, "Frequently Asked Questions – Skandi");
    expect(screen.getByText("Frequently Asked Questions – Skandi")).toBeOnTheScreen();
    await pageLoads(RETURNS, "Returns – Skandi");
    expect(screen.getByText("Returns – Skandi")).toBeOnTheScreen();
  });

  test("back goes back inside the page while it can, then leaves to where the shopper was", async () => {
    const user = userEvent.setup();
    await renderTile(<WebPage />);
    await pageCanGoBack(true);
    await user.press(backButton());
    expect(mockGoBackInPage).toHaveBeenCalledTimes(1);
    expect(mockNav.goBack).not.toHaveBeenCalled();
    await pageCanGoBack(false);
    await user.press(backButton());
    expect(mockGoBackInPage).toHaveBeenCalledTimes(1);
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("opened from a link with nothing behind it, back leaves to Home", async () => {
    const user = userEvent.setup();
    mockNav.canGoBack.mockReturnValueOnce(false);
    await renderTile(<WebPage />);
    await user.press(backButton());
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", tabPage("Home"));
  });

  test("a link to another site, an email or a phone number opens on the phone; the store's own domain stays", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await renderTile(<WebPage />);
    const ask = webPage().props.onShouldStartLoadWithRequest as (request: { url: string; navigationType: string; isTopFrame: boolean }) => boolean;
    expect(ask({ url: "https://www.instagram.com/skandi", navigationType: "click", isTopFrame: true })).toBe(false);
    expect(ask({ url: "mailto:help@skandi.example", navigationType: "click", isTopFrame: true })).toBe(false);
    expect(ask({ url: RETURNS, navigationType: "click", isTopFrame: true })).toBe(true);
    expect(openURL.mock.calls).toEqual([["https://www.instagram.com/skandi"], ["mailto:help@skandi.example"]]);
  });

  test("Android's back goes to the page while the screen is on show", async () => {
    const listen = jest.spyOn(BackHandler, "addEventListener");
    await renderTile(<WebPage />);
    expect(listen).toHaveBeenCalledWith("hardwareBackPress", expect.any(Function));
    listen.mockRestore();
  });

  test("with another screen over it, Android's back isn't the page's", async () => {
    const listen = jest.spyOn(BackHandler, "addEventListener");
    mockOnShow = false;
    await renderTile(<WebPage />);
    expect(listen).not.toHaveBeenCalled();
    listen.mockRestore();
  });

  test("a link that names no page, or not the store's (the route's link keeps only those), says the page can't load", async () => {
    mockParams = { url: "" };
    await renderTile(<WebPage />);
    expect(screen.getByRole("alert", { name: "Couldn't load this page." })).toBeOnTheScreen();
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
  });
});
