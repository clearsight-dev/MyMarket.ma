import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { Linking } from "react-native";

// Jest lets a mock factory read only names that start with "mock".
const mockOpenBrowser = jest.fn(async (_url: string) => ({ type: "opened" }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: (url: string) => mockOpenBrowser(url) }));

import app from "../../../app.json";
import { APP_SCHEME, STORE_WEB_HOSTS } from "@/config";
import { currentLanguage, LANGUAGES, setCurrentLanguage } from "@/core/language/languages";
import {
  asAppLink,
  forgetLastStorePage,
  accountPageInLanguage,
  inAppLanguage,
  isStoreWebLink,
  linkTrackingDays,
  openStorePage,
  openWebPage,
  shopifyPathForApp,
} from "./storeLinks";

// Read from config, so every app made from this one passes these with its own domain and scheme.
const STORE = STORE_WEB_HOSTS[0];
const SCHEME = APP_SCHEME;

beforeEach(() => {
  mockOpenBrowser.mockClear();
  forgetLastStorePage();
});

// Decided 2026-10-08 by the Head of Engineering: the store's web links open the app, a page it has no screen
// for opens in the in-app browser, and a link's ref and utm_ tags go on the cart for the Live Layer's days.
describe("the store's web links", () => {
  test("the store's domain is app.json's web domain, and only an https link on it is the store's", () => {
    expect(STORE).toBe(app.expo.extra.shopify.webDomains[0].toLowerCase());
    expect(isStoreWebLink(`https://${STORE}/collections/tops?ref=a`)).toBe(true);
    expect(isStoreWebLink(`HTTPS://${STORE.toUpperCase()}/`)).toBe(true);
    expect(isStoreWebLink("https://instagram.com/p/x")).toBe(false);
    expect(isStoreWebLink(`http://${STORE}/`)).toBe(false);
    expect(isStoreWebLink(`${SCHEME}://collections/tops`)).toBe(false);
  });

  test("the store's own Shopify domain is the store's too, and so is `www.` before either (2026-10-27, Sahil)", () => {
    const shopifyDomain = app.expo.extra.shopify.storeDomain;
    expect(STORE_WEB_HOSTS).toContain(shopifyDomain.toLowerCase());
    expect(isStoreWebLink(`https://${shopifyDomain}/products/navy-dress`)).toBe(true);
    expect(isStoreWebLink(`https://www.${STORE}/products/navy-dress`)).toBe(true);
    expect(asAppLink(`https://${shopifyDomain}/products/navy-dress`)).toBe(`${SCHEME}://products/navy-dress`);
    expect(isStoreWebLink(`https://www.example.com/products/navy-dress`)).toBe(false);
  });

  test("a push's store link becomes the app's own link, tags and all; any other link is left as it was", () => {
    expect(asAppLink(`https://${STORE}/products/navy-dress?ref=brandi10&utm_source=push`)).toBe(`${SCHEME}://products/navy-dress?ref=brandi10&utm_source=push`);
    expect(asAppLink(`https://${STORE}`)).toBe(`${SCHEME}://`);
    expect(asAppLink(`${SCHEME}://live`)).toBe(`${SCHEME}://live`);
    expect(asAppLink("https://example.com/x")).toBe("https://example.com/x");
  });

  test("Shopify's search query is the Search screen's `query`; other paths are left alone", () => {
    expect(shopifyPathForApp("search?q=linen+dress&type=product")).toBe("search?query=linen+dress&type=product");
    expect(shopifyPathForApp("/search?type=product&q=top")).toBe("/search?type=product&query=top");
    expect(shopifyPathForApp("searchlight?q=1")).toBe("searchlight?q=1");
    expect(shopifyPathForApp("products/x?q=1")).toBe("products/x?q=1");
  });

  test("the app's own store pages open in the in-app browser; other sites in the phone's browser", () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    openWebPage(`https://${STORE}/policies/privacy-policy`);
    expect(mockOpenBrowser).toHaveBeenCalledWith(`https://${STORE}/en/policies/privacy-policy`);
    expect(openURL).not.toHaveBeenCalled();
    openWebPage("https://rewards.example.com/");
    expect(openURL).toHaveBeenCalledWith("https://rewards.example.com/");
    openURL.mockRestore();
  });

  test("a store page with no screen opens in the in-app browser, tags kept; the same page again within 10 s doesn't", () => {
    expect(openStorePage("/pages/about?ref=brandi10", 1_000)).toBe(true);
    expect(mockOpenBrowser).toHaveBeenLastCalledWith(`https://${STORE}/en/pages/about?ref=brandi10`);
    expect(openStorePage("pages/about?ref=brandi10", 5_000)).toBe(false);
    expect(openStorePage("blogs/news/fall", 6_000)).toBe(true);
    expect(openStorePage("blogs/news/fall", 16_001)).toBe(true);
    expect(mockOpenBrowser).toHaveBeenCalledTimes(3);
  });
});

