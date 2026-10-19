import { describe, expect, test } from "@jest/globals";
import {
  filterWaitlist,
  isWaitlistReady as isReady,
  readyFirst,
  waitlistActionFor,
  WAITLIST_READY_FILTER,
  WAITLIST_WAITING_FILTER,
  type Cart,
  type StandaloneVariant,
  type WaitlistAction,
} from "@tiledev/sdk-shopify";
import { isAuctioned } from "@/core/utils/auction";

// Amore's Waitlist rules (moved from `useWaitlistPage.test.ts`, 2026-10-13): sdk-shopify's
// `useWaitlistPage` (0.15) with this screen's auction rule, `isBlocked: isAuctioned`.

/** A card's footer as the Waitlist screen gets it: sdk-shopify's rule with the product page's auction rule. */
const cardActionFor = (variant: StandaloneVariant, cart: Cart | null) => waitlistActionFor(variant, cart, { blocked: isAuctioned(variant.product) });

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
  test("sold out and enrolled: the pre-order button", () => {
    expect(cardActionFor(size(), null)).toBe("preorder");
    expect(cardActionFor(size({ quantityAvailable: -2 }), null)).toBe("preorder");
  });

  test('decided 2026-10-06, "Add to Cart": untracked stock with a plan is added to the cart, not pre-ordered', () => {
    expect(cardActionFor(size({ quantityAvailable: null }), null)).toBe("addToCart");
  });

  test('decided 2026-10-06, "Auction notice wins", shown as "Being auctioned": a product under auction, whatever its stock or plan', () => {
    const auctioned = ["SEARCH-BLOCKED"];
    expect(cardActionFor(size({}, auctioned), null)).toBe("blocked");
    expect(cardActionFor(size({ quantityAvailable: 5, sellingPlan: null }), null)).toBe("addToCart");
    expect(cardActionFor(size({ quantityAvailable: 5, sellingPlan: null }, auctioned), null)).toBe("blocked");
    expect(cardActionFor(size({ quantityAvailable: null }, auctioned), null)).toBe("blocked");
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

// The C6 layout (decided 2026-10-08, Head of Engineering): ready sizes first, and the header's filters
// applied on the phone.
describe("the Waitlist's order and filters", () => {
  const card = (id: string, action: WaitlistAction, priceAmount: number | null) =>
    ({ id, action, variant: { price: { amount: priceAmount === null ? "" : String(priceAmount), currencyCode: "USD" } } }) as unknown as {
      id: string;
      action: WaitlistAction;
      variant: StandaloneVariant;
    };
  const boots = card("boots", "preorder", 175);
  const hoodie = card("hoodie", "addToCart", 56);
  const blouse = card("blouse", "inCart", 20);
  const top = card("top", "waiting", 29);
  const ring = card("ring", "blocked", 40);
  const waitlist = [top, boots, ring, hoodie, blouse];
  const price = (min?: number, max?: number) => JSON.stringify({ price: { ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) } });
  const ids = (cards: { id: string }[]) => cards.map((one) => one.id);

  test("ready for you: a pre-order, one back in stock, and one already in the cart; a size auctioned still waits", () => {
    expect((["preorder", "addToCart", "inCart", "waiting", "blocked"] as WaitlistAction[]).map((action) => isReady(action))).toEqual([true, true, true, false, false]);
  });

  test("ready sizes come first, each group in the waitlist's own order", () => {
    expect(ids(readyFirst(waitlist))).toEqual(["boots", "hoodie", "blouse", "top", "ring"]);
  });

  test("no filters keep every size; Status keeps the group ticked, both ticked keep both", () => {
    expect(ids(filterWaitlist(waitlist, []))).toEqual(ids(waitlist));
    expect(ids(filterWaitlist(waitlist, [WAITLIST_READY_FILTER]))).toEqual(["boots", "hoodie", "blouse"]);
    expect(ids(filterWaitlist(waitlist, [WAITLIST_WAITING_FILTER]))).toEqual(["top", "ring"]);
    expect(ids(filterWaitlist(waitlist, [WAITLIST_READY_FILTER, WAITLIST_WAITING_FILTER]))).toEqual(ids(waitlist));
  });

  test("price keeps a size within the range, either end open, the ends included", () => {
    expect(ids(filterWaitlist(waitlist, [price(20, 56)]))).toEqual(["top", "ring", "hoodie", "blouse"]);
    expect(ids(filterWaitlist(waitlist, [price(41)]))).toEqual(["boots", "hoodie"]);
    expect(ids(filterWaitlist(waitlist, [price(undefined, 29)]))).toEqual(["top", "blouse"]);
  });

  test("Status and price together; a size whose price isn't known stays; a filter it doesn't know changes nothing", () => {
    expect(ids(filterWaitlist(waitlist, [WAITLIST_READY_FILTER, price(20, 60)]))).toEqual(["hoodie", "blouse"]);
    expect(ids(filterWaitlist([card("gift", "waiting", null)], [price(20, 60)]))).toEqual(["gift"]);
    expect(ids(filterWaitlist(waitlist, [JSON.stringify({ available: true })]))).toEqual(ids(waitlist));
  });
});
