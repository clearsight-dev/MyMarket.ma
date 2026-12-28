import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { useCartCoupon } from "./useCartCoupon";

type Code = { code: string; applicable: boolean };
let mockCart: { discountCodes: Code[] } | null;
let mockRedraw: () => void = () => undefined;
/** Shopify's answer to a set of codes. */
let mockAnswer: (codes: string[]) => Code[];
const mockApply = jest.fn(async (codes: string[]) => {
  mockCart = { discountCodes: mockAnswer(codes) };
  mockRedraw();
});
jest.mock("@tiledev/sdk-app-monitoring", () => ({ captureError: jest.fn() }));
jest.mock("@tiledev/sdk-shopify", () => ({
  useCart: () => {
    const [, set] = jest.requireActual<typeof import("react")>("react").useState(0);
    mockRedraw = () => set((count: number) => count + 1);
    return { cart: mockCart, applyDiscountCodes: mockApply };
  },
}));

const good = (codes: string[]) => codes.map((code) => ({ code, applicable: true }));
beforeEach(() => {
  mockApply.mockClear();
  mockCart = { discountCodes: good(["OLD"]) };
  mockAnswer = good;
});

async function applied(code: string) {
  const { result } = await renderHook(() => useCartCoupon());
  let answer: string | undefined;
  // The screen redraws as each step ends, as in the app: the hook reads the new cart from that redraw.
  await act(async () => {
    void result.current.apply(code).then((ended) => (answer = ended));
  });
  for (let step = 0; step < 5 && !answer; step++) await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 60)));
  return { answer, result };
}

describe("useCartCoupon", () => {
  test("a good code goes on beside the ones already there", async () => {
    const { answer, result } = await applied(" new ");
    expect(answer).toBe("applied");
    expect(mockApply.mock.calls).toEqual([[["OLD", "new"]]]);
    expect(result.current.codes).toEqual(["OLD", "new"]);
    expect(result.current.busyCode).toBeNull();
  });

  test("a code the cart can't use is taken off again", async () => {
    mockAnswer = (codes) => codes.map((code) => ({ code, applicable: code !== "NOPE" }));
    const { answer, result } = await applied("NOPE");
    expect(answer).toBe("notUsable");
    expect(mockApply).toHaveBeenLastCalledWith(["OLD"]);
    expect(result.current.codes).toEqual(["OLD"]);
  });

  test("a better code that replaces the old one: the old one comes off", async () => {
    mockAnswer = (codes) => codes.map((code) => ({ code, applicable: code === "BIG" }));
    const { answer } = await applied("BIG");
    expect(answer).toBe("applied");
    expect(mockApply).toHaveBeenLastCalledWith(["BIG"]);
  });

  test("already on the cart, in any letter case: nothing is sent", async () => {
    expect((await applied("old")).answer).toBe("applied");
    expect(mockApply).not.toHaveBeenCalled();
  });

  test("no answer from Shopify", async () => {
    mockApply.mockRejectedValueOnce(new Error("offline"));
    expect((await applied("NEW")).answer).toBe("failed");
  });

  test("taking one off keeps the others", async () => {
    mockCart = { discountCodes: good(["ONE", "TWO"]) };
    const { result } = await renderHook(() => useCartCoupon());
    let removed: boolean | undefined;
    await act(async () => {
      removed = await result.current.remove("ONE");
    });
    expect(removed).toBe(true);
    expect(mockApply).toHaveBeenCalledWith(["TWO"]);
  });
});
