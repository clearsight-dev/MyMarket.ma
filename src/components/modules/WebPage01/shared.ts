
/** The tile's words: what a shopper sees or hears when the PM has set none. */
export const DEFAULTS = {
  loadingLabel: "Loading page",
  errorText: "Couldn't load this page.",
  offlineText: "You're offline. Check your connection and try again.",
  retryLabel: "Retry",
  previewMessage: "This page shows inside the app on a phone. Here it opens in a new tab.",
  openLabel: "Open Page",
};

/**
 * What the store's website draws around a page, hidden until the PM lists other parts: its header and footer
 * (the theme's section groups), its mobile dock, the breadcrumbs, the app-download banners and the WhatsApp
 * button. Shopify's order pages, outside the website's theme, have only the last two.
 */
export const HIDDEN_PARTS = [
  ".shopify-section-group-header-group",
  ".shopify-section-group-footer-group",
  ".shopify-section-group-overlays-group",
  "body > footer",
  "body > .shopify-app-block",
  ".section-breadcrumbs-wrapper",
  ".apptile-smart-app-banner",
  ".desktop-app-banner",
  "#wfb-widget-container",
  // Shopify's order page: its own way back to the list of orders, as the app's header has one.
  'a[href$="/orders"]',
  'a[href*="/orders?"]',
].join(", ");

/**
 * The load progress (0–1) at which a page counts as drawn and the cover lifts. A store page's text is up
 * well before its last third-party scripts load, and the web view's "loaded" waits for every one of them
 * (on one store page, about a minute).
 */
export const DRAWN_ENOUGH = 0.7;

/** The longest the page stays covered: one that never reports enough progress still shows. */
export const LONGEST_COVER_MS = 8000;

/** The bar's least width while a page loads, so it shows at once. */
export const LEAST_BAR_PROGRESS = 0.1;

/** The id of the stylesheet the tile puts into the page, so it is put in once. */
export const HIDDEN_PARTS_STYLE_ID = "app-hidden-parts";

/**
 * An https address with a host, trimmed: the only kind of page the tile loads. Anything else (plain
 * `http:`, an email, words, nothing) is null.
 */
export function httpsAddress(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const address = url.trim();
  return /^https:\/\/\S+$/i.test(address) && siteHostOf(address) ? address : null;
}

/**
 * The host of a web address in lower case, without a leading `www.` (`https://WWW.Shop.com:443/faq` →
 * `shop.com`), so a site's two spellings are one site. Null for anything that isn't http or https.
 */
