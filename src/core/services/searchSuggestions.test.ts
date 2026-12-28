import { describe, expect, test } from "@jest/globals";
import { toSuggestions } from "./searchSuggestions";

describe("what Shopify suggests while a shopper types", () => {
  test("the store's pages, at most three, by their web address; one that isn't on the web store is left out", () => {
    const page = (name: string) => ({ title: name, onlineStoreUrl: `https://www.mymarket.ma/en/pages/${name}` });
    const { pages } = toSuggestions({ pages: [{ title: "Hidden", onlineStoreUrl: null }, page("a"), page("b"), page("c"), page("d")] }, "deliv");
    expect(pages.map((one) => one.title)).toEqual(["a", "b", "c"]);
    expect(pages[0].url).toBe("https://www.mymarket.ma/en/pages/a");
  });

  test("the words as typed aren't suggested again, and no answer suggests nothing", () => {
    expect(toSuggestions({ queries: [{ text: "Lait" }, { text: "lait coco" }] }, " lait ").terms).toEqual(["lait coco"]);
    expect(toSuggestions(null, "lait")).toEqual({ terms: [], collections: [], products: [], pages: [] });
  });
});
