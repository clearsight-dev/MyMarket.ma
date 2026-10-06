import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import type { Cart, CartStoreCreditState as SdkCartCredit, CartStoreCreditStatus, Money, TileCreditErrorCode } from "@tiledev/sdk-shopify";
import type { CartStoreCredit01State } from "@/components/modules";
import {
  currencySymbolFor,
  holdsPreOrder,
  prefillFor,
  STORE_CREDIT_COPY,
  storeCreditCopy,
  storeCreditPanel,
  tileStateFor,
  useStoreCreditOnCart,
} from "./useStoreCreditOnCart";

// Jest lets a mock factory read only names that start with "mock".
const mockApply = jest.fn<(amountCents: number) => Promise<boolean>>();
const mockRemove = jest.fn<() => Promise<boolean>>();
const mockRefresh = jest.fn<() => Promise<void>>();
const mockShowToast = jest.fn();
let mockCredit: Omit<SdkCartCredit, "apply" | "remove" | "refresh">;
let mockPublished: unknown;

jest.mock("@tiledev/sdk-shopify", () => {
  const actual = jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify");
  return { ...actual, useCartStoreCredit: () => ({ ...mockCredit, apply: mockApply, remove: mockRemove, refresh: mockRefresh }) };
});
jest.mock("@/core/providers", () => ({
  showToast: (...args: unknown[]) => mockShowToast(...args),
  useLL: () => mockPublished,
}));
jest.mock("@react-navigation/native", () => {
  const { useEffect } = jest.requireActual<typeof import("react")>("react");
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]) };
});

const usd = (amount: string): Money => ({ amount, currencyCode: "USD" });
const line = (id: string, sellingPlanId: string | null = null) =>
  ({ id, quantity: 1, attributes: [], sellingPlanId, merchandise: { id: `v-${id}` }, product: null, cost: {} }) as unknown as Cart["lines"][number];
const giftCard = (lastCharacters: string, used: string) =>
  ({ id: `g-${lastCharacters}`, lastCharacters, presentmentAmountUsed: usd(used), balance: usd("0"), amountUsed: usd(used) });
function cartWith({ subtotal = "60.00", lines = [line("1")], giftCards = [] as ReturnType<typeof giftCard>[] } = {}): Cart {
  return {
    id: "gid://shopify/Cart/1",
    checkoutUrl: "",
    totalQuantity: lines.length,
    note: null,
    attributes: [],
    buyerIdentity: { countryCode: "US", email: null, phone: null },
    lines,
    cost: { subtotalAmount: usd(subtotal), totalAmount: usd(subtotal) },
    discountCodes: [],
    appliedGiftCards: giftCards,
    createdAt: "",
    updatedAt: "",
  } as unknown as Cart;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockCredit = { source: "tile", status: "ready", balance: usd("50.00"), applied: null, error: null };
  mockPublished = undefined;
  mockApply.mockResolvedValue(true);
  mockRemove.mockResolvedValue(true);
  mockRefresh.mockResolvedValue(undefined);
});

describe("store credit on the cart: the words", () => {
  test("old Amore's words by default", () => {
    expect(storeCreditCopy(undefined)).toEqual(STORE_CREDIT_COPY);
    expect(STORE_CREDIT_COPY.insufficientBalance).toBe("That is more than your available credit.");
    expect(STORE_CREDIT_COPY.preOrder).toBe("Store credit isn't applicable for pre-order items.");
  });

  test("published words win; an empty toast is no toast, an empty error or note keeps the default", () => {
    const copy = storeCreditCopy({ applied: "", removed: "Credit off", network: "", preOrder: "  ", validation: "Try another amount", conflict: 7 });
    expect(copy.applied).toBe("");
    expect(copy.removed).toBe("Credit off");
    expect(copy.network).toBe(STORE_CREDIT_COPY.network);
    expect(copy.preOrder).toBe(STORE_CREDIT_COPY.preOrder);
    expect(copy.validation).toBe("Try another amount");
    expect(copy.conflict).toBe(STORE_CREDIT_COPY.conflict);
  });

  test("a word longer than an alert's 200 characters is cut there", () => {
    expect(storeCreditCopy({ internal: "x".repeat(500) }).internal).toHaveLength(200);
  });
});