describe("the Live Layer's Link Tracking (days)", () => {
  test("empty or not a number is 7; 0 is off; the rest is kept between 0 and 90", () => {
    expect(linkTrackingDays(undefined)).toBe(7);
    expect(linkTrackingDays("")).toBe(7);
    expect(linkTrackingDays("ten")).toBe(7);
    expect(linkTrackingDays(10)).toBe(10);
    expect(linkTrackingDays("14")).toBe(14);
    expect(linkTrackingDays(0)).toBe(0);
    expect(linkTrackingDays(-3)).toBe(0);
    expect(linkTrackingDays(400)).toBe(90);
  });
});

describe("a web page opens in the app's language", () => {
  const before = currentLanguage();
  const speak = (code: string) => setCurrentLanguage(LANGUAGES.find((language) => language.code === code)!);
  afterEach(() => setCurrentLanguage(before));

  test("the store's website, whatever language the link was written in; French has no prefix", () => {
    speak("AR");
    expect(inAppLanguage(`https://${STORE}/pages/faq?ref=a#top`)).toBe(`https://${STORE}/ar/pages/faq?ref=a#top`);
    expect(inAppLanguage(`https://${STORE}/en/cart/c/abc?key=1`)).toBe(`https://${STORE}/ar/cart/c/abc?key=1`);
    expect(inAppLanguage(`https://${STORE}`)).toBe(`https://${STORE}/ar`);
    speak("FR");
    expect(inAppLanguage(`https://${STORE}/ar/pages/faq`)).toBe(`https://${STORE}/pages/faq`);
    expect(inAppLanguage(`https://${STORE}/entretien`)).toBe(`https://${STORE}/entretien`);
  });

  test("Shopify's order and account pages by `locale`; any other site as it was", () => {
    speak("AR");
    expect(inAppLanguage(`https://${STORE}/24897716302/orders/abc/authenticate?key=1&locale=fr`)).toBe(`https://${STORE}/24897716302/orders/abc/authenticate?key=1&locale=ar`);
    expect(inAppLanguage("https://shopify.com/24897716302/account/orders/1")).toBe("https://shopify.com/24897716302/account/orders/1?locale=ar");
    expect(inAppLanguage("https://wa.me/212700000000")).toBe("https://wa.me/212700000000");
  });

  test("the order page Shopify's sign-in lands on is asked for again in the app's language, once", () => {
    const landed = `https://account.${STORE}/orders/abc?buyer_token_attempted=1&locale=en-MA`;
    speak("FR");
    const french = accountPageInLanguage(landed)!;
    expect(french).toBe(`https://account.${STORE}/orders/abc?buyer_token_attempted=1&locale=fr-MA`);
    expect(accountPageInLanguage(french)).toBeNull();
    speak("AR");
    expect(accountPageInLanguage(landed)).toBe(`https://account.${STORE}/orders/abc?buyer_token_attempted=1&locale=ar-MA`);
    // The sign-in's steps, and other sites, are left alone.
    expect(accountPageInLanguage(`https://account.${STORE}/orders/abc/authenticate?key=1&locale=en`)).toBeNull();
    expect(accountPageInLanguage(`https://account.${STORE}/authentication/login?locale=en`)).toBeNull();
    expect(accountPageInLanguage("https://example.org/orders/1?locale=en")).toBeNull();
  });
});
