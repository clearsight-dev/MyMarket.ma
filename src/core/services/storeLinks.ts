import type { LinkTagOptions } from "@tiledev/sdk-shopify";
import * as WebBrowser from "expo-web-browser";
import { useMemo } from "react";
import { Linking } from "react-native";
import { APP_SCHEME, STORE_WEB_HOSTS } from "@/config";
import { useLL } from "@/core/providers";

/**
 * Links to the store's own website, which open the app (decided 2026-10-08, Head of Engineering), and
 * the link tags they carry.
 *
 * - **A store link opens its screen** (src/navigation's paths: `/`, `/products/…`,
 *   `/collections/…/products/…`, `/collections/…`, `/search?q=`, `/cart`, `/account`, a blog article,
 *   `/blogs/…/…`, since 2026-10-18, and a blog, `/blogs/…`, and every blog, `/blogs`, since 2026-10-19: a
 *   page the app has a screen for opens in the app). **A page the app has no screen for** (`/pages/about`,
 *   a blog's tag page `/blogs/…/tagged/…`, `/policies/…`) opens in the in-app browser (decided the same
 *   day: "That page in the in-app browser"); `openStorePage`.
 * - **The app's own store pages stay pages** (`openWebPage`): once the app owns the domain (app links,
 *   set up per app; none for Amore), Android hands a store link opened with `Linking.openURL` straight
 *   back to the app, so Account's App Policy, Contact Us, Shipping and Returns open in the in-app browser.
 * - **Or in the app's own frame** (2026-10-19): an app may open a page, link by link, in the `WebPage`
 *   route instead (`openWebPageInApp`, src/navigation/webPage.ts; the `WebPage01` tile). In the base only
 *   a link on the Live and Replay screens does (2026-10-19, `screenForLink`,
 *   src/navigation/screenForLink.ts: the store's product or collection on its screen, any other site's page
 *   there). Its link (`page?url=`) opens only the store's own pages (`storePageOnly`).
 * - **The store's website** is app.json's `extra.shopify.webDomains` (`STORE_WEB_HOSTS`), separate from
 *   the app-link domains (`APP_LINK_HOSTS`): everything here works without app links.
 * - **A push's store link** is turned into the app's own link (`asAppLink`), so it reaches the same
 *   screens without the phone's browser in between.
 * - **Link tags:** every link's `ref` and `utm…` tags are saved and put on the cart by sdk-shopify's
 *   `linkTags` (`useLinkTagOptions`), for `settings.cart.linkTrackingDays` days.
 */

/** The host of an https link, in lower case; null for anything else. */
function httpsHost(url: string): string | null {
  const match = /^https:\/\/([^/?#:]+)/i.exec(url.trim());
  return match ? match[1].toLowerCase() : null;
}

/** A link to the store's own website (`STORE_WEB_HOSTS`). */
export function isStoreWebLink(url: string): boolean {
  const host = httpsHost(url);
  // `www.` before the store's domain is the same site, as the live-selling SDK reads a store link.
  return host !== null && (STORE_WEB_HOSTS.includes(host) || STORE_WEB_HOSTS.includes(host.replace(/^www\./, "")));
}

/**
 * A link to the store's website as the app's own link (`https://store/products/x?ref=a` →
 * `amorefashion://products/x?ref=a`), which reaches the app's screens on both platforms; any other
 * link as it was. For a push: iOS doesn't promise to hand an app its own universal link opened from
 * inside it.
 */
export function asAppLink(url: string): string {
  if (!isStoreWebLink(url)) return url;
  const rest = url.trim().replace(/^https:\/\/[^/?#]+/i, "").replace(/^\/+/, "");
  return `${APP_SCHEME}://${rest}`;
}

/**
 * Shopify's link shapes the route table can't say itself: its search's `q` is the Search screen's
 * `query`. The path as React Navigation hands it over, with or without its leading slash.
 */
export function shopifyPathForApp(path: string): string {
  return /^\/?search(\?|$)/.test(path) ? path.replace(/([?&])q=/, "$1query=") : path;
}

/**
 * A link's page for the app's own frame (the `WebPage` route's `url` when it opens from a link): kept only
 * when it is on the store's website, so a link from outside the app can't show another site under the
 * app's own header. Code that opens the route (`openWebPageInApp`) isn't limited by this.
 */
export function storePageOnly(url: string): string {
  return isStoreWebLink(url) ? url.trim() : "";
}

/**
 * A page on the store's site, shown in the app: the in-app browser. Any other site opens in the phone's
 * browser. An app that wants a page in its own frame instead calls `openWebPageInApp`
 * (src/navigation/webPage.ts), link by link; the base's links all come here.
 */
export function openWebPage(url: string): void {
  if (isStoreWebLink(url)) {
    WebBrowser.openBrowserAsync(url).catch(() => undefined);
    return;
  }
  Linking.openURL(url).catch(() => undefined);
}

/**
 * The same page asked for again this soon is ignored: should Android hand a page the in-app browser
 * opens back to the app, the app would open it again, and again.
 */
const SAME_PAGE_AGAIN_MS = 10_000;
let lastPageOpened: { url: string; at: number } | null = null;

/**
 * A store link the app has no screen for: its page on the store's site, in the in-app browser. True
 * when it opened; false with no store domain, or for the same page within `SAME_PAGE_AGAIN_MS`.
 */
export function openStorePage(path: string, now = Date.now()): boolean {
  const host = STORE_WEB_HOSTS[0];
  if (!host) return false;
  const url = `https://${host}/${path.replace(/^\/+/, "")}`;
  if (lastPageOpened && lastPageOpened.url === url && now - lastPageOpened.at < SAME_PAGE_AGAIN_MS) return false;
  lastPageOpened = { url, at: now };
  WebBrowser.openBrowserAsync(url).catch(() => undefined);
  return true;
}

/** For tests: forget the last page opened. */
export function forgetLastStorePage(): void {
  lastPageOpened = null;
}

/** The Live Layer field: days a link's tags are kept and put on new carts. */
export const LINK_TRACKING_DAYS_PATH = ["settings", "cart", "linkTrackingDays"] as const;
/** Days when the field is empty or not a number (decided 2026-10-08: "7, 10 days or anything"). */
export const DEFAULT_LINK_TRACKING_DAYS = 7;
export const MAX_LINK_TRACKING_DAYS = 90;

/** The field's value as days: 0 (off) to 90, `DEFAULT_LINK_TRACKING_DAYS` when empty or not a number. */
export function linkTrackingDays(value: unknown): number {
  if (value === null || value === undefined || value === "") return DEFAULT_LINK_TRACKING_DAYS;
  const days = Number(value);
  if (!Number.isFinite(days)) return DEFAULT_LINK_TRACKING_DAYS;
  return Math.min(MAX_LINK_TRACKING_DAYS, Math.max(0, days));
}

// React Native 0.88 may resolve to undefined where it meant no link; the SDKs take null.
const getInitialUrl = async () => (await Linking.getInitialURL()) ?? null;
/** One function for the app's life: sdk-shopify subscribes again when it changes. */
const subscribeToLinks = (onLink: (url: string) => void) => {
  const subscription = Linking.addEventListener("url", ({ url }) => onLink(url));
  return () => subscription.remove();
};

/** sdk-shopify's `linkTags`: the phone's links, and the Live Layer's days. */
export function useLinkTagOptions(): LinkTagOptions {
  const days = linkTrackingDays(useLL<unknown>(LINK_TRACKING_DAYS_PATH));
  return useMemo(() => ({ keepDays: days, getInitialUrl, subscribe: subscribeToLinks }), [days]);
}
