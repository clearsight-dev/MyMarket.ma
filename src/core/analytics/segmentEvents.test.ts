import { readFileSync } from "node:fs";
import { describe, expect, test } from "@jest/globals";
import { PAGE_VIEWS, toSegmentCall } from "./segmentEvents";

const stamps = { platform: "ios", source: "apptile_mobile_app", cartId: "gid://shopify/Cart/1" };

describe("Segment gets the tracking plan only", () => {
  test("a page view is the live app's screen call, with its page id and name", () => {
    const page = (route: string) => toSegmentCall("pageView", { pageId: route, pageName: route, ...stamps });
    expect(page("Product")).toEqual({ kind: "screen", name: "pageView", properties: { pageId: "Product", pageName: "Product Page" } });
    expect(page("Home")?.properties).toEqual({ pageId: "Home", pageName: "Home" });
    expect(page("Account")?.properties).toEqual({ pageId: "Menu", pageName: "Menu" });
    expect(page("VariantSelector")?.properties).toEqual({ pageId: "Product", pageName: "Product Page" });
  });

  test("every page named is one of the app's routes", () => {
    const routes = readFileSync("src/navigation/index.tsx", "utf8");
    for (const route of Object.keys(PAGE_VIEWS)) expect(routes).toMatch(new RegExp(`[ {]${route}(,|: \{)`));
  });

  test("an add to cart goes with the plan's fields", () => {
    const item = { productId: "p", variantId: "v", variantTitle: "vt", title: "t", brand: "Bimbo", productType: "Pain", currency: "MAD", price: 19.95, quantity: 1 };
    expect(toSegmentCall("addToCart", { ...item, ...stamps })).toEqual({ kind: "track", name: "addToCart", properties: item });
  });

  test("a page the old app didn't report sends nothing", () => {
    expect(toSegmentCall("pageView", { pageId: "Wishlist", pageName: "Wishlist" })).toBeNull();
  });

  test("events outside the plan send nothing", () => {
    for (const event of ["AddToWishlist", "viewItemList", "streamCheckout"]) {
      expect(toSegmentCall(event, { productId: "x" })).toBeNull();
    }
  });

  test("notify me goes with the old fields, the cart's id among them", () => {
    expect(
      toSegmentCall("backInStockSubscription", { variantId: "v", productId: "p", productTitle: "t", productHandle: "h", variantTitle: "vt", featuredImage: null, ...stamps })?.properties,
    ).toEqual({ variantId: "v", productId: "p", productTitle: "t", productHandle: "h", variantTitle: "vt", featuredImage: null, cartId: "gid://shopify/Cart/1" });
  });

  test("the old code's own events go, with their own fields and no stamps", () => {
    expect(toSegmentCall("apptile_app_open", { source: null, medium: null, campaign: null, dynamicLink: false, platform: "ios" })?.properties).toEqual({
      source: null,
      medium: null,
      campaign: null,
      dynamicLink: false,
    });
    expect(toSegmentCall("updateCartQuantity", { totalQuantity: 1, numberOfProducts: 1, ...stamps })?.properties).toEqual({ totalQuantity: 1, numberOfProducts: 1 });
    expect(toSegmentCall("customUpdateCart", { lineItems: [], actionType: "addLineItem", cartId: "c", platform: "ios" })?.properties).toEqual({
      lineItems: [],
      actionType: "addLineItem",
      cartId: "c",
    });
    expect(toSegmentCall("logout", { ...stamps })).toEqual({ kind: "track", name: "logout", properties: {} });
  });

  test("only the plan's fields, plus the customer", () => {
    const call = toSegmentCall("productView", {
      productId: "gid://shopify/Product/1",
      title: "Vanda",
      currency: "MAD",
      price: 7990,
      brand: "Bimbo",
      productType: "Kert",
      available: true,
      customerId: "gid://shopify/Customer/9",
      ...stamps,
    });
    expect(call).toEqual({
      kind: "track",
      name: "productView",
      properties: { brand: "Bimbo", currency: "MAD", productId: "gid://shopify/Product/1", productType: "Kert", price: 7990, title: "Vanda", customerId: "gid://shopify/Customer/9" },
    });
  });

  test("a cart event's items keep only the line fields", () => {
    const call = toSegmentCall("viewCart", {
      currency: "MAD",
      totalValue: 100,
      totalItems: 1,
      items: [{ productId: "p", title: "t", currency: "MAD", variantTitle: "v", variantId: "vid", price: 100, quantity: 1, brand: null, productType: null, extra: 1 }],
      ...stamps,
    });
    expect(call?.properties).toEqual({
      currency: "MAD",
      totalValue: 100,
      totalItems: 1,
      items: [{ productId: "p", title: "t", currency: "MAD", variantTitle: "v", variantId: "vid", price: 100, quantity: 1, brand: null, productType: null }],
    });
  });

  test("a sign-in names the customer and Shopify, as the old login did", () => {
    expect(toSegmentCall("customerLogIn", { method: "email", customerId: "gid://shopify/Customer/9" })?.properties).toEqual({
      userId: "gid://shopify/Customer/9",
      platformName: "shopify",
      method: "email",
      customerId: "gid://shopify/Customer/9",
    });
  });

  test("a purchase always has the plan's shipping fields", () => {
    const props = toSegmentCall("purchase", { currency: "MAD", totalValue: 1, totalItems: 1, orderId: "o", orderName: "o", taxPrice: 0, items: [] })?.properties;
    expect(props).toMatchObject({ shippingDiscount: 0, shippingAmount: 0 });
  });
});
