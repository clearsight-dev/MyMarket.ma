import { beforeEach, describe, expect, test } from "@jest/globals";
import { shopify } from "@tiledev/sdk-shopify";
import { buildClientSchema, Kind, parse, print, validate, visit, type DocumentNode, type OperationDefinitionNode } from "graphql";
import appJson from "../../../../app.json";
import testdata from "../../../../testdata.json";
import pinned from "../schema/storefront-2026-07.json";
import pinnedAccount from "../schema/customer-account-2025-07.json";
import { MUTATIONS as ACCOUNT_MUTATIONS, QUERIES as ACCOUNT_QUERIES } from "../customerAccount";
import { install, recorder, reset, seedFake, uninstall } from "../index";
import { loadSnapshot, MUTATIONS, QUERIES } from "./index";

// Tier-0 `fixture-coverage` (a)(b) for Storefront (workspace specs/fixture-layer.md decision 12, slice DEL-3529).
// (a) Every document the SDK exports, enumerated from its modules: each Storefront document's root fields have a handler
//     in the fake, or are another slice's (below); a document that isn't Storefront must be listed as Customer Account.
// (b) Every Storefront document runs through the SDK's own `request` over the snapshot: no error, and no required
//     allowlist field (REQUIRED) resolves null.

declare const require: (path: string) => any;
const fs = require("fs") as typeof import("fs");
const path = require("path") as typeof import("path");

const extra = appJson.expo.extra as Record<string, any>;
const pick = testdata.snapshot.pick;
const SDK = path.resolve(__dirname, "../../../../node_modules/@tiledev/sdk-shopify/dist");
const schema = buildClientSchema((pinned as any).data ?? (pinned as any));
const accountSchema = buildClientSchema((pinnedAccount as any).data ?? (pinnedAccount as any));

/** Root fields another fixture slice answers (DEL-3530: the customer, signed in). */
const OWNED_ELSEWHERE: Record<string, string> = {};
/** The signed-in Storefront customer the customer documents run against (a seeded persona's Storefront part). */
const COVERAGE_TOKEN = "coverage-token";
const COVERAGE_PERSON = { id: "gid://shopify/Customer/1", firstName: "Cov", lastName: "Erage", displayName: "Cov Erage", email: "cov@example.test", phone: null, acceptsMarketing: false, defaultAddress: null, addresses: { edges: [] } };
/** Customer Account API documents (shopify.com/<shop>/account/customer/api): not Storefront, DEL-3530's fake. */
const CUSTOMER_ACCOUNT = /^(customerTags\.js:CUSTOMER_ACCOUNT_|profilePhoto\.js:CUSTOMER_ACCOUNT_|orders\.js:ACCOUNT_|auth\/)/;
/** Builders that need an argument to produce their text. */
const BUILDER_ARGS: Record<string, unknown[]> = { storeCreditHistoryNextQuery: [1] };
/** Nullable fields the app reads that every captured record carried: never null. A Product or
 *  ProductVariant field is held to that only where every captured record of the store carries it (a store with no product
 *  on the Online Store channel, for one, answers every `onlineStoreUrl` with null). */
const CANDIDATE_REQUIRED: Record<string, string[]> = {
  Product: ["featuredImage", "onlineStoreUrl", "totalInventory"],
  ProductVariant: ["image", "quantityAvailable"],
  Image: ["url", "width", "height"],
};
const CAPTURED = loadSnapshot().products.filter((p: any) => !p.syntheticFixture);
const requiredOver = (products: any[]): Record<string, string[]> => {
  const of: Record<string, any[]> = { Product: products, ProductVariant: products.flatMap((p: any) => p.variants?.nodes ?? []) };
  return Object.fromEntries(
    Object.entries(CANDIDATE_REQUIRED).map(([type, fields]) => [
      type,
      of[type] ? fields.filter((f) => of[type].every((r) => !(f in r) || r[f] != null)) : fields,
    ]),
  );
};
const REQUIRED = requiredOver(CAPTURED);
/** A synthetic record (a pick this store had no product for) is excused only from a field the synthetic file leaves null on
 *  EVERY record: `onlineStoreUrl` (a store with no on-sale product: `onSale` is synthetic). The rest still hold. */
const SYNTHETIC = loadSnapshot().products.filter((p: any) => p.syntheticFixture);
const SYNTHETIC_OF: Record<string, any[]> = { Product: SYNTHETIC, ProductVariant: SYNTHETIC.flatMap((p: any) => p.variants?.nodes ?? []) };
const REQUIRED_SYNTHETIC: Record<string, string[]> = Object.fromEntries(
  Object.entries(REQUIRED).map(([type, fields]) => [
    type,
    SYNTHETIC_OF[type]?.length ? fields.filter((f) => !SYNTHETIC_OF[type].every((r) => f in r && r[f] == null)) : fields,
  ]),
);
const SYNTHETIC_IDS = new Set<string>(SYNTHETIC.flatMap((p: any) => [p.id, ...(p.variants?.nodes ?? []).map((v: any) => v.id)]));

