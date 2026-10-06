import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { preorderPlanFor, type Cart, type ProductPage, type ProductVariant } from "@tiledev/sdk-shopify";
import { useProductPurchase } from "./useProductPurchase";

// Jest lets a mock factory read only names that start with "mock".
let mockCart: Cart | null = null;
let mockHeldOut = false;
let mockLoggedIn = true;
const mockSignInStart = jest.fn();
const mockUpdateLine = jest.fn<(lineId: string, quantity: number) => Promise<boolean>>();
const mockRemoveLine = jest.fn<(lineId: string) => Promise<boolean>>();
const mockWaitlistAdd = jest.fn();
const mockTrack = jest.fn();

jest.mock("@tiledev/sdk-shopify", () => {
  const actual = jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify");
  return {
    ...actual,
    formatMoney: (money: { amount: string } | null) => (money ? `$${money.amount}` : ""),
    useCart: () => ({ cart: mockCart, updateLine: mockUpdateLine, removeLine: mockRemoveLine }),
    useCustomer: () => ({ loggedIn: mockLoggedIn, customer: null }),
    useWaitlist: () => ({ has: () => false, add: mockWaitlistAdd }),
  };
});
jest.mock("@/core/cartHold", () => ({ useVariantHeldOut: () => mockHeldOut }));
jest.mock("@/core/providers", () => ({ showToast: jest.fn(), useAnalytics: () => ({ track: mockTrack }) }));
jest.mock("./useSignIn", () => ({ useSignIn: () => ({ start: mockSignInStart, failed: false }) }));

const PLAN = { id: "gid://shopify/SellingPlan/9970811195", name: "Pre-authorize" };
const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/** A size as the product read returns it: Navy / S of the blouse, sold out and enrolled, by default. */
function size(overrides: Partial<ProductVariant> = {}): ProductVariant {
  return {
    id: "gid://shopify/ProductVariant/1",
    title: "Navy / S",
    sku: null,
    availableForSale: true,
    quantityAvailable: 0,
    price: usd("58.00"),
    compareAtPrice: null,
    selectedOptions: [],
    image: null,
    sellingPlan: PLAN,
    ...overrides,
  };
}

/** The slice of `useProductPage` the hook reads, for one chosen size. */
function pageFor(variant: ProductVariant | null, { status = "unavailable", canAddMore = true, inCart = 0 } = {}) {
  const add = jest.fn<(input?: { sellingPlanId?: string | null }) => Promise<{ ok: boolean }>>().mockResolvedValue({ ok: true });
  const page = {
    shown: { id: "gid://shopify/Product/1", handle: "flutter-sleeve-tie-front-blouse", title: "Blouse" },
    status,
    selection: { variant, known: true, label: "Navy / S", price: { price: usd("58.00"), compareAtPrice: null, onSale: false } },
    cart: { add, adding: false, inCart, canAddMore },
  } as unknown as ProductPage;
  return { page, add };
}

function line(id: string, quantity: number, sellingPlanId: string | null, variantId = "gid://shopify/ProductVariant/1") {
  return { id, quantity, sellingPlanId, attributes: [], merchandise: { id: variantId }, product: null, cost: {} } as unknown as Cart["lines"][number];
}
const cartWith = (...lines: Cart["lines"]) => ({ lines }) as unknown as Cart;

const render = (page: ProductPage, onJoinedWaitlist = jest.fn()) => renderHook(() => useProductPurchase(page, { onJoinedWaitlist }));

beforeEach(() => {
  jest.clearAllMocks();
  mockCart = null;
  mockHeldOut = false;
  mockLoggedIn = true;
  mockUpdateLine.mockResolvedValue(true);
  mockRemoveLine.mockResolvedValue(true);
});

