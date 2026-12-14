import type { FreeShippingBar01Props } from "./index";

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/** Props for each state the tile can be in: what its tests render. The threshold is the default, $75. */
export const fixtures = {
  under: { amount: usd("30.00"), show: true },
  reached: { amount: usd("75.00"), show: true },
  hidden: { amount: usd("30.00"), show: true, hidden: true },
} satisfies Record<string, FreeShippingBar01Props>;
