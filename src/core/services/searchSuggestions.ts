import { useEffect, useState } from "react";
import { SHOPIFY } from "@/config";
import { currentLanguage } from "@/core/language/languages";

/** What Shopify suggests while a shopper types: searches, collections, products and the store's pages, in the app's language. */
export interface SearchSuggestions {
  terms: string[];
  collections: { handle: string; title: string }[];
  products: SuggestedProduct[];
  /** The store's own pages, as its delivery conditions, by their address on the web store. */
  pages: { url: string; title: string }[];
}
export interface SuggestedProduct {
  handle: string;
  title: string;
  vendor: string;
  imageUrl: string;
  price: { amount: string; currencyCode: string };
  /** The price before the sale; null when it isn't on sale. */
  compareAtPrice: { amount: string; currencyCode: string } | null;
}

export const NO_SUGGESTIONS: SearchSuggestions = { terms: [], collections: [], products: [], pages: [] };
/** One letter suggests nothing: too broad to help. */
export const SUGGEST_MIN_LENGTH = 2;
const PAUSE_MS = 200;
const MAX_TERMS = 4;
const MAX_COLLECTIONS = 4;
const MAX_PRODUCTS = 6;
const MAX_PAGES = 3;

const QUERY = `query Suggest($term: String!, $language: LanguageCode, $searchToo: Boolean!) @inContext(language: $language) {
  predictiveSearch(query: $term, limit: 6, limitScope: EACH, types: [QUERY, COLLECTION, PRODUCT, PAGE], unavailableProducts: LAST) {
    queries { text }
    collections { handle title }
    products { ...Suggested }
    pages { title onlineStoreUrl }
  }
  search(query: $term, first: 6, types: PRODUCT, unavailableProducts: LAST) @include(if: $searchToo) { nodes { ...Suggested } }
}
fragment Suggested on Product {
  handle title vendor
  featuredImage { url(transform: { maxWidth: 210, maxHeight: 210 }) }
  priceRange { minVariantPrice { amount currencyCode } }
  compareAtPriceRange { minVariantPrice { amount currencyCode } }
}`;

interface Money { amount: string; currencyCode: string }
interface Answer {
  queries?: { text?: string }[];
  collections?: { handle: string; title: string }[];
  pages?: { title: string; onlineStoreUrl?: string | null }[];
  products?: {
    handle: string; title: string; vendor?: string; featuredImage?: { url: string } | null;
    priceRange: { minVariantPrice: Money }; compareAtPriceRange?: { minVariantPrice: Money };
  }[];
}

export function toSuggestions(answer: Answer | null | undefined, typed: string): SearchSuggestions {
  const same = typed.trim().toLowerCase();
  return {
    // The words as typed are the "Search for" row's.
    terms: (answer?.queries ?? []).map((query) => (query.text ?? "").trim()).filter((text) => text && text.toLowerCase() !== same).slice(0, MAX_TERMS),
    collections: (answer?.collections ?? []).filter((item) => item.handle && item.title).slice(0, MAX_COLLECTIONS),
    // A page not published to the web store has no address to open.
    pages: (answer?.pages ?? []).flatMap((page) => (page.title && page.onlineStoreUrl ? [{ url: page.onlineStoreUrl, title: page.title }] : [])).slice(0, MAX_PAGES),
    products: (answer?.products ?? []).slice(0, MAX_PRODUCTS).map((product) => {
      const price = product.priceRange.minVariantPrice;
      const was = product.compareAtPriceRange?.minVariantPrice;
      return {
        handle: product.handle,
        title: product.title,
        vendor: product.vendor ?? "",
        imageUrl: product.featuredImage?.url ?? "",
        price,
        compareAtPrice: was && Number(was.amount) > Number(price.amount) ? was : null,
      };
    }),
  };
}

async function askShopify(term: string, signal: AbortSignal): Promise<SearchSuggestions> {
  const language = currentLanguage().code;
  // Shopify suggests nothing for Arabic words, but its search finds them: the first results stand in.
  const searchToo = language === "AR";
  const response = await fetch(`https://${SHOPIFY.storeDomain}/api/${SHOPIFY.apiVersion}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": SHOPIFY.storefrontAccessToken },
    body: JSON.stringify({ query: QUERY, variables: { term, language, searchToo }  }),
    signal,
  });
  if (!response.ok) throw new Error(`Storefront ${response.status}`);
  const json = (await response.json()) as { data?: { predictiveSearch?: Answer | null; search?: { nodes: Answer["products"] } } };
  const answer = json.data?.predictiveSearch;
  return toSuggestions(answer?.products?.length ? answer : { ...answer, products: json.data?.search?.nodes }, term);
}

/**
 * The suggestions for what is typed, asked once typing pauses. The last ones stay while the next load, so the list
 * doesn't blink; a failure suggests nothing, as the search itself still runs. `null` or a single letter: none.
 */
export function useSearchSuggestions(typed: string | null): SearchSuggestions {
  const [suggestions, setSuggestions] = useState(NO_SUGGESTIONS);
  const term = typed?.trim() ?? "";
  const active = term.length >= SUGGEST_MIN_LENGTH;
  useEffect(() => {
    if (!active) {
      setSuggestions(NO_SUGGESTIONS);
      return;
    }
    const abort = new AbortController();
    const timer = setTimeout(() => {
      askShopify(term, abort.signal)
        .catch(() => NO_SUGGESTIONS)
        .then((next) => {
          if (!abort.signal.aborted) setSuggestions(next);
        });
    }, PAUSE_MS);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [term, active]);
  return active ? suggestions : NO_SUGGESTIONS;
}
