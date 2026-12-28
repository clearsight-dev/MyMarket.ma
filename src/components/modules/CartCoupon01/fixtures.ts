import type { CartCoupon01Props } from "./index";

/** Props for each state the tile can be in: what its tests render (with the callbacks added). */
export const fixtures = {
  none: { codes: [] },
  onCart: { codes: ["SAVE10"] },
  two: { codes: ["SAVE10", "WELCOME"] },
  applying: { codes: [], busyCode: "SAVE10" },
  removing: { codes: ["SAVE10", "WELCOME"], busyCode: "SAVE10" },
  hidden: { codes: ["SAVE10"], hidden: true },
  pmWords: { codes: ["SAVE10"], title: "Promo?", placeholder: "Your promo", applyLabel: "Use it", removeLabel: "Drop {code}", borderRadius: 20 },
  // Cleared or broken values: each falls back to its default.
  cleared: { codes: ["SAVE10"], title: "", placeholder: "", applyLabel: "", removeLabel: "", borderRadius: "x" as unknown as number },
} satisfies Record<string, CartCoupon01Props>;
