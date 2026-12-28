import { SHOPIFY } from "@/config";

/** A product's brand and type, which a cart line doesn't carry and the cart events report. */
export interface ProductFacts {
  brand: string | null;
  productType: string | null;
}

const NOTHING: ProductFacts = { brand: null, productType: null };
const WAIT_MS = 4000;
// In the store's own language, whatever the app's, so one brand or type is always one name in the reports.
const QUERY = `query ProductFacts($id: ID!) { product(id: $id) { vendor productType } }`;
const known = new Map<string, Promise<ProductFacts>>();

async function read(id: string): Promise<ProductFacts> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    const response = await fetch(`https://${SHOPIFY.storeDomain}/api/${SHOPIFY.apiVersion}/graphql.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": SHOPIFY.storefrontAccessToken },
      body: JSON.stringify({ query: QUERY, variables: { id } }),
      signal: stop.signal,
    });
    const answer = (await response.json()) as { data?: { product?: { vendor?: string; productType?: string } | null } };
    if (!answer.data) throw new Error("no answer");
    return { brand: answer.data.product?.vendor || null, productType: answer.data.product?.productType || null };
  } finally {
    clearTimeout(timer);
  }
}

/** Asked once per product; without an answer the event goes with both empty, and the next one asks again. */
export function productFacts(id: string | null | undefined): Promise<ProductFacts> {
  if (!id) return Promise.resolve(NOTHING);
  const asked = known.get(id);
  if (asked) return asked;
  const facts = read(id).catch(() => {
    known.delete(id);
    return NOTHING;
  });
  known.set(id, facts);
  return facts;
}
