import { beforeEach, describe, expect, test } from "@jest/globals";
import { createCustomerSession, STORE_CREDIT_QUERY } from "@tiledev/sdk-shopify";
import appJson from "../../../../app.json";
import { install, recorder, reset, uninstall } from "../index";
import { sessionKeys } from "../personas";

// The Customer Account contract suite (workspace specs/fixture-layer.md decisions 6, 18; slice DEL-3530): the same cases on
// two targets, through the SDK's own session and its own documents. Default: the fake, signed in as `shopper.new` (tier 0,
// jest). `FIXTURE_TARGET=real`: the fixture layer is uninstalled and the session carries the test customer's token from
// `FIXTURE_CA_TOKEN` (tier 3, `customer-account-contract`, run under `harness/shopify-session.mjs exec`). Read-only:
// decision 18 keeps a case the REST can't set up off the real customer. Cases assert identity and shape, never values.

declare const process: { env: Record<string, string | undefined> };
declare const require: (path: string) => any;
const REAL = process.env.FIXTURE_TARGET === "real";
// The fake never reads the ids, but the provider refuses sign-in without them; a store with no customer-account client
// yet runs these against a placeholder.
const { shopId, clientId: appClientId } = appJson.expo.extra.customerAccount;
const clientId = appClientId || "fixture-client-id";
const path = require("path") as typeof import("path");
const SDK = path.resolve(__dirname, "../../../../node_modules/@tiledev/sdk-shopify/dist");
/** Not in the package's entry: read from the module, as coverage.test.ts enumerates them. */
const { ACCOUNT_ORDER_HISTORY_QUERY, ACCOUNT_ORDER_DETAIL_QUERY } = require(path.join(SDK, "orders.js"));
const { CUSTOMER_ACCOUNT_TAGS_QUERY } = require(path.join(SDK, "customerTags.js"));
/** The live SDK's own wins read (decision 20: auctions = the CA `auction.winner` read); its query is not exported. */
const LIVE = path.resolve(__dirname, "../../../../node_modules/@tiledev/sdk-apptile-live-selling/dist");
const { auctions } = require(path.join(LIVE, "auctions.js"));
const { liveSelling, memoryStorage } = { ...require(path.join(LIVE, "liveSelling.js")), ...require(path.join(LIVE, "client.js")) };

function storedKeys(name: string): Record<string, string> {
  if (!REAL) return sessionKeys(name, Date.now());
  const token = process.env.FIXTURE_CA_TOKEN;
  if (!token) throw new Error("REFUSED — no FIXTURE_CA_TOKEN (run under `node harness/shopify-session.mjs exec -- …`)");
  // exec hands over a token with at least 5 minutes left; no refresh token, so a lapse ends the session, never refreshes.
  return { "auth.token": token, "auth.expiresAt": String(Date.now() + 5 * 60 * 1000) };
}

async function signedIn(name = "shopper.new") {
  const store = new Map(Object.entries(storedKeys(name)));
  const chain = {
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => void store.set(k, v),
    removeItem: async (k: string) => void store.delete(k),
  };
  const session = createCustomerSession({
    storage: () => chain,
    legacyStorage: () => chain,
    options: () => ({ method: "shopify", customerAccount: { shopId, clientId } }),
    apiVersion: () => undefined,
    emit: () => {},
  } as never) as any;
  await session.restore();
  return session;
}

beforeEach(async () => {
  uninstall();
  if (!REAL) {
    install({ on: true });
    await reset();
  }
});

const noMiss = () => {
  if (!REAL) expect(recorder().misses).toEqual([]);
};