describe("store credit on the cart: the SDK's status as the tile's state", () => {
  const states: [CartStoreCreditStatus, string | null, CartStoreCredit01State | null][] = [
    ["hidden", "50.00", null],
    ["loading", null, "loading"],
    ["ready", "50.00", "ready"],
    ["ready", "0.00", "nothingToApply"],
    ["applying", "50.00", "applying"],
    ["applied", "50.00", "applied"],
    ["removing", "50.00", "removing"],
    ["atCheckout", "12.50", "useAtCheckout"],
    ["error", null, "couldNotLoad"],
  ];
  test.each(states)("%s with a balance of %s → %s", (status, balance, state) => {
    expect(tileStateFor(status, balance === null ? null : usd(balance))).toBe(state);
  });

  const errors: [TileCreditErrorCode, string][] = [
    ["unauthorized", STORE_CREDIT_COPY.unauthorized],
    ["forbidden", STORE_CREDIT_COPY.forbidden],
    ["not_found", STORE_CREDIT_COPY.notFound],
    ["validation", STORE_CREDIT_COPY.validation],
    ["insufficient_balance", STORE_CREDIT_COPY.insufficientBalance],
    ["conflict", STORE_CREDIT_COPY.conflict],
    ["rate_limited", STORE_CREDIT_COPY.rateLimited],
    ["shopify_upstream", STORE_CREDIT_COPY.shopifyUpstream],
    ["network", STORE_CREDIT_COPY.network],
    ["internal", STORE_CREDIT_COPY.internal],
    ["cart_refused", STORE_CREDIT_COPY.cartRefused],
  ];
  test.each(errors)("the %s error is worded as old Amore did", (code, words) => {
    const panel = storeCreditPanel({ status: "ready", balance: usd("50.00"), applied: null, errorCode: code, cart: cartWith(), copy: STORE_CREDIT_COPY });
    expect(panel.errorText).toBe(words);
  });

  test("the panel: the wallet's full balance (credit on the cart or not) and the applied amount formatted, the sheet's amount and currency sign", () => {
    const panel = storeCreditPanel({
      status: "applied",
      balance: usd("50.00"),
      applied: usd("20.00"),
      errorCode: null,
      cart: cartWith(),
      copy: STORE_CREDIT_COPY,
    });
    expect(panel).toEqual({
      hidden: false,
      state: "applied",
      balance: "$50.00",
      applied: "$20.00",
      errorText: null,
      disabledNote: null,
      prefillAmount: "50.00",
      currencySymbol: "$",
    });
  });

  test("the balance is always the wallet's, whole, with or without credit on the cart", () => {
    const panel = storeCreditPanel({ status: "ready", balance: usd("50.00"), applied: null, errorCode: null, cart: cartWith(), copy: STORE_CREDIT_COPY });
    expect(panel.balance).toBe("$50.00");
    const removing = storeCreditPanel({ status: "removing", balance: usd("10.00"), applied: usd("25.00"), errorCode: null, cart: cartWith(), copy: STORE_CREDIT_COPY });
    expect(removing.balance).toBe("$10.00");
  });

  test("hidden with an empty cart, or when the SDK hides it", () => {
    const base = { balance: usd("50.00"), applied: null, errorCode: null, copy: STORE_CREDIT_COPY };
    expect(storeCreditPanel({ ...base, status: "ready", cart: cartWith({ lines: [] }) })).toEqual({ hidden: true });
    expect(storeCreditPanel({ ...base, status: "ready", cart: null })).toEqual({ hidden: true });
    expect(storeCreditPanel({ ...base, status: "hidden", cart: cartWith() })).toEqual({ hidden: true });
  });
});

describe("store credit on the cart: what the sheet opens with", () => {
  test("what the cart owes, no more than the balance", () => {
    expect(prefillFor(cartWith({ subtotal: "60.00" }), usd("50.00"))).toBe("50.00");
    expect(prefillFor(cartWith({ subtotal: "42.99" }), usd("50.00"))).toBe("42.99");
  });
  test("less the gift cards already on the cart; nothing when that is nothing", () => {
    expect(prefillFor(cartWith({ subtotal: "60.00", giftCards: [giftCard("9999", "25.00")] }), usd("50.00"))).toBe("35.00");
    expect(prefillFor(cartWith({ subtotal: "20.00", giftCards: [giftCard("9999", "20.00")] }), usd("50.00"))).toBe("");
    expect(prefillFor(cartWith(), usd("0.00"))).toBe("");
    expect(prefillFor(null, usd("50.00"))).toBe("");
  });
  test("the currency sign, from the money's own format", () => {
    expect(currencySymbolFor("USD")).toBe("$");
    expect(currencySymbolFor("")).toBe("");
  });
});

