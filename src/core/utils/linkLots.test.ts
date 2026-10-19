import { describe, expect, jest, test } from "@jest/globals";
import { recordingShopItems, showLinkOf } from "./linkLots";

// The shop's currency (sdk-shopify loads it as it starts): what a link lot's price is in, as the SDK gives none.
let mockShopCurrency: string | null = "USD";
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  getCurrencyCode: () => mockShopCurrency,
}));

const gid = (storeProductId: string) => `gid://shopify/Product/${storeProductId}`;

// Link lots (2026-10-19): a lot that is a web address, not a product of the store.
describe("a link lot's card", () => {
  test("its title, the host's price in the shop's currency, its photo and its address", () => {
    expect(showLinkOf({ id: "88", title: "Gold Hoops", price: "45.0", currencyCode: null, imageUrl: "https://cdn.example.com/hoops.jpg", externalUrl: " https://go.example-affiliate.com/r?id=12 " })).toEqual({
      kind: "link",
      id: "88",
      title: "Gold Hoops",
      price: "$45.00",
      imageUrl: "https://cdn.example.com/hoops.jpg",
      url: "https://go.example-affiliate.com/r?id=12",
    });
    mockShopCurrency = "EUR";
    expect(showLinkOf({ id: "88", title: "Gold Hoops", price: 45, externalUrl: "https://example.com" }).price).toBe("€45.00");
    mockShopCurrency = "USD";
  });

  test("no price, or one that isn't a number: none shown", () => {
    for (const price of [null, undefined, "", "free"]) expect(showLinkOf({ id: "1", title: "Look", price, externalUrl: "https://example.com" }).price).toBe("");
  });

  test("an address that isn't https is shown with nothing to open (the app's web page loads https only)", () => {
    for (const externalUrl of ["http://example.com/old", "example.com", "", null, undefined]) {
      expect(showLinkOf({ id: "1", title: "Look", price: "1", externalUrl }).url).toBeNull();
    }
  });
});

describe("a recording's shop", () => {
  const tee = { id: gid("2"), title: "Everyday Crew Tee" };
  const tote = { id: gid("3"), title: "Leather Tote" };
  const notOnTheRecord = { id: gid("9"), title: "Silk Scarf" };
  const record = [
    { storeProductId: "3", name: "Leather Tote", price: "120.0", thumbnailUrl: null, externalUrl: null },
    { storeProductId: "88", name: "Gold Hoops", price: "45.0", thumbnailUrl: "https://cdn.example.com/hoops.jpg", externalUrl: "https://go.example-affiliate.com/r?id=12" },
    { storeProductId: "2", name: "Everyday Crew Tee", price: "24.0", thumbnailUrl: null, externalUrl: null },
  ];

  test("the record's order, with the links the host added among the products; products it doesn't list follow", () => {
    expect(recordingShopItems([tee, notOnTheRecord, tote], record, gid).map((item) => ("kind" in item ? `link ${item.title}` : item.title))).toEqual([
      "Leather Tote",
      "link Gold Hoops",
      "Everyday Crew Tee",
      "Silk Scarf",
    ]);
  });

  test("no record (it couldn't be read): the products alone, as before", () => {
    expect(recordingShopItems([tee, tote], null, gid)).toEqual([tee, tote]);
  });

  test("a lot the catalogue didn't return isn't listed, and a product is listed once", () => {
    expect(recordingShopItems([tee], [...record, record[2]], gid).map((item) => item.id)).toEqual(["88", tee.id]);
  });
});
