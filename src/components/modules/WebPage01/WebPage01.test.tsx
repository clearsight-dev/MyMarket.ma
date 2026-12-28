import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo, BackHandler, Linking, Platform, StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, spinners, type HostElement } from "@/test/renderTile";
import {
  faqUrl,
  fixtures,
  headerAndFooter,
  missingPageUrl,
  orderStatusUrl,
  otherSiteUrl,
  returnsUrl,
  shippingPolicyUrl,
  storeOtherDomain,
} from "./fixtures";
import { HIDDEN_PARTS_STYLE_ID, hiddenPartsCss, hidePartsScript, isOfflineError, pageTitleOf, whereLinkOpens } from "./shared";
import WebPage01 from "./index";

/** What React Native passes a back-button handler, and the press it hands over (Jest has no real one). */
type BackButtonHandler = Parameters<typeof BackHandler.addEventListener>[1];
const BACK_PRESS = { type: "hardwareBackPress", timeStamp: 0 };

/**
 * The web view's own commands: go back a page (Android's back button and the screen's), and run a script
 * in the page (a new window's same-site page). The app's shared stand-in (src/test/stand-ins/webView.ts)
 * is a plain view with no commands, so this test's stand-in adds them. Jest only lets a mocked module's
 * factory use names that start with `mock`.
 */
const mockGoBackInPage = jest.fn();
const mockRunInPage = jest.fn();
jest.mock("react-native-webview", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const WebView = React.forwardRef(function WebView(props: Record<string, unknown>, ref) {
    React.useImperativeHandle(ref, () => ({ goBack: () => mockGoBackInPage(), injectJavaScript: (script: string) => mockRunInPage(script) }));
    return React.createElement(View, { ...props, testID: "webview" });
  });
  return { WebView, default: WebView };
});

const ERROR = "Couldn't load this page.";
const OFFLINE = "You're offline. Check your connection and try again.";
const PREVIEW = "This page shows inside the app on a phone. Here it opens in a new tab.";
const LOADING = "Loading page";

/** The page in its web view (a stand-in in tests that carries its props). */
const webPage = () => screen.getByTestId("webview", { includeHiddenElements: true });

/** Calls one of the web view's event props, as the web view would. */
async function webViewSays(event: string, nativeEvent: Record<string, unknown> = {}) {
  const handler = webPage().props[event] as (event: { nativeEvent: Record<string, unknown> }) => void;
  await act(async () => handler({ nativeEvent }));
}

/** The web view reports where it is (its navigation state, handed over as it is, not in an event). */
async function pageReports(state: { url: string; canGoBack: boolean }) {
  const report = webPage().props.onNavigationStateChange as (state: { url: string; canGoBack: boolean; loading: boolean }) => void;
  await act(async () => report({ ...state, loading: false }));
}

/** The web view asks whether to open an address; true when it may open it there. */
function webViewAsks(request: { url: string; navigationType?: string; isTopFrame?: boolean }): boolean {
  const ask = webPage().props.onShouldStartLoadWithRequest as (request: { url: string }) => boolean;
  return ask(request);
}

/** The loading bar: its track (the progress bar screen readers find) and the line drawn in it. */
function loadingBar() {
  const track = screen.getByRole("progressbar", { name: LOADING });
  const line = track.children[0];
  if (typeof line === "string") throw new Error("the bar has no line");
  return { track, line };
}

/** The cover over the whole page (its background, with or without a spinner); null when there is none. */
function pageCover(): HostElement | null {
  let found: HostElement | null = null;
  const visit = (element: HostElement) => {
    const style = StyleSheet.flatten(element.props.style) ?? {};
    if (element.props.pointerEvents === "none" && style.position === "absolute" && style.bottom === 0) found = element;
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

type FakeStyle = { id: string; textContent: string };
type FakeParent = { appendChild: (style: FakeStyle) => void };

/**
 * A page as small as the hiding script needs: `<html>` (or none yet), a head once it is read, a way to
 * find the stylesheet by its id, the app's message channel and a stand-in MutationObserver. `placed`
 * lists every time the script put the stylesheet somewhere.
 */
function fakePage({ noDocumentYet = false } = {}) {
  const placed: { where: "html" | "head"; style: FakeStyle }[] = [];
  const whenHeadIsRead: (() => void)[] = [];
  const watchers: { callback: () => void; disconnect: ReturnType<typeof jest.fn> }[] = [];
  const page = {
    readyState: "loading",
    head: null as FakeParent | null,
    documentElement: (noDocumentYet ? null : { appendChild: (style: FakeStyle) => void placed.push({ where: "html", style }) }) as FakeParent | null,
    getElementById: (id: string) => placed.find((entry) => entry.style.id === id)?.style ?? null,
    createElement: (): FakeStyle => ({ id: "", textContent: "" }),
    addEventListener: (_event: string, listener: () => void) => void whenHeadIsRead.push(listener),
  };
  class FakeWatcher {
    disconnect = jest.fn();
    constructor(callback: () => void) {
      watchers.push({ callback, disconnect: this.disconnect });
    }
    observe() {}
  }
  const postMessage = jest.fn();
  const script = hidePartsScript("header { display: none !important; }");
  const runScript = () => new Function("window", "document", "MutationObserver", script)({ ReactNativeWebView: { postMessage } }, page, FakeWatcher);
  return { page, placed, whenHeadIsRead, watchers, postMessage, runScript };
}

/**
 * Android's back button. Jest runs as iOS, where React Native's BackHandler does nothing, so this keeps
 * the handlers the tile asks for and calls them as Android does: newest first, until one takes the press.
 */
function androidBackButton() {
  const handlers: BackButtonHandler[] = [];
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
    handlers.push(handler);
    return {
      remove: () => {
        const index = handlers.indexOf(handler);
        if (index >= 0) handlers.splice(index, 1);
      },
    };
  });
  return {
    /** Presses back: true when the tile took the press, false when it's left to the screen (which leaves). */
    press: async () => {
      let taken = false;
      await act(async () => {
        for (const handler of [...handlers].reverse()) {
          if (handler(BACK_PRESS)) {
            taken = true;
            break;
          }
        }
      });
      return taken;
    },
  };
}

