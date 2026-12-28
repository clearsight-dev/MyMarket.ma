import { describe, expect, test } from "@jest/globals";
import { extrasOf, orderKey } from "./orderExtras";

describe("an order's payment and photos", () => {
  test("the same order in either API has one key", () => {
    expect(orderKey("gid://shopify/Order/123?key=abc")).toBe("123");
    expect(orderKey("gid://shopify/Order/123")).toBe("123");
  });

  test("reads the photos from either API; a line without one is skipped, an unknown payment is none", () => {
    const answer = {
      customer: {
        orders: {
          nodes: [
            { id: "gid://shopify/Order/1", financialStatus: "PAID", lineItems: { nodes: [{ image: { url: "a.jpg" } }, { image: null }] } },
            { id: "gid://shopify/Order/2?key=x", financialStatus: "NEW", lineItems: { nodes: [{ variant: { image: { url: "b.jpg" } } }, { variant: null }] } },
          ],
        },
      },
    };
    expect(extrasOf(answer)).toEqual({ "1": { payment: "paid", images: ["a.jpg"] }, "2": { payment: null, images: ["b.jpg"] } });
    expect(extrasOf({ customer: null })).toEqual({});
  });
});