describe(`customer account contract (${REAL ? "real" : "fake"})`, () => {
  test("restore: a stored token signs in with a customer id and an email", async () => {
    const session = await signedIn();
    const state = session.getState();
    expect(state.kind).toBe("shopify");
    expect(state.customer).toEqual(expect.objectContaining({ id: expect.stringMatching(/^gid:\/\/shopify\/Customer\/\d+$/), email: expect.stringContaining("@") }));
    noMiss();
  });

  test("tags: a list of strings", async () => {
    const data = await (await signedIn()).customerAccountRequest(CUSTOMER_ACCOUNT_TAGS_QUERY);
    expect(Array.isArray(data.customer.tags)).toBe(true);
    for (const t of data.customer.tags) expect(typeof t).toBe("string");
    noMiss();
  });

  test("order history: a page of orders, each an Order gid with a name and a total", async () => {
    const data = await (await signedIn()).customerAccountRequest(ACCOUNT_ORDER_HISTORY_QUERY, { first: 5 });
    const orders = data.customer.orders;
    expect(orders.pageInfo).toEqual(expect.objectContaining({ hasNextPage: expect.any(Boolean) }));
    expect(orders.nodes.length).toBeLessThanOrEqual(5);
    for (const o of orders.nodes)
      expect(o).toEqual(expect.objectContaining({ id: expect.stringMatching(/^gid:\/\/shopify\/Order\//), name: expect.any(String), totalPrice: expect.objectContaining({ currencyCode: expect.stringMatching(/^[A-Z]{3}$/) }) }));
    noMiss();
  });

  test("an order id the customer doesn't have is null", async () => {
    const data = await (await signedIn()).customerAccountRequest(ACCOUNT_ORDER_DETAIL_QUERY, { id: "gid://shopify/Order/1" });
    expect(data.order).toBeNull();
    noMiss();
  });

  test("store credit: a list of accounts, each with a balance", async () => {
    const data = await (await signedIn()).customerAccountRequest(STORE_CREDIT_QUERY);
    const accounts = data.customer.storeCreditAccounts.nodes;
    expect(Array.isArray(accounts)).toBe(true);
    for (const a of accounts) expect(a.balance).toEqual(expect.objectContaining({ amount: expect.any(String), currencyCode: expect.stringMatching(/^[A-Z]{3}$/) }));
    noMiss();
  });

  test("auction wins: the live SDK's read answers `auction.winner` as null or show keys of entries with ids", async () => {
    // On the fake as `shopper.winner`, so the value's shape is exercised; on real, whatever the test customer has (often none).
    const session = await signedIn("shopper.winner");
    const answers: unknown[] = [];
    liveSelling.configure({
      apiUrl: "https://live.example",
      companyId: "contract",
      storage: memoryStorage(),
      customerAccountRequest: async (q: string, v?: unknown) => {
        const data = await session.customerAccountRequest(q, v);
        answers.push(data);
        return data;
      },
    } as never);
    const wins = await auctions.wins();
    expect(answers).toHaveLength(1);
    const metafield = (answers[0] as any).customer.metafield;
    if (metafield !== null) {
      const record = JSON.parse(metafield.value);
      for (const entries of Object.values(record)) {
        expect(Array.isArray(entries)).toBe(true);
        for (const e of entries as any[]) expect(e).toEqual(expect.objectContaining({ productId: expect.stringMatching(/^\d+$/), variantId: expect.stringMatching(/^\d+$/) }));
      }
    }
    // Null: nothing payable; else a stream and its items. The fake's `shopper.winner` has one live lot.
    if (wins !== null) expect(wins).toEqual(expect.objectContaining({ streamingId: expect.any(String), items: expect.any(Array) }));
    if (!REAL) expect(wins?.items).toHaveLength(1);
    noMiss();
  });

  test("a token the API doesn't know is a 401", async () => {
    const res = await fetch(`https://shopify.com/${shopId}/account/customer/api/2025-07/graphql`, {
      method: "POST",
      headers: { Authorization: "sdkMock-contract-unknown", "Content-Type": "application/json" },
      body: JSON.stringify({ query: "query { customer { id } }" }),
    });
    expect(res.status).toBe(401);
    noMiss();
  });
});
