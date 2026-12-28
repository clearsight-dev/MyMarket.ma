import type { LinkTagOptions } from "@tiledev/sdk-shopify";
import { pushLinkTarget } from "@tiledev/sdk-tile-notification";
import * as WebBrowser from "expo-web-browser";
import { useMemo } from "react";
import { Linking, Platform } from "react-native";
import { APP_SCHEME, STORE_WEB_HOSTS } from "@/config";
import { currentLanguage } from "@/core/language/languages";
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
 *   set up per app), Android hands a store link opened with `Linking.openURL` straight
 *   back to the app, so Account's App Policy, Contact Us, Shipping and Returns open in the in-app browser.
 * - **Or in the app's own frame** (2026-10-19): an app may open a page, link by link, in the `WebPage`
 *   route instead (`openWebPageInApp`, src/navigation/webPage.ts; the `WebPage01` tile). The base itself
 *   opens none there. Its link (`page?url=`) opens only the store's own pages (`storePageOnly`).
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

/** The languages the store's website has, as its addresses start: `/en/pages/…`. French, its main one, has none. */
const WEBSITE_LANGUAGE = /^\/?(ar|de|en|es|fr|hi|ru|zh(-cn)?)(?=[/?#]|$)/i;
/** Shopify's own pages about a shopper's account and orders. */
const SHOPIFY_PAGE_HOSTS = /^(shopify\.com|checkout\.shopify\.com)$/;

/** A page of Shopify's or the store's own (an order's, an account's): not one another app's link brought in. */
export function isOrderPageLink(url: string): boolean {
  const host = httpsHost(url);
  return host !== null && (SHOPIFY_PAGE_HOSTS.test(host) || host.endsWith(".myshopify.com") || STORE_WEB_HOSTS.some((store) => host === `account.${store}`) || isStoreWebLink(url));
}

/**
 * A web page's address in the app's language, whatever language it was written in: the store's website by the start of
 * its path (`/ar/pages/…`), Shopify's order and account pages by `locale`. Any other site as it was: its language is
 * its own. Every page the app opens goes through this.
 */
export function inAppLanguage(url: string): string {
  const address = url.trim();
  const host = httpsHost(address);
  if (!host) return url;
  const language = currentLanguage().code.toLowerCase();
  const [, origin, rest] = /^(https:\/\/[^/?#]+)(.*)$/i.exec(address) ?? [];
  if (!origin) return url;
  // An order's page is the store's number, then the order: it takes no language in its path.
  if (SHOPIFY_PAGE_HOSTS.test(host) || STORE_WEB_HOSTS.some((store) => host === `account.${store}`) || (isStoreWebLink(address) && /^\/\d+\//.test(rest))) {
    const [, page, query = "", hash = ""] = /^([^?#]*)(?:\?([^#]*))?(#.*)?$/.exec(rest) ?? [];
    const kept = query.split("&").filter((part) => part && !/^locale=/i.test(part));
    return `${origin}${page}?${[...kept, `locale=${language}`].join("&")}${hash}`;
  }
  if (!isStoreWebLink(address)) return url;
  const path = rest.replace(WEBSITE_LANGUAGE, "");
  return `${origin}${language === "fr" ? "" : `/${language}`}${path}`;
}

/**
 * A link to the store's website as the app's own link (`https://store/products/x?ref=a` →
 * `mymarket://products/x?ref=a`), which reaches the app's screens on both platforms; any other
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
 * `query`. And the store's pushes, written for its earlier app, say `product/…` and `collection/…`, without
 * the s. The path as React Navigation hands it over, with or without its leading slash.
 */
export function shopifyPathForApp(address: string): string {
  // A link copied from the website in another language (`/en/products/…`) is the same page.
  const path = address.replace(WEBSITE_LANGUAGE, "");
  if (/^\/?search(\?|$)/.test(path)) return path.replace(/([?&])q=/, "$1query=");
  return path.replace(/^(\/?)(product|collection)\/(?=[^/?#])/, "$1$2s/");
}

/** Where a sent notification's link leads: a product or a collection by its handle, a website's page, or another of the app's own links. */
export type NotificationTarget = { kind: "product" | "collection"; handle: string } | { kind: "page" | "appLink"; url: string };

/**
 * Reads a notification's link; null when it leads nowhere: none, the app's bare address (`shop.<id>.app://`),
 * or a live show, which this app doesn't have.
 */
export function notificationTarget(link: string | null | undefined): NotificationTarget | null {
  if (typeof link !== "string") return null;
  const address = asAppLink(link.trim());
  if (/^https:\/\//i.test(address)) return { kind: "page", url: address };
  const [, path] = /^(?!https?:)[a-z][\w.+-]*:\/\/\/?(.+)$/i.exec(address) ?? [];
  if (!path || /^[?#]/.test(path)) return null;
  const url = `${APP_SCHEME}://${shopifyPathForApp(path)}`;
  const target = pushLinkTarget(url);
  if (target?.kind === "product") return { kind: "product", handle: target.id };
  if (target?.kind === "collection") return { kind: "collection", handle: target.id };
  // A product or collection without a handle, or a live show: no page.
  if (/^(products?|collections?|live-selling|live)(\/|[?#]|$)/i.test(path)) return null;
  return { kind: "appLink", url };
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
 * The same page of the shopper's account in the app's language, or null when it is in it already. An order's address
 * goes through Shopify's sign-in, which drops the language asked for and lands on `account.…/orders/…?locale=en-MA`,
 * so the page it lands on is asked for again. The sign-in's own steps are left alone.
 */
export function accountPageInLanguage(url: string): string | null {
  const host = httpsHost(url);
  if (!host || !STORE_WEB_HOSTS.some((store) => host === `account.${store}`)) return null;
  if (!/^https:\/\/[^/?#]+\/(orders|profile)\b/i.test(url) || /\/authenticate\b/i.test(url)) return null;
  const language = currentLanguage().code.toLowerCase();
  const [, asked = "", region = ""] = /[?&]locale=([a-z]+)(-[a-z]+)?/i.exec(url) ?? [];
  if (asked.toLowerCase() === language) return null;
  return inAppLanguage(url).replace(/([?&]locale=)[^&#]*/i, `$1${language}${region}`);
}

/**
 * A page on the store's site, shown in the app: the in-app browser. Any other site opens in the phone's
 * browser. An app that wants a page in its own frame instead calls `openWebPageInApp`
 * (src/navigation/webPage.ts), link by link; the base's links all come here.
 */
export function openWebPage(address: string): void {
  const url = inAppLanguage(address);
  // The web preview has no in-app browser: a new tab.
  if (isStoreWebLink(url) && Platform.OS !== "web") {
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
  const url = inAppLanguage(`https://${host}/${path.replace(/^\/+/, "")}`);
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
