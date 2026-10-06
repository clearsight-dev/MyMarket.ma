import { describe, expect, test } from "@jest/globals";
import type { Cart, StandaloneVariant } from "@tiledev/sdk-shopify";
import { cardActionFor } from "./useWaitlistPage";

const PLAN = { id: "gid://shopify/SellingPlan/9970811195", name: "Pre-authorize", remainingBalance: null, currencyCode: null };

/** A waited-on size as sdk-shopify's waitlist stores it: Navy / S of the blouse, sold out and enrolled, by default. */
function size(overrides: Partial<StandaloneVariant> = {}, tags: string[] | undefined = []): StandaloneVariant {
  return {
    id: "gid://shopify/ProductVariant/1",
    title: "Navy / S",
    sku: null,
    availableForSale: true,
    quantityAvailable: 0,
    price: { amount: "58.00", currencyCode: "USD" },
    compareAtPrice: null,
    selectedOptions: [],
    image: null,
    sellingPlan: PLAN,
    product: { id: "gid://shopify/Product/1", title: "Blouse", handle: "flutter-sleeve-tie-front-blouse", featuredImage: null, hasVideo: false, tags },
    ...overrides,
  } as StandaloneVariant;
}
const cartHolding = (units: number) => ({ lines: [{ merchandise: { id: "gid://shopify/ProductVariant/1" }, quantity: units }] }) as unknown as Cart;

describe("the Waitlist card's footer (sdk-shopify's waitlistActionFor, the product page's rule)", () => {
  test("sold out and enrolled: Preauthorize Now", () => {
    expect(cardActionFor(size(), null)).toBe("preorder");
    expect(cardActionFor(size({ quantityAvailable: -2 }), null)).toBe("preorder");
  });

  test('decided 2026-10-06, "Add to Cart": untracked stock with a plan is added to the cart, not pre-ordered', () => {
    expect(cardActionFor(size({ quantityAvailable: null }), null)).toBe("addToCart");
  });

  test('decided 2026-10-06, "Auction notice wins", shown as "Being auctioned": a product under auction, whatever its stock or plan', () => {
    const auctioned = ["SEARCH-BLOCKED"];
    expect(cardActionFor(size({}, auctioned), null)).toBe("auctioned");
    expect(cardActionFor(size({ quantityAvailable: 5, sellingPlan: null }), null)).toBe("addToCart");
    expect(cardActionFor(size({ quantityAvailable: 5, sellingPlan: null }, auctioned), null)).toBe("auctioned");
    expect(cardActionFor(size({ quantityAvailable: null }, auctioned), null)).toBe("auctioned");
  });

  test("back in stock: Add to Cart with a unit to spare, In your cart once the cart holds every unit", () => {
    expect(cardActionFor(size({ quantityAvailable: 2, sellingPlan: null }), cartHolding(1))).toBe("addToCart");
    expect(cardActionFor(size({ quantityAvailable: 2, sellingPlan: null }), cartHolding(2))).toBe("inCart");
  });

  test("sold out with no plan, or no longer for sale: waiting", () => {
    expect(cardActionFor(size({ sellingPlan: null }), null)).toBe("waiting");
    expect(cardActionFor(size({ availableForSale: false, quantityAvailable: 3 }), null)).toBe("waiting");
  });

  test("a size stored before its product's tags were read is judged on its stock, until the visit's read brings them", () => {
    expect(cardActionFor(size({}, undefined), null)).toBe("preorder");
  });
});
