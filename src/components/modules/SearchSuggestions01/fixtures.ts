import type { SearchSuggestions01Props } from "./index";

const mad = (amount: string) => ({ amount, currencyCode: "USD" });

/** Props for each state the tile can be in. */
export const fixtures = {
  full: {
    term: "milk",
    terms: ["oat milk"],
    collections: [{ handle: "dairy", title: "Milk & dairy drinks" }],
    products: [
      { handle: "whole-milk", title: "Whole Milk 1l", vendor: "Dairy Co", imageUrl: "https://cdn.example.com/milk.jpg", price: mad("12.50") },
      { handle: "goat-milk", title: "Goat Milk 800g", vendor: "Baby Co", price: mad("30.00"), compareAtPrice: mad("40.00") },
    ],
    pages: [{ url: "https://shop.example.com/pages/delivery", title: "Delivery conditions" }],
    taxLabel: "incl. VAT",
  },
  onlyTyped: { term: "zzz" },
} satisfies Record<string, SearchSuggestions01Props>;