describe("the pre-order rule (sdk-shopify's `preorderPlanFor`, the product page's and the Waitlist's since SDK move 6)", () => {
  test("sold out, still for sale and on a plan: its plan", () => {
    expect(preorderPlanFor(size())).toEqual(PLAN);
    expect(preorderPlanFor(size({ quantityAvailable: -3 }))).toEqual(PLAN);
  });

  test("not with stock, not when the store stopped selling it, not without a plan", () => {
    expect(preorderPlanFor(size({ quantityAvailable: 20 }))).toBeNull();
    // The cap's Gray / One Size: neither for sale nor enrolled.
    expect(preorderPlanFor(size({ availableForSale: false, sellingPlan: null }))).toBeNull();
    expect(preorderPlanFor(size({ availableForSale: false }))).toBeNull();
    expect(preorderPlanFor(size({ sellingPlan: null }))).toBeNull();
    // A product read from before plans were asked for, or a cart line's merchandise.
    expect(preorderPlanFor(size({ sellingPlan: undefined }))).toBeNull();
    expect(preorderPlanFor(null)).toBeNull();
  });

  test('decided 2026-10-06, "Add to Cart": an unknown count (untracked stock) isn\'t sold out', async () => {
    expect(preorderPlanFor(size({ quantityAvailable: null }))).toBeNull();
    expect((await render(pageFor(size({ quantityAvailable: null }), { status: "available" }).page)).result.current.bottomBar.mode).toBe("buy");
  });

  test('decided 2026-10-06, "Auction notice wins": never on a product under auction', async () => {
    expect(preorderPlanFor(size(), { blocked: true })).toBeNull();
    const { page, add } = pageFor(size(), { status: "blocked" });
    const { result } = await render(page);
    expect(result.current.bottomBar.mode).toBe("auction");
    await act(async () => result.current.bottomBar.onPreorder?.());
    expect(add).not.toHaveBeenCalled();
  });
});

describe("the bottom bar's mode", () => {
  test("a sold-out size on a plan: pre-order, not out of stock", async () => {
    const { result } = await render(pageFor(size()).page);
    expect(result.current.bottomBar.mode).toBe("preorder");
  });

  test("it wins over fully reserved, and over Add to Cart for an oversold size", async () => {
    mockHeldOut = true;
    expect((await render(pageFor(size()).page)).result.current.bottomBar.mode).toBe("preorder");
    mockHeldOut = false;
    expect((await render(pageFor(size({ quantityAvailable: -3 }), { status: "available" }).page)).result.current.bottomBar.mode).toBe("preorder");
  });

  test("the auction still wins", async () => {
    expect((await render(pageFor(size(), { status: "blocked" }).page)).result.current.bottomBar.mode).toBe("auction");
  });

  test("sold out with no plan, or no longer for sale: out of stock and the waitlist, as before", async () => {
    expect((await render(pageFor(size({ sellingPlan: null })).page)).result.current.bottomBar.mode).toBe("outOfStock");
    expect((await render(pageFor(size({ availableForSale: false, sellingPlan: null })).page)).result.current.bottomBar.mode).toBe("outOfStock");
  });

  test("in stock: Add to Cart, plan or not", async () => {
    expect((await render(pageFor(size({ quantityAvailable: 20 }), { status: "available" }).page)).result.current.bottomBar.mode).toBe("buy");
  });
});

