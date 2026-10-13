import { describe, expect, test } from "@jest/globals";
import { pushLinkDestination as destinationOf } from "./pushLinks";

describe("where a sent push's link leads", () => {
  test("a live show opens the Live screen for that show, on either scheme", () => {
    expect(destinationOf("shop.68978180411.app://live-selling/nx83qkdz7p")).toEqual({ route: "Live", params: { streamId: "nx83qkdz7p" } });
    expect(destinationOf("amorefashion://live-selling/u8tedydejp?utm=push")).toEqual({ route: "Live", params: { streamId: "u8tedydejp" } });
  });

  test("products and collections open their pages, without the query", () => {
    expect(destinationOf("amorefashion://products/delilah-collar?variant=1")).toEqual({ route: "Product", params: { handle: "delilah-collar" } });
    expect(destinationOf("amorefashion://collections/sale#top")).toEqual({ route: "Collection", params: { handle: "sale" } });
  });

  test("anything else opens nothing", () => {
    expect(destinationOf("amorefashion://live-selling")).toBeNull();
    expect(destinationOf("amorefashion://cohost/abc")).toBeNull();
    expect(destinationOf("not a link")).toBeNull();
    expect(destinationOf(null)).toBeNull();
  });
});