export function siteHostOf(url: string): string | null {
  const match = /^https?:\/\/(?:[^@/?#]*@)?([^/?#:]+)/i.exec(url.trim());
  return match ? match[1].toLowerCase().replace(/^www\./, "") : null;
}

/**
 * A loaded page's own title (`document.title`, as the web view reports it), trimmed; empty when there is
 * none, or it is only an address: a page without a `<title>` reports its address, or its host, instead.
 */
export function pageTitleOf(title: unknown, url: string): string {
  const words = typeof title === "string" ? title.trim() : "";
  if (!words || /^[a-z][a-z0-9+.-]*:/i.test(words)) return "";
  return words.toLowerCase().replace(/^www\./, "") === siteHostOf(url) ? "" : words;
}

/** The page's own insides, which never leave it: a blank frame, inline data, a script link. */
export function isPageInternal(url: string): boolean {
  return /^(about|data|blob|javascript):/i.test(url.trim());
}

/** What the web view asks before it opens an address. iOS also says which frame asks and how. */
export interface PageRequest {
  url: string;
  /** iOS: false for a frame inside the page (an embedded video or map). Android doesn't say. */
  isTopFrame?: boolean;
  /** iOS: "click" when the shopper tapped a link; "other" for a redirect or the page's own script. Android doesn't say. */
  navigationType?: string;
}

/**
 * Where an address the page asks for opens: `"here"`, in the web view, or `"phone"`, handed to the
 * phone (the screen's `onOpenOutside`).
 *
 * - The page's own insides (`about:`, `data:`, `blob:`, `javascript:`), and anything a frame inside the
 *   page loads (iOS says which), open here.
 * - An address that isn't https (`mailto:`, `tel:`, `sms:`, another app's link, plain `http:`) goes to
 *   the phone: the web view can't open it, or shouldn't.
 * - The same site (the page's own host, or one of `siteHosts`) opens here.
 * - Another site: a tap goes to the phone. iOS says when the shopper tapped (`navigationType` "click"),
 *   so there a redirect or the page's own script still opens here. Android doesn't say, so there every
 *   request for another site goes to the phone once the first page has arrived; before that, the opening
 *   address's redirects (a store's other domain) are followed.
 */
export function whereLinkOpens(request: PageRequest, siteHosts: readonly string[], firstPageArrived: boolean): "here" | "phone" {
  const url = request.url.trim();
  if (isPageInternal(url)) return "here";
  if (request.isTopFrame === false) return "here";
  if (!/^https:\/\//i.test(url)) return "phone";
  const host = siteHostOf(url);
  if (host && siteHosts.includes(host)) return "here";
  if (request.navigationType !== undefined) return request.navigationType === "click" ? "phone" : "here";
  return firstPageArrived ? "phone" : "here";
}

/**
 * The PM's selectors one by one: split at commas and line breaks outside brackets and quotes, so
 * `:is(header, footer)` and `[title="a, b"]` stay whole. One holding `{`, `}` or a comment mark is left
 * out, as it would end the rule it sits in.
 */
function selectorsIn(words: string): string[] {
  const selectors: string[] = [];
  let current = "";
  let depth = 0;
  let quote: string | null = null;
  for (const character of words) {
    if (quote) {
      if (character === quote) quote = null;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === "(" || character === "[") {
      depth += 1;
    } else if ((character === ")" || character === "]") && depth > 0) {
      depth -= 1;
    } else if ((character === "," || character === "\n") && depth === 0) {
      selectors.push(current);
      current = "";
      continue;
    }
    current += character;
  }
  selectors.push(current);
  return selectors.map((selector) => selector.trim()).filter((selector) => selector && !/[{}]|\/\*|\*\//.test(selector));
}

/**
 * The stylesheet that hides the PM's parts of the page (`header, footer, .announcement-bar`): one rule
 * per selector, so a selector the browser doesn't understand drops only itself. Empty when there is
 * nothing to hide, or the field isn't words.
 */
export function hiddenPartsCss(selectors: unknown): string {
  if (typeof selectors !== "string") return "";
  return selectorsIn(selectors)
    .map((selector) => `${selector} { display: none !important; }`)
    .join("\n");
}

/**
 * The script that puts the stylesheet into the page and tells the tile it's in (`{ kind: "partsHidden" }`).
 * It runs before the page draws (react-native-webview's `injectedJavaScriptBeforeContentLoaded`: on iOS
 * when the page's document is made, before any of its own HTML; on Android as the page starts), and
 * again once it has loaded, in case it was too early.
 *
 * The stylesheet goes into `<head>`, or into `<html>` while there is no head yet (a style there counts
 * too); while there is not even that, it waits for it. Once the page's head is read it moves to its
 * end, after the theme's own stylesheets, so the PM's hiding wins over a theme rule of the same weight.
 * Put in once, by its id.
 */
export function hidePartsScript(css: string): string {
  return `(function () {
  var styleId = ${JSON.stringify(HIDDEN_PARTS_STYLE_ID)};
  var css = ${JSON.stringify(css)};
  function putStyleLast() {
    var parent = document.head || document.documentElement;
    if (!parent) return false;
    var style = document.getElementById(styleId);
    if (!style) {
      style = document.createElement("style");
      style.id = styleId;
      style.textContent = css;
    }
    parent.appendChild(style);
    return true;
  }
  function tellTheApp() {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ kind: "partsHidden" }));
  }
  if (putStyleLast()) {
    tellTheApp();
  } else {
    var watcher = new MutationObserver(function () {
      if (!putStyleLast()) return;
      watcher.disconnect();
      tellTheApp();
    });
    watcher.observe(document, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", putStyleLast);
})();
true;`;
}

/**
 * A message the page posted (`window.ReactNativeWebView.postMessage`): `{ kind, … }`, else null. Any
 * page the web view shows can post one, so the tile acts only on kinds that can do no harm (today the
 * one above); a later bridge between the website and the app (its cart, sign-in) adds its kinds here,
 * and must check which site sent them.
 */
export function messageFromPage(data: unknown): { kind: string } | null {
  if (typeof data !== "string") return null;
  let message: unknown;
  try {
    message = JSON.parse(data);
  } catch {
    return null;
  }
  if (typeof message !== "object" || message === null || !("kind" in message) || typeof message.kind !== "string") return null;
  return { kind: message.kind };
}

/** iOS's error codes for no connection: not connected, connection lost, mobile data off, roaming off. */
const IOS_OFFLINE_CODES = new Set([-1009, -1005, -1020, -1018]);
/** Android's (Chromium's) words for no connection. */
const ANDROID_OFFLINE_WORDS = /ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED/i;

/** Whether the web view's error means the phone has no connection (the offline message), not a page that failed. */
export function isOfflineError(error: { domain?: unknown; code?: unknown; description?: unknown }): boolean {
  if (typeof error.description === "string" && ANDROID_OFFLINE_WORDS.test(error.description)) return true;
  return error.domain === "NSURLErrorDomain" && typeof error.code === "number" && IOS_OFFLINE_CODES.has(error.code);
}

/**
 * What the tile hands its web view (WebPageView.native.tsx): the words already checked, so none is empty,
 * and the colours already worked out from the PM's (`getThemeValue`), so they are drawn as they are.
 */
export interface WebPageViewProps {
  /** The page, https. */
  url: string;
  /** The site's hosts as `siteHostOf` writes them: the page's own and the screen's `sameSiteHosts`. */
  siteHosts: string[];
  loadingStyle: "bar" | "cover";
  /** The stylesheet hiding the PM's parts of the page; empty hides nothing. */
  hiddenPartsCss: string;
  screenOnShow: boolean;
  backPressCount: number;
  onOpenOutside: (url: string) => void;
  onPageTitle?: (title: string) => void;
  onLoaded?: () => void;
  /** Another address to load in place of this one; null keeps it. */
  rewriteUrl?: (url: string) => string | null;
  onCanGoBackChange?: (canGoBack: boolean) => void;
  loadingLabel: string;
  errorText: string;
  offlineText: string;
  retryLabel: string;
  backgroundColor: string;
  barColor: string;
  barHeight: number;
  spinnerColor: string;
  messageColor: string;
  buttonColor: string;
  buttonTextColor: string;
}
