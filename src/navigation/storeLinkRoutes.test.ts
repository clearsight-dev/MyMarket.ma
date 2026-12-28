import { describe, expect, jest, test } from "@jest/globals";
import { createPathConfigForStaticNavigation, getStateFromPath, type NavigationState, type PartialState } from "@react-navigation/native";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({ type: "opened" })) }));

import { STORE_WEB_HOSTS } from "@/config";
import { shopifyPathForApp } from "@/core/services/storeLinks";
import { RootStack } from "./index";

type AnyState = PartialState<NavigationState> | NavigationState;
const config = { screens: createPathConfigForStaticNavigation(RootStack) ?? {} };

/** The screen a link path opens, and its params; null when the app has no screen for it. */
function screenFor(path: string): { name: string; params?: object } | null {
  let state = getStateFromPath(shopifyPathForApp(path), config) as AnyState | undefined;
  if (!state) return null;
  for (;;) {
    const route = state.routes[state.index ?? state.routes.length - 1] as { name: string; params?: object; state?: AnyState };
    if (!route.state) return { name: route.name, params: route.params };
    state = route.state;
  }
}

// Decided 2026-10-08 by the Head of Engineering: the store's web links open the app's screens (as
// sparklbands.com's do), and a page with no screen opens in the in-app browser (the navigator's getStateFromPath).
describe("a store link opens its screen", () => {
  test("the store's home page is Home", () => {
    expect(screenFor("")?.name).toBe("Home");
    expect(screenFor("/")?.name).toBe("Home");
    expect(screenFor("/?ref=brandi10&utm_source=instagram")?.name).toBe("Home");
  });

  test("a product, on its own or in a collection, is the product page; the influencer's collection link is the collection", () => {
    expect(screenFor("/products/navy-dress?variant=1")).toEqual({ name: "Product", params: { handle: "navy-dress", variant: "1" } });
    expect(screenFor("/collections/tops/products/navy-dress")).toEqual({ name: "Product", params: { collection: "tops", handle: "navy-dress" } });
    expect(screenFor("/collections/new-drops?ref=brandi10&utm_source=instagram&utm_medium=influencer&utm_campaign=fall_drop")).toMatchObject({
      name: "Collection",
      params: { handle: "new-drops" },
    });
  });

  test("search with its query, the cart and the account", () => {
    expect(screenFor("/search?q=linen")).toEqual({ name: "Search", params: { query: "linen" } });
    expect(screenFor("/cart")?.name).toBe("Cart");
    expect(screenFor("/account")?.name).toBe("Account");
  });

  test("the store's pushes, written for its earlier app: product/… and collection/…", () => {
    expect(screenFor("product/filtres-a-cafe")).toEqual({ name: "Product", params: { handle: "filtres-a-cafe" } });
    expect(screenFor("/collection/blackfriday")).toEqual({ name: "Collection", params: { handle: "blackfriday" } });
  });

  test("a link from the website in another language is the same page", () => {
    expect(screenFor("/en/products/filtres-a-cafe")).toEqual({ name: "Product", params: { handle: "filtres-a-cafe" } });
    expect(screenFor("/ar/collections/bio")).toEqual({ name: "Collection", params: { handle: "bio" } });
    expect(screenFor("/en")?.name).toBe("Home");
  });

  test("the app's own links still open what they did", () => {
    expect(screenFor("home")?.name).toBe("Home");
    expect(screenFor("cart")?.name).toBe("Cart");
  });

  test("the D2C base's tabs (2026-10-26): search and account, and the Wishlist, under its old name too", () => {
    expect(screenFor("search")?.name).toBe("Search");
    expect(screenFor("account")?.name).toBe("Account");
    expect(screenFor("wishlist")?.name).toBe("Wishlist");
    expect(screenFor("favorites")?.name).toBe("Wishlist");
  });

  test("live selling's links open no screen: the D2C base has none (docs/D2C.md)", () => {
    for (const path of ["live", "live-selling/abc", "replays/feed-1", "clips/clip-1", "clips"]) expect(screenFor(path)).toBeNull();
  });

  test("a blog article is its page in the app (2026-10-18)", () => {
    expect(screenFor("/blogs/news/fall-drop")).toEqual({ name: "Article", params: { blogHandle: "news", articleHandle: "fall-drop" } });
    expect(screenFor("/blogs/news/fall-drop?ref=newsletter")).toMatchObject({ name: "Article", params: { blogHandle: "news", articleHandle: "fall-drop" } });
  });

  test("a blog is its page in the app, and so are all the blogs (2026-10-19: until then a blog opened in the in-app browser)", () => {
    expect(screenFor("/blogs/news")).toEqual({ name: "Blog", params: { blogHandle: "news" } });
    expect(screenFor("/blogs/news?ref=newsletter")).toMatchObject({ name: "Blog", params: { blogHandle: "news" } });
    expect(screenFor("/blogs")?.name).toBe("Blogs");
  });

  test("a store page in the app's own frame (2026-10-19): `page?url=` with a page of the store's site, and its title", () => {
    const faq = `https://${STORE_WEB_HOSTS[0]}/pages/faq`;
    expect(screenFor(`page?url=${encodeURIComponent(faq)}&title=FAQ`)).toEqual({ name: "WebPage", params: { url: faq, title: "FAQ" } });
    expect(screenFor(`page?url=${encodeURIComponent(faq)}`)).toEqual({ name: "WebPage", params: { url: faq } });
  });

  test("a link can't put another site in the app's frame: its address is dropped, and the page says it can't load", () => {
    for (const other of ["https://evil.example/login", `https://${STORE_WEB_HOSTS[0]}.evil.example/x`, `http://${STORE_WEB_HOSTS[0]}/pages/faq`]) {
      expect(screenFor(`page?url=${encodeURIComponent(other)}&title=Sign%20In`)).toEqual({ name: "WebPage", params: { url: "", title: "Sign In" } });
    }
  });

  test("a page the app has no screen for has none: the in-app browser opens it", () => {
    expect(screenFor("/pages/about")).toBeNull();
    // A blog's tag page: the app has no screen for a blog's articles under one tag.
    expect(screenFor("/blogs/news/tagged/sale")).toBeNull();
    expect(screenFor("/policies/privacy-policy")).toBeNull();
    expect(screenFor("/account/orders/123")).toBeNull();
  });
});
