import { captureError } from "@tiledev/sdk-app-monitoring";
import { useCart } from "@tiledev/sdk-shopify";
import { useCallback, useMemo, useRef, useState } from "react";

/** How a try at a code ended: on the cart (or there already), a code this cart can't use, or no answer. */
export type CouponResult = "applied" | "notUsable" | "failed";

const same = (one: string, other: string) => one.trim().toUpperCase() === other.trim().toUpperCase();

/**
 * The coupon codes on the cart, and putting one on or taking one off (Leziter's CartCoupon rules).
 *
 * Shopify keeps a code the cart can't use on it (`applicable: false`: unknown, expired, another customer's), so such a
 * code is taken off again and only codes that count are listed. `applyDiscountCodes` replaces the whole set: the
 * codes already there go along with a new one. A code Shopify stops honouring for the new one comes off too.
 */
export function useCartCoupon() {
  const { cart, applyDiscountCodes } = useCart();
  const [busyCode, setBusyCode] = useState<string | null>(null);
  // The provider sets the cart as Shopify answers: this reads the latest one after a write.
  const latest = useRef(cart);
  latest.current = cart;
  const usable = () => (latest.current?.discountCodes ?? []).filter((entry) => entry.applicable).map((entry) => entry.code);

  const apply = useCallback(
    async (typed: string): Promise<CouponResult> => {
      const code = typed.trim();
      const kept = usable();
      if (!code || !latest.current) return "failed";
      if (kept.some((entry) => same(entry, code))) return "applied";
      setBusyCode(code);
      try {
        await applyDiscountCodes([...kept, code]);
        const find = () => (latest.current?.discountCodes ?? []).find((entry) => same(entry.code, code));
        // The new cart arrives a render after the write resolves: look for up to a second.
        for (let tries = 0; tries < 20 && !find(); tries++) await new Promise((resolve) => setTimeout(resolve, 50));
        if (find()?.applicable !== true) {
          await applyDiscountCodes(kept).catch(captureError);
          return "notUsable";
        }
        const honoured = usable();
        if (honoured.length !== latest.current?.discountCodes.length) await applyDiscountCodes(honoured).catch(captureError);
        return "applied";
      } catch (error) {
        captureError(error);
        return "failed";
      } finally {
        setBusyCode(null);
      }
    },
    [applyDiscountCodes],
  );

  /** Takes one code off; false when it couldn't. */
  const remove = useCallback(
    async (code: string): Promise<boolean> => {
      setBusyCode(code);
      try {
        await applyDiscountCodes(usable().filter((entry) => !same(entry, code)));
        return true;
      } catch (error) {
        captureError(error);
        return false;
      } finally {
        setBusyCode(null);
      }
    },
    [applyDiscountCodes],
  );

  const codes = useMemo(() => (cart?.discountCodes ?? []).filter((entry) => entry.applicable).map((entry) => entry.code), [cart?.discountCodes]);
  return { codes, busyCode, apply, remove };
}
