import { describe, expect, test } from "@jest/globals";
import { STORE_WEB_HOSTS } from "@/config";
import { opensInApp, screenForLink } from "./screenForLink";

const STORE = STORE_WEB_HOSTS[0];

// The links on a live show open inside the app (decided 2026-10-19, Head of Engineering).
describe("where a link opens in the app", () => {
  test("the store's product opens its page, from either of Shopify's product links, www. or not", () => {
    expect(screenForLink(`https://${STORE}/products/linen-shirt`)).toEqual({ route: "Product", params: { handle: "linen-shirt" } });
    expect(screenForLink(`https://${STORE}/collections/new/products/linen-shirt?variant=42`)).toEqual({ route: "Product", params: { handle: "linen-shirt" } });
    expect(screenForLink(`https://www.${STORE}/products/linen-shirt`)).toEqual({ route: "Product", params: { handle: "linen-shirt" } });
  });

  test("the store's collection opens its page", () => {
    expect(screenForLink(`https://${STORE}/collections/new-arrivals`)).toEqual({ route: "Collection", params: { handle: "new-arrivals" } });
  });

  test("another site opens in the app's web page, with the title given (an affiliate link: the page follows its redirects)", () => {
    expect(screenForLink(" https://go.example-affiliate.com/r?id=12 ", " Gold Hoops ")).toEqual({
      route: "WebPage",
      params: { url: "https://go.example-affiliate.com/r?id=12", title: "Gold Hoops" },
    });
    expect(screenForLink("https://example.com/look")).toEqual({ route: "WebPage", params: { url: "https://example.com/look" } });
  });

  test("a shared wishlist on the store's site opens its screen; elsewhere, or without a code, it doesn't", () => {
    const code = "2gs36rh2z-AbCdEfGhIjKl";
    expect(screenForLink(`https://${STORE}/pages/wishlist?wishlistshare=${code}`)).toEqual({ route: "SharedWishlist", params: { wishlistshare: code } });
    expect(screenForLink(`https://www.${STORE}/pages/wishlist/?utm=1&wishlistshare=${code}`)).toEqual({ route: "SharedWishlist", params: { wishlistshare: code } });
    expect(screenForLink(`https://example.com/pages/wishlist?wishlistshare=${code}`)?.route).toBe("WebPage");
    expect(screenForLink(`https://${STORE}/pages/wishlist`)?.route).toBe("WebPage");
    expect(screenForLink(`https://${STORE}/pages/wishlist-guide?wishlistshare=${code}`)?.route).toBe("WebPage");
  });

  test("a store page with no screen of its own opens in the web page too", () => {
    expect(screenForLink(`https://${STORE}/pages/faq`)).toEqual({ route: "WebPage", params: { url: `https://${STORE}/pages/faq` } });
  });

  test("only https opens anything: plain http, an email, a phone number, words or nothing open nothing", () => {
    for (const link of ["http://example.com/look", `http://${STORE}/products/linen-shirt`, "mailto:hi@example.com", "tel:5551234", "example.com", "https://", "https://exa mple.com", "", null, undefined]) {
      expect(screenForLink(link)).toBeNull();
      expect(opensInApp(link)).toBe(false);
    }
    expect(opensInApp("https://example.com")).toBe(true);
  });
});

describe("a product on the store's own Shopify domain (2026-10-27, Sahil: it opened as another site's page)", () => {
  test("opens its product page, as one on the store's website does", () => {
    const shopifyDomain = STORE_WEB_HOSTS.find((host) => host.endsWith(".myshopify.com"));
    expect(shopifyDomain).toBeDefined();
    expect(screenForLink(`https://${shopifyDomain}/products/linen-shirt`)).toEqual({ route: "Product", params: { handle: "linen-shirt" } });
  });
});