afterEach(() => {
  // React Native's own stand-ins for AccessibilityInfo and Linking are mocks already, so a spy on them keeps their calls.
  jest.clearAllMocks();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("WebPage01, the page and its loading bar", () => {
  test("shows the page in a web view that asks the tile about every address, on the page's background", async () => {
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    expect(webPage()).toHaveProp("source", { uri: faqUrl });
    expect(webPage()).toHaveProp("originWhitelist", ["*"]);
    expect(webPage()).toHaveProp("allowsInlineMediaPlayback", true);
    // Nothing to hide: no script goes into the page.
    expect(webPage().props.injectedJavaScriptBeforeContentLoaded).toBeUndefined();
    expect(webPage().props.injectedJavaScript).toBeUndefined();
    expect(drawnByTile()[0]).toHaveStyle({ flex: 1, backgroundColor: THEME.colors.background.light });
    expect(webPage()).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("a thin bar in the theme's onBackground across the top while the page loads, a tenth wide at once, over the page", async () => {
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    const { track, line } = loadingBar();
    expect(track).toHaveStyle({ position: "absolute", top: 0, left: 0, right: 0, height: 3 });
    expect(track).toHaveProp("pointerEvents", "none");
    expect(line).toHaveStyle({ height: 3, width: "10%", backgroundColor: THEME.colors.onBackground.light });
    // No cover and no spinner in the bar's style: the page shows as it draws.
    expect(spinners()).toHaveLength(0);
    expect(webPage()).toHaveProp("importantForAccessibility", "auto");
  });

  test("the bar creeps with the page's load, and goes once it has loaded", async () => {
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    await webViewSays("onLoadProgress", { progress: 0.45 });
    expect(loadingBar().line).toHaveStyle({ width: "45%" });
    expect(loadingBar().track).toHaveProp("accessibilityValue", { min: 0, max: 100, now: 45 });
    await webViewSays("onLoadProgress", { progress: 0.9 });
    expect(loadingBar().line).toHaveStyle({ width: "90%" });
    await webViewSays("onLoadProgress", { progress: 1 });
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
  });

  test("the bar goes when the page has loaded, and comes back for a page opened inside it, not for a history change", async () => {
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    await webViewSays("onLoadEnd");
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
    // Android reports the page's own history changes (pushState) as a start that loads nothing.
    await webViewSays("onLoadStart", { url: `${faqUrl}#shipping`, loading: false });
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
    await webViewSays("onLoadStart", { url: returnsUrl, loading: true });
    expect(loadingBar().line).toHaveStyle({ width: "10%" });
  });
});

describe("WebPage01, the cover with a spinner", () => {
  test("covers the page in its background with a spinner named for screen readers until it is drawn; no bar", async () => {
    await renderTile(<WebPage01 {...fixtures.spinnerCover} />);
    expect(webPage()).toHaveProp("source", { uri: shippingPolicyUrl });
    const spinner = screen.getByRole("progressbar", { name: LOADING });
    expect(spinner).toHaveProp("color", THEME.colors.primary.light);
    expect(spinner.parent).toHaveStyle({ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: THEME.colors.background.light });
    expect(spinners()).toHaveLength(1);
    // The covered page is out of screen readers' reach.
    expect(webPage()).toHaveProp("importantForAccessibility", "no-hide-descendants");
    expect(webPage()).toHaveProp("accessibilityElementsHidden", true);
  });

  test("lifts once the page is drawn enough, before its last scripts have loaded", async () => {
    await renderTile(<WebPage01 {...fixtures.spinnerCover} />);
    await webViewSays("onLoadProgress", { progress: 0.5 });
    expect(spinners()).toHaveLength(1);
    await webViewSays("onLoadProgress", { progress: 0.7 });
    expect(spinners()).toHaveLength(0);
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
    expect(webPage()).toHaveProp("importantForAccessibility", "auto");
  });

  test("lifts when the page has loaded, and stays down for a page opened inside it", async () => {
    await renderTile(<WebPage01 {...fixtures.spinnerCover} />);
    await webViewSays("onLoadEnd");
    expect(spinners()).toHaveLength(0);
    await webViewSays("onLoadStart", { url: returnsUrl, loading: true });
    await webViewSays("onLoadProgress", { progress: 0.2 });
    expect(spinners()).toHaveLength(0);
  });

  test("a page that never reports enough progress still shows after 8 seconds", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    await renderTile(<WebPage01 {...fixtures.spinnerCover} />);
    await act(async () => {
      jest.advanceTimersByTime(7900);
    });
    expect(spinners()).toHaveLength(1);
    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    expect(spinners()).toHaveLength(0);
  });
});

describe("WebPage01, the website's own parts hidden", () => {
  test("the PM's selectors go into the page as a stylesheet, before it draws and again once it has loaded", async () => {
    await renderTile(<WebPage01 {...fixtures.hiddenSelectors} />);
    const script = hidePartsScript(hiddenPartsCss(headerAndFooter));
    expect(webPage()).toHaveProp("injectedJavaScriptBeforeContentLoaded", script);
    expect(webPage()).toHaveProp("injectedJavaScript", script);
    expect(script).toContain(JSON.stringify("header { display: none !important; }\nfooter { display: none !important; }\n.announcement-bar { display: none !important; }"));
  });

  test("the page stays covered, without a spinner, until it says its parts are hidden; the bar shows meanwhile", async () => {
    await renderTile(<WebPage01 {...fixtures.hiddenSelectors} />);
    expect(pageCover()).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(webPage()).toHaveProp("importantForAccessibility", "no-hide-descendants");
    expect(spinners()).toHaveLength(0);
    expect(loadingBar().line).toHaveStyle({ width: "10%" });
    // Messages that aren't the page's "parts hidden" change nothing.
    for (const data of ["not json", "null", JSON.stringify({ kind: "somethingElse" }), JSON.stringify({ kind: 7 })]) await webViewSays("onMessage", { data });
    expect(pageCover()).not.toBeNull();
    await webViewSays("onMessage", { data: JSON.stringify({ kind: "partsHidden" }) });
    expect(pageCover()).toBeNull();
    expect(webPage()).toHaveProp("importantForAccessibility", "auto");
    expect(loadingBar().line).toHaveStyle({ width: "10%" });
  });

  test("without the page's word, the cover lifts once the page has loaded (the second script has run)", async () => {
    await renderTile(<WebPage01 {...fixtures.hiddenSelectors} />);
    await webViewSays("onLoadProgress", { progress: 0.8 });
    expect(webPage()).toHaveProp("importantForAccessibility", "no-hide-descendants");
    await webViewSays("onLoadEnd");
    expect(webPage()).toHaveProp("importantForAccessibility", "auto");
  });

  test("with the cover, it waits for both: the page drawn and its parts hidden", async () => {
    await renderTile(<WebPage01 {...fixtures.coverWithHiddenSelectors} />);
    await webViewSays("onLoadProgress", { progress: 0.75 });
    expect(spinners()).toHaveLength(1);
    await webViewSays("onMessage", { data: JSON.stringify({ kind: "partsHidden" }) });
    expect(spinners()).toHaveLength(0);
  });

  test("the script, run in a page: the stylesheet at once (in <html> before there is a head), the app told, then last in the head; once only", () => {
    const { page, placed, whenHeadIsRead, postMessage, runScript } = fakePage();
    runScript();
    expect(placed).toEqual([{ where: "html", style: { id: HIDDEN_PARTS_STYLE_ID, textContent: "header { display: none !important; }" } }]);
    expect(postMessage).toHaveBeenCalledWith(JSON.stringify({ kind: "partsHidden" }));
    // The page's head is read: the same stylesheet moves to its end, after the theme's.
    page.head = { appendChild: (style) => void placed.push({ where: "head", style }) };
    for (const listener of whenHeadIsRead) listener();
    expect(placed.map((entry) => entry.where)).toEqual(["html", "head"]);
    expect(placed[1].style).toBe(placed[0].style);
    // The script again once the page has loaded: the same stylesheet last again, no second one.
    page.readyState = "complete";
    runScript();
    expect(placed.map((entry) => entry.where)).toEqual(["html", "head", "head"]);
    expect(placed[2].style).toBe(placed[0].style);
    expect(whenHeadIsRead).toHaveLength(1);
    // The script ends in `true`, as react-native-webview asks.
    expect(hidePartsScript("x").trim().endsWith("true;")).toBe(true);
  });

  test("the script, before the page has even an <html>: it waits for one, then puts the stylesheet in and tells the app", () => {
    const { page, placed, postMessage, runScript, watchers } = fakePage({ noDocumentYet: true });
    runScript();
    expect(placed).toHaveLength(0);
    expect(postMessage).not.toHaveBeenCalled();
    expect(watchers).toHaveLength(1);
    page.documentElement = { appendChild: (style) => void placed.push({ where: "html", style }) };
    watchers[0].callback();
    expect(placed).toHaveLength(1);
    expect(postMessage).toHaveBeenCalledTimes(1);
    expect(watchers[0].disconnect).toHaveBeenCalled();
  });

  test("the stylesheet: one rule per selector, split at commas and lines outside brackets and quotes; a selector that could end its rule is left out", () => {
    expect(hiddenPartsCss("header,  footer\n.announcement-bar")).toBe(
      "header { display: none !important; }\nfooter { display: none !important; }\n.announcement-bar { display: none !important; }",
    );
    expect(hiddenPartsCss(':is(header, footer), [aria-label="Close, now"]')).toBe(
      ':is(header, footer) { display: none !important; }\n[aria-label="Close, now"] { display: none !important; }',
    );
    expect(hiddenPartsCss("header } body { color: red, footer, nav /* x")).toBe("footer { display: none !important; }");
    expect(hiddenPartsCss("")).toBe("");
    expect(hiddenPartsCss(" , ,\n")).toBe("");
    expect(hiddenPartsCss(42)).toBe("");
    expect(hiddenPartsCss(undefined)).toBe("");
  });

  test("an emptied field, or one that isn't words, hides nothing and covers nothing", async () => {
    await renderTile(<WebPage01 {...fixtures.wordsCleared} />);
    expect(webPage().props.injectedJavaScriptBeforeContentLoaded).toBeUndefined();
    expect(webPage()).toHaveProp("importantForAccessibility", "auto");
    await renderTile(<WebPage01 {...fixtures.badLiveLayerValues} />);
    expect(webPage().props.injectedJavaScript).toBeUndefined();
    expect(webPage()).toHaveProp("importantForAccessibility", "auto");
  });
});

describe("WebPage01, the page loaded", () => {
  test("tells the screen the page's own title each time a page loads; an address is no title", async () => {
    const onPageTitle = jest.fn();
    await renderTile(<WebPage01 {...fixtures.loaded} onPageTitle={onPageTitle} />);
    expect(webPage()).toHaveProp("source", { uri: orderStatusUrl });
    await webViewSays("onLoad", { url: orderStatusUrl, title: "  Order #1001 – Shop Example  " });
    expect(onPageTitle).toHaveBeenLastCalledWith("Order #1001 – Shop Example");
    await webViewSays("onLoad", { url: returnsUrl, title: "Returns – Shop Example" });
    expect(onPageTitle).toHaveBeenLastCalledWith("Returns – Shop Example");
    // A page without a <title> reports its address, or its host.
    for (const title of [returnsUrl, "shop.example.com", "www.shop.example.com", "", "   "]) await webViewSays("onLoad", { url: returnsUrl, title });
    expect(onPageTitle).toHaveBeenCalledTimes(2);
  });

  test("tells the screen when the page can go back, once per change", async () => {
    const onCanGoBackChange = jest.fn();
    await renderTile(<WebPage01 {...fixtures.loaded} onCanGoBackChange={onCanGoBackChange} />);
    await pageReports({ url: orderStatusUrl, canGoBack: false });
    expect(onCanGoBackChange).not.toHaveBeenCalled();
    await pageReports({ url: returnsUrl, canGoBack: true });
    await pageReports({ url: returnsUrl, canGoBack: true });
    expect(onCanGoBackChange.mock.calls).toEqual([[true]]);
    await pageReports({ url: orderStatusUrl, canGoBack: false });
    expect(onCanGoBackChange.mock.calls).toEqual([[true], [false]]);
  });

  test("the title rule on its own", () => {
    expect(pageTitleOf("FAQ – Shop", faqUrl)).toBe("FAQ – Shop");
    expect(pageTitleOf("about:blank", faqUrl)).toBe("");
    expect(pageTitleOf("SHOP.EXAMPLE.COM", faqUrl)).toBe("");
    expect(pageTitleOf(7, faqUrl)).toBe("");
  });
});

describe("WebPage01, links inside the page", () => {
  test("a link to the same site stays in the page: its own host, with or without www, and the store's other domain", async () => {
    const onOpenOutside = jest.fn();
    await renderTile(<WebPage01 {...fixtures.loadingBar} onOpenOutside={onOpenOutside} />);
    expect(webViewAsks({ url: faqUrl, navigationType: "other", isTopFrame: true })).toBe(true);
    expect(webViewAsks({ url: returnsUrl, navigationType: "click", isTopFrame: true })).toBe(true);
    expect(webViewAsks({ url: "https://www.shop.example.com/pages/about", navigationType: "click", isTopFrame: true })).toBe(true);
    expect(webViewAsks({ url: `https://${storeOtherDomain}/pages/size-guide`, navigationType: "click", isTopFrame: true })).toBe(true);
    expect(onOpenOutside).not.toHaveBeenCalled();
  });

  test("another site, an email, a phone number or another app's link goes to the phone, through the screen", async () => {
    const onOpenOutside = jest.fn();
    await renderTile(<WebPage01 {...fixtures.loadingBar} onOpenOutside={onOpenOutside} />);
    for (const url of [otherSiteUrl, "mailto:help@shop.example.com", "tel:+15551234567", "sms:+15551234567", "whatsapp://send?text=hi", "http://shop.example.com/pages/faq"]) {
      expect(webViewAsks({ url, navigationType: "click", isTopFrame: true })).toBe(false);
    }
    expect(onOpenOutside.mock.calls).toEqual([
      [otherSiteUrl],
      ["mailto:help@shop.example.com"],
      ["tel:+15551234567"],
      ["sms:+15551234567"],
      ["whatsapp://send?text=hi"],
      ["http://shop.example.com/pages/faq"],
    ]);
  });

  test("iOS: a redirect or the page's own script to another site loads here; a frame inside the page loads what it likes", async () => {
    const onOpenOutside = jest.fn();
    await renderTile(<WebPage01 {...fixtures.loadingBar} onOpenOutside={onOpenOutside} />);
    expect(webViewAsks({ url: "https://shopify.com/68843864220/account/orders/1", navigationType: "other", isTopFrame: true })).toBe(true);
    expect(webViewAsks({ url: "https://www.youtube.com/embed/abc", navigationType: "other", isTopFrame: false })).toBe(true);
    expect(webViewAsks({ url: "https://www.youtube.com/watch?v=abc", navigationType: "click", isTopFrame: false })).toBe(true);
    expect(webViewAsks({ url: "about:blank", navigationType: "other", isTopFrame: true })).toBe(true);
    expect(onOpenOutside).not.toHaveBeenCalled();
  });

  test("Android (no word on how it was asked): another site loads here only before the first page arrives (the opening address's redirects)", async () => {
    const onOpenOutside = jest.fn();
    await renderTile(<WebPage01 {...fixtures.loadingBar} onOpenOutside={onOpenOutside} />);
    expect(webViewAsks({ url: "https://www.shop-example.com/pages/faq" })).toBe(true);
    await webViewSays("onLoadStart", { url: "https://www.shop-example.com/pages/faq", loading: true });
    expect(webViewAsks({ url: otherSiteUrl })).toBe(false);
    expect(onOpenOutside).toHaveBeenCalledWith(otherSiteUrl);
    expect(webViewAsks({ url: returnsUrl })).toBe(true);
  });

  test("where the opening address landed after its redirects is the site too: Android's first page, iOS's first load", async () => {
    const onOpenOutside = jest.fn();
    const shopAccount = "https://shopify.com/68843864220/account/orders/5523";
    await renderTile(<WebPage01 {...fixtures.loaded} onOpenOutside={onOpenOutside} />);
    // Android: the order status page redirected to Shopify's account pages, which arrive as the first page.
    expect(webViewAsks({ url: shopAccount })).toBe(true);
    await webViewSays("onLoadStart", { url: shopAccount, loading: true });
    expect(webViewAsks({ url: "https://shopify.com/68843864220/account/orders" })).toBe(true);
    // iOS: the redirect isn't a tap, and the first load says where it landed.
    await renderTile(<WebPage01 {...fixtures.loaded} onOpenOutside={onOpenOutside} />);
    expect(webViewAsks({ url: shopAccount, navigationType: "other", isTopFrame: true })).toBe(true);
    await webViewSays("onLoadStart", { url: orderStatusUrl, loading: true });
    await webViewSays("onLoad", { url: shopAccount, title: "Order #1001" });
    expect(webViewAsks({ url: "https://shopify.com/68843864220/account/orders", navigationType: "click", isTopFrame: true })).toBe(true);
    // Once the first page has loaded, a page opened later doesn't widen the site.
    await webViewSays("onLoad", { url: "https://help.example.org/faq", title: "Help" });
    expect(webViewAsks({ url: "https://help.example.org/contact", navigationType: "click", isTopFrame: true })).toBe(false);
    expect(onOpenOutside).toHaveBeenCalledTimes(1);
  });

  test("an address the screen wants another in place of: that one loads instead, once, so a site that sends it back never loops", async () => {
    const instead = `${returnsUrl}?locale=fr`;
    const onLoaded = jest.fn();
    await renderTile(<WebPage01 {...fixtures.loadingBar} onLoaded={onLoaded} rewriteUrl={(address) => (address === returnsUrl ? instead : null)} />);
    await act(async () => void expect(webViewAsks({ url: returnsUrl })).toBe(false));
    expect(webPage().props.source).toEqual({ uri: instead });
    // The page the redirect was stopped on, and the empty one it leaves, don't count as loaded.
    await webViewSays("onLoad", { url: orderStatusUrl, title: "" });
    await webViewSays("onLoad", { url: "about:blank", title: "" });
    expect(onLoaded).not.toHaveBeenCalled();
    await webViewSays("onLoadStart", { url: instead, loading: true });
    await webViewSays("onLoad", { url: instead, title: "Returns" });
    expect(onLoaded).toHaveBeenCalledTimes(1);
    expect(webViewAsks({ url: instead })).toBe(true);
    expect(webViewAsks({ url: returnsUrl })).toBe(true);
  });

  test("a link that asks for a new window: the same site opens in this one, another site on the phone, a blank window nowhere", async () => {
    const onOpenOutside = jest.fn();
    await renderTile(<WebPage01 {...fixtures.loadingBar} onOpenOutside={onOpenOutside} />);
    await webViewSays("onOpenWindow", { targetUrl: returnsUrl });
    expect(mockRunInPage).toHaveBeenCalledWith(`window.location.assign(${JSON.stringify(returnsUrl)});\ntrue;`);
    await webViewSays("onOpenWindow", { targetUrl: otherSiteUrl });
    expect(onOpenOutside).toHaveBeenCalledWith(otherSiteUrl);
    await webViewSays("onOpenWindow", { targetUrl: "about:blank" });
    await webViewSays("onOpenWindow", { targetUrl: "" });
    expect(mockRunInPage).toHaveBeenCalledTimes(1);
    expect(onOpenOutside).toHaveBeenCalledTimes(1);
  });

  test("the rule on its own: hosts are compared without www and case, and a lookalike host is another site", () => {
    const hosts = ["shop.example.com"];
    expect(whereLinkOpens({ url: "https://SHOP.example.com/x", navigationType: "click" }, hosts, true)).toBe("here");
    expect(whereLinkOpens({ url: "https://shop.example.com.evil.com/x", navigationType: "click" }, hosts, true)).toBe("phone");
    expect(whereLinkOpens({ url: "https://shop.example.com@evil.com/x", navigationType: "click" }, hosts, true)).toBe("phone");
    expect(whereLinkOpens({ url: "javascript:void(0)" }, hosts, true)).toBe("here");
    expect(whereLinkOpens({ url: "https://evil.com/x", navigationType: "formsubmit" }, hosts, true)).toBe("here");
  });
});

describe("WebPage01, going back", () => {
  test("Android's back goes back a page inside the page when it can, while its screen is on show", async () => {
    const back = androidBackButton();
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    expect(await back.press()).toBe(false);
    await pageReports({ url: returnsUrl, canGoBack: true });
    expect(await back.press()).toBe(true);
    expect(mockGoBackInPage).toHaveBeenCalledTimes(1);
    await pageReports({ url: faqUrl, canGoBack: false });
    expect(await back.press()).toBe(false);
    expect(mockGoBackInPage).toHaveBeenCalledTimes(1);
  });

  test("with another screen over it, Android's back is that screen's", async () => {
    const back = androidBackButton();
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    await pageReports({ url: returnsUrl, canGoBack: true });
    await screen.rerender(<WebPage01 {...fixtures.loadingBar} screenOnShow={false} />);
    expect(await back.press()).toBe(false);
    await screen.rerender(<WebPage01 {...fixtures.loadingBar} screenOnShow />);
    expect(await back.press()).toBe(true);
    expect(mockGoBackInPage).toHaveBeenCalledTimes(1);
  });

  test("the screen's back button: each new count goes back a page; the same count again, or one from before, doesn't", async () => {
    await renderTile(<WebPage01 {...fixtures.loadingBar} backPressCount={3} />);
    expect(mockGoBackInPage).not.toHaveBeenCalled();
    await screen.rerender(<WebPage01 {...fixtures.loadingBar} backPressCount={4} />);
    expect(mockGoBackInPage).toHaveBeenCalledTimes(1);
    await screen.rerender(<WebPage01 {...fixtures.loadingBar} backPressCount={4} />);
    await screen.rerender(<WebPage01 {...fixtures.loadingBar} backPressCount={0} />);
    expect(mockGoBackInPage).toHaveBeenCalledTimes(1);
    await screen.rerender(<WebPage01 {...fixtures.loadingBar} backPressCount={1} />);
    expect(mockGoBackInPage).toHaveBeenCalledTimes(2);
  });

  test("draws nothing while hidden, and leaves Android's back button to the screen", async () => {
    const back = androidBackButton();
    await renderTile(<WebPage01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    expect(await back.press()).toBe(false);
  });
});

describe("WebPage01, when the page can't load", () => {
  test("Shopify's 404 says so in place of the page (and tells VoiceOver), and Retry loads the page again in a new web view", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const onCanGoBackChange = jest.fn();
    const onPageTitle = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WebPage01 {...fixtures.error} onCanGoBackChange={onCanGoBackChange} onPageTitle={onPageTitle} />);
    const firstPage = webPage();
    await pageReports({ url: missingPageUrl, canGoBack: true });
    await webViewSays("onHttpError", { url: missingPageUrl, statusCode: 404, description: "Not Found" });
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: "#707070", fontSize: 14, textAlign: "center" });
    expect(announce).toHaveBeenCalledWith(ERROR);
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    // Nothing behind the message to go back to, and no title of its own.
    expect(onCanGoBackChange).toHaveBeenLastCalledWith(false);
    expect(onPageTitle).toHaveBeenLastCalledWith("");
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 8 });

    await user.press(retry);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(webPage()).toHaveProp("source", { uri: missingPageUrl });
    expect(webPage()).not.toBe(firstPage);
    // A new load: the bar at its start again.
    expect(loadingBar().line).toHaveStyle({ width: "10%" });
  });

  test("no connection says so, on iOS and Android, with Retry", async () => {
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    await webViewSays("onError", { domain: "NSURLErrorDomain", code: -1009, description: "The Internet connection appears to be offline." });
    expect(screen.getByRole("alert", { name: OFFLINE })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    await webViewSays("onError", { code: -2, description: "net::ERR_INTERNET_DISCONNECTED" });
    expect(screen.getByRole("alert", { name: OFFLINE })).toBeOnTheScreen();
  });

  test("any other failure, or the web view's page process stopping, is the error message", async () => {
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    await webViewSays("onError", { domain: "NSURLErrorDomain", code: -1202, description: "The certificate for this server is invalid." });
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    await webViewSays("onContentProcessDidTerminate");
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    await webViewSays("onRenderProcessGone", { didCrash: true });
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
  });

  test("which errors mean no connection", () => {
    expect(isOfflineError({ domain: "NSURLErrorDomain", code: -1009 })).toBe(true);
    expect(isOfflineError({ domain: "NSURLErrorDomain", code: -1005 })).toBe(true);
    expect(isOfflineError({ domain: "NSURLErrorDomain", code: -1001 })).toBe(false);
    expect(isOfflineError({ domain: "WebKitErrorDomain", code: -1009 })).toBe(false);
    expect(isOfflineError({ code: -2, description: "net::ERR_NETWORK_CHANGED" })).toBe(true);
    expect(isOfflineError({ code: -2, description: "net::ERR_NAME_NOT_RESOLVED" })).toBe(false);
    expect(isOfflineError({})).toBe(false);
  });

  test("a new page clears the message and shows that page", async () => {
    await renderTile(<WebPage01 {...fixtures.loadingBar} />);
    await webViewSays("onError", { domain: "NSURLErrorDomain", code: -1009, description: "offline" });
    await screen.rerender(<WebPage01 {...fixtures.loadingBar} url={returnsUrl} />);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(webPage()).toHaveProp("source", { uri: returnsUrl });
  });

  test("a page that isn't https never loads: the error message, without Retry", async () => {
    await renderTile(<WebPage01 {...fixtures.notHttps} />);
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    for (const url of [null, "", "   ", "faq", "https://", "javascript:alert(1)", "https://shop.example.com/a page"]) {
      await renderTile(<WebPage01 {...fixtures.noAddress} url={url} />);
      expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
      expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    }
  });
});

