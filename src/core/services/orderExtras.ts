import { useCustomer } from "@tiledev/sdk-shopify";
import { useEffect, useState } from "react";
import { SHOPIFY } from "@/config";

/** An order's payment, as its card says it. */
export type OrderPayment = "paid" | "pending" | "authorized" | "partiallyPaid" | "partiallyRefunded" | "refunded" | "voided" | "expired";

/** What an order's card shows that sdk-shopify's order list doesn't carry: the payment and the items' photos. */
export interface OrderExtras {
  payment: OrderPayment | null;
  images: string[];
}

const PAYMENTS: Record<string, OrderPayment> = {
  PAID: "paid",
  PENDING: "pending",
  AUTHORIZED: "authorized",
  PARTIALLY_PAID: "partiallyPaid",
  PARTIALLY_REFUNDED: "partiallyRefunded",
  REFUNDED: "refunded",
  VOIDED: "voided",
  EXPIRED: "expired",
};

/** The newest orders read; an older one's card has no photos. */
const COUNT = 50;
const ORDERS = "orders(first: $first, sortKey: PROCESSED_AT, reverse: true)";
const ACCOUNT_QUERY = `query OrderExtras($first: Int!) { customer { ${ORDERS} { nodes { id financialStatus lineItems(first: 30) { nodes { image { url } } } } } } }`;
const STOREFRONT_QUERY = `query OrderExtras($token: String!, $first: Int!) { customer(customerAccessToken: $token) { ${ORDERS} { nodes { id financialStatus lineItems(first: 30) { nodes { variant { image { url } } } } } } } }`;

interface Line {
  image?: { url?: string } | null;
  variant?: { image?: { url?: string } | null } | null;
}
interface OrderNode {
  id?: string;
  financialStatus?: string | null;
  lineItems?: { nodes?: Line[] };
}
interface Answer {
  customer?: { orders?: { nodes?: OrderNode[] } } | null;
}

/** An order's number inside its id, the same in either API: "gid://shopify/Order/123?key=…" is "123". */
export const orderKey = (id: string | null | undefined) => String(id ?? "").split("?")[0].split("/").pop() ?? "";

export function extrasOf(answer: Answer | null | undefined): Record<string, OrderExtras> {
  const found: Record<string, OrderExtras> = {};
  for (const node of answer?.customer?.orders?.nodes ?? []) {
    if (!node?.id) continue;
    const images = (node.lineItems?.nodes ?? []).map((line) => line?.image?.url ?? line?.variant?.image?.url).filter((url): url is string => !!url);
    found[orderKey(node.id)] = { payment: PAYMENTS[String(node.financialStatus ?? "").toUpperCase()] ?? null, images };
  }
  return found;
}

async function storefront(token: string): Promise<Answer | undefined> {
  const response = await fetch(`https://${SHOPIFY.storeDomain}/api/${SHOPIFY.apiVersion}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": SHOPIFY.storefrontAccessToken },
    body: JSON.stringify({ query: STOREFRONT_QUERY, variables: { token, first: COUNT } }),
  });
  return ((await response.json()) as { data?: Answer }).data;
}

/** The last read, for the shopper it belongs to: opening My Orders again shows its photos at once. */
let lastRead: { customerId: string; extras: Record<string, OrderExtras> } | null = null;

/**
 * The signed-in shopper's orders' payment and photos, by `orderKey`, read each time the screen is shown.
 * An order that couldn't be read is left out: its card goes without them.
 */
export function useOrderExtras(shown: boolean): { extras: Record<string, OrderExtras>; loading: boolean } {
  const { customer, loggedIn, sessionKind, request, getAccessToken } = useCustomer();
  const customerId = customer?.id ?? "";
  const [read, setRead] = useState(lastRead);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!shown || !loggedIn || !customerId) return;
    let current = true;
    void (async () => {
      try {
        let answer: Answer | null | undefined;
        if (sessionKind === "shopify") answer = await request<Answer>(ACCOUNT_QUERY, { first: COUNT });
        else {
          const token = await getAccessToken();
          answer = token ? await storefront(token) : null;
        }
        if (!answer) throw new Error("no answer");
        lastRead = { customerId, extras: extrasOf(answer) };
        if (current) setRead(lastRead);
      } catch {
        if (current) setFailed(true);
      }
    })();
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, loggedIn, sessionKind, customerId]);
  const mine = read?.customerId === customerId ? read : null;
  return { extras: mine?.extras ?? NONE, loading: loggedIn === true && !mine && !failed };
}
const NONE: Record<string, OrderExtras> = {};