describe("pre-ordering", () => {
  test("Preauthorize Now and + add one on the size's plan", async () => {
    const { page, add } = pageFor(size());
    const { result } = await render(page);
    await act(async () => result.current.bottomBar.onPreorder?.());
    await act(async () => result.current.bottomBar.onIncrease?.());
    expect(add).toHaveBeenCalledTimes(2);
    expect(add).toHaveBeenNthCalledWith(1, { sellingPlanId: PLAN.id });
    expect(add).toHaveBeenNthCalledWith(2, { sellingPlanId: PLAN.id });
  });

  test("the number counts the size's pre-order lines only; − lowers the last of them", async () => {
    // An older line of the same size bought outright, then two pre-orders on their own line, and another size.
    mockCart = cartWith(line("a", 1, null), line("b", 2, PLAN.id), line("c", 4, PLAN.id, "gid://shopify/ProductVariant/2"));
    const { result } = await render(pageFor(size(), { inCart: 3 }).page);
    expect(result.current.bottomBar.inCartCount).toBe(2);
    await act(async () => result.current.bottomBar.onDecrease?.());
    expect(mockUpdateLine).toHaveBeenCalledWith("b", 1);
  });

  test("− at 1 takes the pre-order line out", async () => {
    mockCart = cartWith(line("b", 1, PLAN.id));
    const { result } = await render(pageFor(size(), { inCart: 1 }).page);
    await act(async () => result.current.bottomBar.onDecrease?.());
    expect(mockRemoveLine).toHaveBeenCalledWith("b");
  });

  test("a size in stock adds without a plan, and counts every line, as before", async () => {
    mockCart = cartWith(line("a", 1, null), line("b", 2, PLAN.id));
    const { page, add } = pageFor(size({ quantityAvailable: 20 }), { status: "available", inCart: 3 });
    const { result } = await render(page);
    expect(result.current.bottomBar.inCartCount).toBe(3);
    await act(async () => result.current.bottomBar.onIncrease?.());
    expect(add).toHaveBeenCalledWith();
  });
});

describe("Notify Me beside Preauthorize Now (the two-button bar)", () => {
  test("joins the waitlist as out of stock does: the size, the back-in-stock event, then the Waitlist tab; nothing goes in the cart", async () => {
    const { page, add } = pageFor(size());
    const onJoinedWaitlist = jest.fn();
    const { result } = await render(page, onJoinedWaitlist);
    expect(result.current.bottomBar.mode).toBe("preorder");
    await act(async () => result.current.bottomBar.onAddToWaitlist?.());
    expect(mockWaitlistAdd).toHaveBeenCalledWith({
      variantId: "gid://shopify/ProductVariant/1",
      productId: "gid://shopify/Product/1",
      productHandle: "flutter-sleeve-tie-front-blouse",
    });
    expect(mockTrack).toHaveBeenCalledTimes(1);
    expect(mockTrack).toHaveBeenCalledWith("backInStockSubscription", expect.objectContaining({ variantId: "gid://shopify/ProductVariant/1" }));
    expect(onJoinedWaitlist).toHaveBeenCalledTimes(1);
    expect(add).not.toHaveBeenCalled();
  });

  test("the back-in-stock event even when Cart Hold refused the size a moment ago: it waits for a restock", async () => {
    mockHeldOut = true;
    const { result } = await render(pageFor(size()).page);
    await act(async () => result.current.bottomBar.onAddToWaitlist?.());
    expect(mockTrack).toHaveBeenCalledWith("backInStockSubscription", expect.anything());
  });

  test("signed out: sign-in first, and nothing joined", async () => {
    mockLoggedIn = false;
    const onJoinedWaitlist = jest.fn();
    const { result } = await render(pageFor(size()).page, onJoinedWaitlist);
    expect(result.current.bottomBar.signedIn).toBe(false);
    await act(async () => result.current.bottomBar.onAddToWaitlist?.());
    expect(mockSignInStart).toHaveBeenCalledTimes(1);
    expect(mockWaitlistAdd).not.toHaveBeenCalled();
    expect(mockTrack).not.toHaveBeenCalled();
    expect(onJoinedWaitlist).not.toHaveBeenCalled();
  });

  test("out of stock with no plan, after Cart Hold's refusal, keeps its Cart Hold event", async () => {
    mockHeldOut = true;
    const { result } = await render(pageFor(size({ quantityAvailable: 5 }), { status: "available" }).page);
    expect(result.current.bottomBar.mode).toBe("reserved");
    await act(async () => result.current.bottomBar.onAddToWaitlist?.());
    expect(mockTrack).toHaveBeenCalledWith("cartHoldWaitlistSubscription", expect.anything());
  });
});