describe("store credit on the cart: pre-orders (old Amore's rule)", () => {
  test("a pre-order line turns Apply off and says why", () => {
    const cart = cartWith({ lines: [line("1"), line("2", "gid://shopify/SellingPlan/1")] });
    expect(holdsPreOrder(cart)).toBe(true);
    const panel = storeCreditPanel({ status: "ready", balance: usd("50.00"), applied: null, errorCode: null, cart, copy: STORE_CREDIT_COPY });
    expect(panel.disabledNote).toBe("Store credit isn't applicable for pre-order items.");
    expect(holdsPreOrder(cartWith())).toBe(false);
  });

  test("the hook won't apply on a pre-order cart, whatever is typed", async () => {
    const cart = cartWith({ lines: [line("2", "gid://shopify/SellingPlan/1")] });
    const { result } = await renderHook(() => useStoreCreditOnCart(cart));
    expect(result.current.disabledNote).toBe("Store credit isn't applicable for pre-order items.");
    await act(async () => result.current.onApply?.("20.00"));
    expect(mockApply).not.toHaveBeenCalled();
  });

  test("the published note is used", async () => {
    mockPublished = { preOrder: "No credit on pre-orders" };
    const { result } = await renderHook(() => useStoreCreditOnCart(cartWith({ lines: [line("2", "plan")] })));
    expect(result.current.disabledNote).toBe("No credit on pre-orders");
  });
});

describe("store credit on the cart: the hook", () => {
  test("reads the balance again each time the Cart shows", async () => {
    await renderHook(() => useStoreCreditOnCart(cartWith()));
    expect(mockRefresh).toHaveBeenCalled();
  });

  test("Apply reads the typed amount the way the sheet does: \"1,500.00\" is 1500, not 1.5", async () => {
    const { result } = await renderHook(() => useStoreCreditOnCart(cartWith()));
    await act(async () => result.current.onApply?.("$1,500.00"));
    expect(mockApply).toHaveBeenCalledWith(150000);
    await act(async () => result.current.onApply?.("12,50"));
    expect(mockApply).toHaveBeenLastCalledWith(1250);
  });

  test("what isn't an amount is never sent", async () => {
    const { result } = await renderHook(() => useStoreCreditOnCart(cartWith()));
    for (const typed of ["abc", "-5", "0", ""]) await act(async () => result.current.onApply?.(typed));
    expect(mockApply).not.toHaveBeenCalled();
  });

  test("once the credit is on the cart: the toast says what it takes off", async () => {
    const { result, rerender } = await renderHook(() => useStoreCreditOnCart(cartWith()));
    await act(async () => result.current.onApply?.("100"));
    expect(mockShowToast).not.toHaveBeenCalled();
    mockCredit = { ...mockCredit, status: "applied", applied: usd("60.00") };
    await rerender({});
    expect(mockShowToast).toHaveBeenCalledWith("$60.00 store credit applied", "success");
    expect(mockShowToast).toHaveBeenCalledTimes(1);
  });

  test("an Apply that didn't work raises no toast; its error shows in the tile", async () => {
    mockApply.mockResolvedValue(false);
    const { result, rerender } = await renderHook(() => useStoreCreditOnCart(cartWith()));
    await act(async () => result.current.onApply?.("20"));
    mockCredit = { ...mockCredit, status: "ready", error: Object.assign(new Error("402"), { code: "insufficient_balance" }) as SdkCartCredit["error"] };
    await rerender({});
    expect(mockShowToast).not.toHaveBeenCalled();
    expect(result.current.errorText).toBe("That is more than your available credit.");
  });

  test("Remove: the toast, unless the PM turned it off", async () => {
    mockCredit = { ...mockCredit, status: "applied", applied: usd("20.00") };
    const { result } = await renderHook(() => useStoreCreditOnCart(cartWith()));
    await act(async () => result.current.onRemove?.());
    expect(mockRemove).toHaveBeenCalledTimes(1);
    expect(mockShowToast).toHaveBeenCalledWith("Store credit removed", "success");
    mockShowToast.mockClear();
    mockPublished = { removed: "" };
    const quiet = await renderHook(() => useStoreCreditOnCart(cartWith()));
    await act(async () => quiet.result.current.onRemove?.());
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  test("hidden: no callbacks, nothing to press", async () => {
    mockCredit = { ...mockCredit, status: "hidden", balance: null };
    const { result } = await renderHook(() => useStoreCreditOnCart(cartWith()));
    expect(result.current).toEqual({ hidden: true });
  });
});