interface Doc {
  key: string;
  text: string;
  ast: DocumentNode;
}

function sdkDocuments(): Doc[] {
  const byText = new Map<string, Doc>();
  for (const dir of ["", "auth"]) {
    for (const f of fs.readdirSync(path.join(SDK, dir)).filter((n) => n.endsWith(".js") && n !== "index.js")) {
      const mod = require(path.join(SDK, dir, f));
      for (const [k, v] of Object.entries(mod)) {
        let text: unknown = v;
        if (typeof v === "function" && /(Query|Mutation)$/.test(k)) text = (v as (...a: unknown[]) => unknown)(...(BUILDER_ARGS[k] ?? []));
        if (typeof text !== "string" || !/\b(query|mutation)\s*\w*\s*[({]/.test(text)) continue;
        const ast = parse(text);
        if (!ast.definitions.some((d) => d.kind === Kind.OPERATION_DEFINITION)) continue;
        if (!byText.has(text)) byText.set(text, { key: `${dir ? `${dir}/` : ""}${f}:${k}`, text, ast });
      }
    }
  }
  return [...byText.values()];
}

const operation = (d: Doc) => d.ast.definitions.find((x) => x.kind === Kind.OPERATION_DEFINITION) as OperationDefinitionNode;
const rootFields = (d: Doc) => operation(d).selectionSet.selections.flatMap((s) => (s.kind === Kind.FIELD ? [s.name.value] : []));
/** Storefront = validates against the pinned schema once the SDK's duplicate fragments are dropped (client.js does it). */
function dedupe(ast: DocumentNode): DocumentNode {
  const seen = new Set<string>();
  return { ...ast, definitions: ast.definitions.filter((d) => d.kind !== Kind.FRAGMENT_DEFINITION || (!seen.has(d.name.value) && !!seen.add(d.name.value))) };
}
const isStorefront = (d: Doc) => validate(schema, dedupe(d.ast)).filter((e) => !/imageTransform/.test(e.message)).length === 0;

const docs = sdkDocuments();
const storefront = docs.filter((d) => !CUSTOMER_ACCOUNT.test(d.key));

describe("coverage (a): every SDK document has a handler", () => {
  test("the SDK exports documents (the enumeration found them)", () => {
    expect(docs.length).toBeGreaterThan(40);
  });

  test("a document that isn't Storefront is a listed Customer Account document", () => {
    const strays = docs.filter((d) => !CUSTOMER_ACCOUNT.test(d.key) && !isStorefront(d)).map((d) => d.key);
    expect(strays).toEqual([]);
  });

  test("every Storefront root field is answered by the fake or owned by a named slice", () => {
    const missing = storefront.flatMap((d) =>
      rootFields(d)
        .filter((f) => !(operation(d).operation === "mutation" ? MUTATIONS : QUERIES)[f] && !OWNED_ELSEWHERE[f])
        .map((f) => `${d.key} ${f}`),
    );
    expect(missing).toEqual([]);
  });

  // DEL-3530: the Customer Account documents against their own pinned schema and fake. The profile query is built inside
  // session.js and not exported; persona.test.tsx and the CA contract suite run it.
  const account = docs.filter((d) => CUSTOMER_ACCOUNT.test(d.key));
  test("every Customer Account document validates against the pinned Customer Account schema", () => {
    expect(account.length).toBeGreaterThan(3);
    expect(account.flatMap((d) => validate(accountSchema, dedupe(d.ast)).map((e) => `${d.key} ${e.message}`))).toEqual([]);
  });

  test("every Customer Account root field is answered by the Customer Account fake", () => {
    const missing = account.flatMap((d) =>
      rootFields(d)
        .filter((f) => !(operation(d).operation === "mutation" ? ACCOUNT_MUTATIONS : ACCOUNT_QUERIES)[f])
        .map((f) => `${d.key} ${f}`),
    );
    expect(missing).toEqual([]);
  });
});

// ---- (b) ------------------------------------------------------------------------------------------------------------

const withTypename = (ast: DocumentNode): DocumentNode =>
  visit(ast, {
    SelectionSet(node, _k, parent) {
      if ((parent as { kind?: string })?.kind === Kind.OPERATION_DEFINITION) return undefined;
      if (node.selections.some((s) => s.kind === Kind.FIELD && s.name.value === "__typename")) return undefined;
      return { ...node, selections: [...node.selections, { kind: Kind.FIELD, name: { kind: Kind.NAME, value: "__typename" } }] };
    },
  });

/** Values for a document's variables, from the picks and the snapshot (never a copied value). */
function variables(d: Doc, cart: { id: string; lineId: string }): Record<string, unknown> {
  const snap = loadSnapshot();
  const root = rootFields(d)[0];
  const variant = /VARIANT/i.test(d.key);
  const fill: Record<string, () => unknown> = {
    handle: () => (root === "collection" ? snap.collections[0].handle : root === "blog" ? "news" : pick.lowStock.handle),
    id: () => (root === "metaobject" ? "gid://shopify/Metaobject/0" : root === "cart" ? cart.id : pick.lowStock.productId),
    ids: () => (variant ? [pick.lowStock.variantId, pick.onSale.variantId] : [pick.lowStock.productId, pick.onSale.productId]),
    productId: () => pick.lowStock.productId,
    blogHandle: () => "news",
    articlesPerBlog: () => 3,
    articleHandle: () => "welcome",
    first: () => 5,
    query: () => pick.lowStock.title.split(" ")[0],
    cartId: () => cart.id,
    accessToken: () => COVERAGE_TOKEN,
    customerAccessToken: () => COVERAGE_TOKEN,
    email: () => COVERAGE_PERSON.email,
    customer: () => ({ firstName: "Cov" }),
    input: () => (root === "customerCreate" ? { email: "new@example.test", password: "fixture-pw", firstName: "New" } : root === "customerAccessTokenCreate" ? { email: COVERAGE_PERSON.email, password: "fixture-pw" } : { lines: [{ merchandiseId: pick.lowStock.variantId, quantity: 1 }] }),
    lines: () => (root === "cartLinesUpdate" ? [{ id: cart.lineId, quantity: 2 }] : [{ merchandiseId: pick.onSale.variantId, quantity: 1 }]),
    lineIds: () => [cart.lineId],
    discountCodes: () => ["FIXTURE"],
    attributes: () => [{ key: "fixture", value: "1" }],
    note: () => "fixture",
    buyerIdentity: () => ({ countryCode: extra.shopify.country }),
    giftCardCodes: () => ["fixture-0000"],
    appliedGiftCardIds: () => [],
  };
  const vars: Record<string, unknown> = {};
  for (const v of operation(d).variableDefinitions ?? []) {
    const name = v.variable.name.value;
    if (name === "imageTransform") continue;
    if (fill[name]) vars[name] = fill[name]();
    else if (v.type.kind === Kind.NON_NULL_TYPE) throw new Error(`${d.key}: no value for required $${name}`);
  }
  return vars;
}

function nulls(value: unknown, at: string, out: string[]): string[] {
  if (Array.isArray(value)) value.forEach((v, i) => nulls(v, `${at}[${i}]`, out));
  else if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    for (const f of (SYNTHETIC_IDS.has(o.id as string) ? REQUIRED_SYNTHETIC : REQUIRED)[o.__typename as string] ?? []) if (f in o && o[f] == null) out.push(`${at}.${f} (${o.__typename})`);
    for (const [k, v] of Object.entries(o)) nulls(v, `${at}.${k}`, out);
  }
  return out;
}

const NULL_ROOT_OK = new Set(["metaobject", "blog"]); // the snapshot holds neither

describe("coverage (b): every Storefront document over the snapshot", () => {
  const request = require(path.join(SDK, "client.js")).request as (q: string, v?: object) => Promise<any>;
  let cart: { id: string; lineId: string };

  beforeEach(async () => {
    uninstall();
    install({ on: true });
    await reset();
    seedFake("storefront", undefined, { persona: "coverage", rule: "", customer: {}, storefront: { customer: COVERAGE_PERSON, password: "fixture-pw", tokens: [COVERAGE_TOKEN] } });
    shopify.init({
      storeDomain: extra.shopify.storeDomain,
      storefrontAccessToken: extra.shopify.storefrontAccessToken,
      apiVersion: testdata.snapshot.apiVersion,
      cache: false,
    } as never);
    const made = await shopify.cart.create({ lines: [{ merchandiseId: pick.lowStock.variantId, quantity: 1 }] } as never);
    cart = { id: (made as any).id, lineId: (made as any).lines[0].id };
  });

  // The base ships a placeholder snapshot with no captured product: a recommendation then draws on the synthetic file alone, whose
  // imageless product has no featuredImage, and the never-null rule (taken over captured records) cannot hold. An app's capture runs it.
  const NEEDS_CAPTURE = new Set(CAPTURED.length ? [] : ["queries.js:productRecommendationsQuery"]);
  const served = storefront.filter((d) => rootFields(d).every((f) => !OWNED_ELSEWHERE[f]) && !NEEDS_CAPTURE.has(d.key));
  // Shown as skipped, so the count says what the placeholder snapshot leaves unproven.
  if (NEEDS_CAPTURE.size) test.skip.each([...NEEDS_CAPTURE].map((k) => [k]))("%s (needs a captured catalogue)", () => undefined);
  test.each(served.map((d) => [d.key, d]))("%s", async (_key, d) => {
    const doc = d as Doc;
    const data = await request(print(withTypename(doc.ast)), variables(doc, cart));
    for (const f of rootFields(doc)) if (!NULL_ROOT_OK.has(f)) expect([f, data[f]]).not.toEqual([f, null]);
    expect(nulls(data, "data", [])).toEqual([]);
    expect(recorder().misses).toEqual([]);
  });
});