describe("WebPage01, the PM's look and a bad publish", () => {
  test("the PM can colour the background, bar, spinner, messages and button, thicken the bar, and space the tile", async () => {
    await renderTile(<WebPage01 {...fixtures.pmLook} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: "#101010", marginTop: 8, paddingLeft: 12 });
    expect(loadingBar().track).toHaveStyle({ height: 5 });
    expect(loadingBar().line).toHaveStyle({ height: 5, backgroundColor: "#202020" });
    await renderTile(<WebPage01 {...fixtures.pmLook} loadingStyle="cover" />);
    expect(screen.getByRole("progressbar", { name: LOADING })).toHaveProp("color", "#303030");
    expect(screen.getByRole("progressbar", { name: LOADING }).parent).toHaveStyle({ backgroundColor: "#101010" });
    await webViewSays("onHttpError", { statusCode: 500 });
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: "#404040" });
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: "#505050" });
    expect(screen.getByText("Retry")).toHaveStyle({ color: "#606060" });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<WebPage01 {...fixtures.themeColours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(loadingBar().line).toHaveStyle({ backgroundColor: THEME.colors.onPrimary.light });
    await renderTile(<WebPage01 {...fixtures.themeColours} loadingStyle="cover" />);
    expect(screen.getByRole("progressbar", { name: LOADING })).toHaveProp("color", THEME.colors.accent.light);
    await webViewSays("onHttpError", { statusCode: 500 });
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(screen.getByText("Retry")).toHaveStyle({ color: THEME.colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<WebPage01 {...fixtures.badColours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(webPage()).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(loadingBar().line).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    await renderTile(<WebPage01 {...fixtures.badColours} loadingStyle="cover" />);
    expect(screen.getByRole("progressbar", { name: LOADING })).toHaveProp("color", THEME.colors.primary.light);
    await webViewSays("onHttpError", { statusCode: 500 });
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("the bar's thickness stays within 1–6", async () => {
    await renderTile(<WebPage01 {...fixtures.loadingBar} barHeight={20} />);
    expect(loadingBar().track).toHaveStyle({ height: 6 });
    await renderTile(<WebPage01 {...fixtures.loadingBar} barHeight={0} />);
    expect(loadingBar().track).toHaveStyle({ height: 1 });
  });

  test("the PM's words replace the defaults, and emptied ones fall back", async () => {
    await renderTile(<WebPage01 {...fixtures.relabelled} />);
    expect(screen.getByRole("progressbar", { name: "Opening the page" })).toBeOnTheScreen();
    await webViewSays("onError", { domain: "NSURLErrorDomain", code: -1009, description: "offline" });
    expect(screen.getByRole("alert", { name: "No internet right now." })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try Again" })).toHaveTextContent("Try Again");
    await renderTile(<WebPage01 {...fixtures.relabelled} />);
    await webViewSays("onHttpError", { statusCode: 404 });
    expect(screen.getByRole("alert", { name: "This page didn't open." })).toBeOnTheScreen();

    await renderTile(<WebPage01 {...fixtures.wordsCleared} />);
    expect(screen.getByRole("progressbar", { name: LOADING })).toBeOnTheScreen();
    await webViewSays("onError", { domain: "NSURLErrorDomain", code: -1009, description: "offline" });
    expect(screen.getByRole("alert", { name: OFFLINE })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toHaveTextContent("Retry");
  });

  test("a bad publish still draws the page: the bar for a style that isn't one, its default thickness and words, and the spacing it can use", async () => {
    await renderTile(<WebPage01 {...fixtures.badLiveLayerValues} />);
    expect(drawnByTile()[0]).toHaveStyle({ marginBottom: 6 });
    expect(drawnByTile()[0]).not.toHaveStyle({ paddingLeft: -4 });
    expect(spinners()).toHaveLength(0);
    expect(loadingBar().track).toHaveStyle({ height: 3 });
    await webViewSays("onError", { domain: "NSURLErrorDomain", code: -1009, description: "offline" });
    expect(screen.getByRole("alert", { name: OFFLINE })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toHaveTextContent("Retry");
    await renderTile(<WebPage01 {...fixtures.badLiveLayerValues} url={null} />);
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
  });
});

describe("WebPage01, on web (the Tile preview)", () => {
  test("shows no web view: a short note and a button that opens the page in a new tab, as CheckoutWebView01", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const user = userEvent.setup();
    await renderTile(<WebPage01 {...fixtures.hiddenSelectors} />);
    expect(screen.queryByTestId("webview")).not.toBeOnTheScreen();
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
    expect(screen.getByText(PREVIEW)).toHaveStyle({ color: "#707070", textAlign: "center" });
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    const open = screen.getByRole("button", { name: "Open Page" });
    expect(open).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 8 });
    await user.press(open);
    expect(openURL).toHaveBeenCalledWith(faqUrl);
  });

  test("a page that isn't https says so, as on a phone, with no button", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    await renderTile(<WebPage01 {...fixtures.notHttps} />);
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("the PM's preview words, and emptied or bad ones fall back", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    await renderTile(<WebPage01 {...fixtures.relabelled} />);
    expect(screen.getByText("Pages open inside the app on a phone.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Open in a New Tab" })).toBeOnTheScreen();
    await renderTile(<WebPage01 {...fixtures.wordsCleared} />);
    expect(screen.getByText(PREVIEW)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Open Page" })).toHaveTextContent("Open Page");
    await renderTile(<WebPage01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByText(PREVIEW)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Open Page" })).toBeOnTheScreen();
  });
});

test("hides the website's header, footer and banners by default", async () => {
  await renderTile(<WebPage01 {...fixtures.loadingBar} hiddenSelectors={undefined} />);
  const script = String(webPage().props.injectedJavaScriptBeforeContentLoaded);
  for (const part of [".shopify-section-group-header-group", "body > footer", ".section-breadcrumbs-wrapper", "#wfb-widget-container"]) {
    expect(script).toContain(`${part} { display: none !important; }`);
  }
});
