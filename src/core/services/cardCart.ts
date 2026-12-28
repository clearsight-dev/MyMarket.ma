import { useCallback, useMemo, useRef, useState } from "react";
import { quantityInCart, stockCeiling, useCart, type Product } from "@tiledev/sdk-shopify";

/** What the product cards show of the cart: how many of each product it holds, and the − and + that change it. */
export interface CardCart {
  /** By product id. A card shows it only for a product with one variant: one with a choice goes to its variant page. */
  quantities: Record<string, number>;
  /** Products whose quantity is being changed. */
  changingProductIds: string[];
  /** One more, or one fewer; the last one taken out removes the product. */
  change: (product: Product, by: 1 | -1) => void;
}

const NONE: Record<string, number> = {};

export function useCardCart(): CardCart {
  const { cart, updateLine, removeLine } = useCart();
  const [changingProductIds, setChanging] = useState<string[]>([]);
  const latest = useRef({ cart, updateLine, removeLine });
  latest.current = { cart, updateLine, removeLine };
  // Read at the tap: a second tap before the cart answers would write from the old quantity.
  const changing = useRef(new Set<string>());

  const lines = cart?.lines;
  const quantities = useMemo(() => {
    if (!lines?.length) return NONE;
    const held: Record<string, number> = {};
    for (const line of lines) if (line.product) held[line.product.id] = (held[line.product.id] ?? 0) + line.quantity;
    return held;
  }, [lines]);

  const change = useCallback((product: Product, by: 1 | -1) => {
    const now = latest.current;
    const variant = product.variants[0];
    const line = now.cart?.lines.find((one) => one.merchandise.id === variant?.id);
    if (!variant || !line || changing.current.has(product.id)) return;
    const ceiling = stockCeiling(variant);
    if (by > 0 && ceiling !== null && quantityInCart(now.cart, variant.id) >= ceiling) return;
    changing.current.add(product.id);
    setChanging([...changing.current]);
    void (async () => {
      try {
        if (line.quantity + by > 0) await now.updateLine(line.id, line.quantity + by);
        else await now.removeLine(line.id);
      } catch {
        // The provider has already told the shopper.
      } finally {
        changing.current.delete(product.id);
        setChanging([...changing.current]);
      }
    })();
  }, []);

  return { quantities, changingProductIds, change };
}
