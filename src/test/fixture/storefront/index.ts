// sdkMock:fixture-code:7c41e9
// The Storefront fake (workspace specs/fixture-layer.md decision 6, slice DEL-3529). One stateful in-memory fake: the SDK's own
// documents are parsed, validated and EXECUTED by graphql-js against the pinned introspection schema, with resolvers over the
// committed snapshot (fixtures/snapshot/). `__typename` and nullability come from the schema, not from this file. The customer
// operations (`password` sign-in, DEL-3530) answer from a seeded persona's Storefront part; with none seeded they resolve to null.
import {
  buildClientSchema,
  execute,
  getNamedType,
  getNullableType,
  GraphQLError,
  isListType,
  isNonNullType,
  parse,
  validate,
  type GraphQLFieldResolver,
  type GraphQLSchema,
} from "graphql";
import { clock } from "../clock";
import type { Fake } from "../index";
import type { Persona, StorefrontPart } from "../personas";

declare const require: (path: string) => any;
declare const btoa: (s: string) => string;
declare const atob: (s: string) => string;

/** Fixture snapshot, read lazily: a captured catalogue can run to megabytes, which jest and the preview must not pay for until a Storefront request arrives. */
export function loadSnapshot(): StorefrontSnapshot {
  const shop = require("../../../../fixtures/snapshot/shop.json");
  const products = require("../../../../fixtures/snapshot/products.json");
  const collections = require("../../../../fixtures/snapshot/collections.json");
  // The base's synthetic file (spec decision 19), capture's verbatim copy: its collection is reached only by deep link.
  const synthetic = require("../../../../fixtures/snapshot/synthetic.json");
  return {
    shop: shop.shop,
    localization: shop.localization,
    products: [...products.products, ...synthetic.products],
    // An `absent` entry is a collection the Live Layer references that the store's channel doesn't carry (capture asked
    // and got null): it answers null by handle and is in no listing, so it is left out here.
    collections: [...collections.collections.filter((c: { absent?: boolean }) => !c.absent), ...synthetic.collections],
  };
}

export interface StorefrontSnapshot {
  shop: any;
  localization: any;
  products: any[];
  collections: any[];
}

let schemaCache: GraphQLSchema | null = null;
function schema(): GraphQLSchema {
  if (!schemaCache) {
    const pinned = require("../schema/storefront-2026-07.json");
    schemaCache = buildClientSchema(pinned.data ?? pinned);
  }
  return schemaCache;
}

/** The fake's one clock (decision 7): `src/test/fixture/clock.ts`, `Date.now` unless a harness sets its own. */
const now = (): number => clock();

interface CartLineState {
  id: string;
  merchandiseId: string;
  quantity: number;
  attributes: { key: string; value: string | null }[];
  /** The line's selling plan (decision 6 *PM*), or null for a line bought outright. */
  sellingPlanId: string | null;
}
interface CartState {
  id: string;
  n: number;
  host: string;
  lines: CartLineState[];
  attributes: { key: string; value: string | null }[];
  note: string | null;
  buyer: { countryCode: string | null; email: string | null; phone: string | null };
  discountCodes: { code: string; applicable: boolean }[];
  giftCards: { id: string; lastCharacters: string }[];
  createdAt: string;
  updatedAt: string;
}

interface Catalogue {
  snap: StorefrontSnapshot;
  byId: Map<string, any>;
  productByHandle: Map<string, any>;
  collectionByHandle: Map<string, any>;
  currency: string;
}

/** A seeded Storefront customer and the access tokens that sign it in, as this run changed them. */
interface Person {
  customer: any;
  password?: string;
  tokens: Set<string>;
  mint: { create: string; renew: string };
  lifeMs: number;
}

interface Ctx {
  people: Person[];
  cat: Catalogue;
  carts: Map<string, CartState>;
  nextId: () => number;
  host: string;
  shape: CartShape;
}

/**
 * What every cart is read with, set by the Storefront transitions: the buyer's country for a cart that has
 * none of its own (Shopify carts carry one; the fake's start with null, which the free-shipping bar reads as "not
 * US"), and the cart-level discount allocations Shopify would apply. Additive: a case may set a country and both
 * discounts. Allocations are cart-level only; the subtotal stays undiscounted, as Shopify's `subtotalAmount` does.
 */
interface CartShape {
  country: string | null;
  allocations: any[];
}
const CART_TRANSITIONS: Record<string, (shape: CartShape) => void> = {
  buyerUS: (shape) => void (shape.country = "US"),
  buyerCA: (shape) => void (shape.country = "CA"),
  orderDiscount: (shape) =>
    void shape.allocations.push({ __typename: "CartCodeDiscountAllocation", code: "WELCOME", targetType: "LINE_ITEM", cents: 500 }),
  shippingDiscount: (shape) =>
    void shape.allocations.push({ __typename: "CartAutomaticDiscountAllocation", title: "Free shipping", targetType: "SHIPPING_LINE", cents: 850 }),
};
const blankShape = (): CartShape => ({ country: null, allocations: [] });

const MEDIA_TYPE: Record<string, string> = { IMAGE: "MediaImage", VIDEO: "Video", EXTERNAL_VIDEO: "ExternalVideo", MODEL_3D: "Model3d" };

function mediaType(m: any): string {
  const fromId = /\/(MediaImage|Video|ExternalVideo|Model3d)\//.exec(m.id ?? "");
  if (fromId) return fromId[1];
  if (MEDIA_TYPE[m.mediaContentType]) return MEDIA_TYPE[m.mediaContentType];
  if (m.embeddedUrl) return "ExternalVideo";
  if (m.sources) return "Video";
  return "MediaImage";
}

function catalogue(snap: StorefrontSnapshot): Catalogue {
  const byId = new Map<string, any>();
  const productByHandle = new Map<string, any>();
  const collectionByHandle = new Map<string, any>();
  for (const p of snap.products) {
    p.__typename = "Product";
    byId.set(p.id, p);
    productByHandle.set(p.handle, p);
    for (const v of p.variants?.nodes ?? []) {
      v.__typename = "ProductVariant";
      v.product = p;
      byId.set(v.id, v);
      // Each allocation knows its variant (not enumerable: a JSON copy of a product stays acyclic), so one resolver
      // branch computes its per-unit amounts for a variant read and a cart line alike.
      for (const a of v.sellingPlanAllocations?.nodes ?? []) {
        a.__typename = "SellingPlanAllocation";
        if (a.sellingPlan) a.sellingPlan.__typename = "SellingPlan";
        Object.defineProperty(a, "variant", { value: v, enumerable: false, configurable: true });
      }
    }
    for (const m of p.media?.nodes ?? []) m.__typename = mediaType(m);
  }
  for (const c of snap.collections) {
    c.__typename = "Collection";
    byId.set(c.id, c);
    collectionByHandle.set(c.handle, c);
  }
  return { snap, byId, productByHandle, collectionByHandle, currency: snap.shop?.paymentSettings?.currencyCode ?? "USD" };
}

// ---- connections -------------------------------------------------------------------------------------------------

const cursorOf = (i: number): string => btoa(`fixture-cursor:${i}`);
function indexOf(cursor: string | null | undefined): number | null {
  if (!cursor) return null;
  try {
    const m = /^fixture-cursor:(\d+)$/.exec(atob(cursor));
    return m ? Number(m[1]) : null;
  } catch {
    return null;
  }
}

/** Builds `{edges, nodes, pageInfo}` (plus any extras, e.g. `filters`) from a full list, honouring first/after/last/before. */
function page(raw: any, args: any): any {
  const all: any[] = Array.isArray(raw) ? raw : (raw.nodes ?? []);
  const extras = Array.isArray(raw) ? {} : raw;
  let start = 0;
  let end = all.length;
  const after = indexOf(args.after);
  const before = indexOf(args.before);
  if (after !== null) start = Math.min(all.length, after + 1);
  if (before !== null) end = Math.max(start, Math.min(all.length, before));
  if (typeof args.first === "number") end = Math.min(end, start + Math.max(0, args.first));
  if (typeof args.last === "number") start = Math.max(start, end - Math.max(0, args.last));
  const slice = all.slice(start, end);
  const edges = slice.map((node, i) => ({ node, cursor: cursorOf(start + i) }));
  return {
    totalCount: all.length,
    filters: [],
    productFilters: [],
    ...extras,
    edges,
    nodes: slice,
    pageInfo: {
      hasNextPage: end < all.length,
      hasPreviousPage: start > 0,
      startCursor: edges.length ? edges[0].cursor : null,
      endCursor: edges.length ? edges[edges.length - 1].cursor : null,
    },
  };
}

// ---- catalogue reads ---------------------------------------------------------------------------------------------

const num = (m: any): number => Number.parseFloat(m?.amount ?? "0") || 0;
const minPrice = (p: any): number => num(p.priceRange?.minVariantPrice);

function tokens(query: string): string[] {
  return (query.match(/(?:[^\s"]+:"[^"]*"|"[^"]*"|[^\s]+)/g) ?? []).filter((t) => !/^(AND|OR)$/.test(t));
}

function productMatches(p: any, token: string): boolean {
  let neg = false;
  let t = token;
  if (t.startsWith("-")) {
    neg = true;
    t = t.slice(1);
  }
  const colon = t.indexOf(":");
  let hit: boolean;
  const has = (s: unknown, v: string): boolean => String(s ?? "").toLowerCase().includes(v.toLowerCase());
  if (colon > 0) {
    const key = t.slice(0, colon).toLowerCase();
    const val = t.slice(colon + 1).replace(/^"|"$/g, "");
    if (key === "title") hit = has(p.title, val);
    else if (key === "tag") hit = (p.tags ?? []).some((x: string) => x.toLowerCase() === val.toLowerCase());
    else if (key === "vendor") hit = has(p.vendor, val);
    else if (key === "product_type") hit = has(p.productType, val);
    else if (key === "handle") hit = has(p.handle, val);
    else if (key === "available_for_sale") hit = String(p.availableForSale) === val.toLowerCase();
    else if (key === "sku") hit = (p.variants?.nodes ?? []).some((v: any) => has(v.sku, val));
    else hit = true; // an unknown field is ignored
  } else {
    const val = t.replace(/^"|"$/g, "");
    hit = has(p.title, val) || has(p.handle, val) || has(p.vendor, val) || has(p.productType, val) || (p.tags ?? []).some((x: string) => has(x, val));
  }
  return neg ? !hit : hit;
}

function searchProducts(list: any[], query: string | null | undefined): any[] {
  const ts = query ? tokens(query) : [];
  return ts.length ? list.filter((p) => ts.every((t) => productMatches(p, t))) : list;
}

function sortProducts(list: any[], sortKey: string | null | undefined, reverse: boolean | null | undefined): any[] {
  const out = list.slice();
  const by = (f: (p: any) => string | number): void => {
    out.sort((a, b) => {
      const x = f(a);
      const y = f(b);
      return x < y ? -1 : x > y ? 1 : 0;
    });
  };
  if (sortKey === "TITLE") by((p) => String(p.title).toLowerCase());
  else if (sortKey === "PRICE") by(minPrice);
  else if (sortKey === "CREATED_AT" || sortKey === "CREATED") by((p) => p.createdAt ?? "");
  else if (sortKey === "UPDATED_AT") by((p) => p.updatedAt ?? p.createdAt ?? "");
  else if (sortKey === "VENDOR") by((p) => String(p.vendor).toLowerCase());
  else if (sortKey === "PRODUCT_TYPE") by((p) => String(p.productType).toLowerCase());
  // BEST_SELLING, RELEVANCE, MANUAL, COLLECTION_DEFAULT, ID: the snapshot's order.
  return reverse ? out.reverse() : out;
}

/** Collection product filters: kinds are ANDed, values of one kind ORed; the unknown are ignored. */
function filterProducts(list: any[], filters: any[] | null | undefined, collection: any): any[] {
  if (!filters?.length) return list;
  const groups = new Map<string, any[]>();
  for (const f of filters) {
    const kind = Object.keys(f)[0];
    if (!kind) continue;
    groups.set(kind, [...(groups.get(kind) ?? []), f]);
  }
  const labelOf = (f: any): string | null => {
    for (const fl of collection?.filters ?? [])
      for (const v of fl.values ?? []) {
        try {
          if (JSON.stringify(JSON.parse(v.input)) === JSON.stringify(JSON.parse(JSON.stringify(f)))) return v.label;
        } catch {
          /* an input that isn't JSON never matches */
        }
      }
    return null;
  };
  const test = (kind: string, f: any, p: any): boolean => {
    if (kind === "available") return f.available ? p.availableForSale === true : p.availableForSale === false;
    if (kind === "price") {
      const lo = f.price.min ?? 0;
      const hi = f.price.max ?? Infinity;
      return (p.variants?.nodes ?? []).some((v: any) => num(v.price) >= lo && num(v.price) <= hi);
    }
    if (kind === "productVendor") return String(p.vendor).toLowerCase() === String(f.productVendor).toLowerCase();
    if (kind === "productType") return String(p.productType).toLowerCase() === String(f.productType).toLowerCase();
    if (kind === "tag") return (p.tags ?? []).includes(f.tag);
    if (kind === "variantOption") {
      const label = (labelOf(f) ?? String(f.variantOption.value)).toLowerCase();
      return (p.variants?.nodes ?? []).some((v: any) =>
        (v.selectedOptions ?? []).some((o: any) => o.name.toLowerCase() === String(f.variantOption.name).toLowerCase() && o.value.toLowerCase() === label),
      );
    }
    return true;
  };
  return list.filter((p) => [...groups].every(([kind, fs]) => fs.some((f) => test(kind, f, p))));
}

function collectionProducts(ctx: Ctx, collection: any, args: any): any {
  const products = (collection.productIds ?? []).map((id: string) => ctx.cat.byId.get(id)).filter(Boolean);
  const out = sortProducts(filterProducts(products, args.filters, collection), args.sortKey, args.reverse);
  return { nodes: out, filters: collection.filters ?? [] };
}

function recommendations(ctx: Ctx, args: any): any[] {
  const p = args.productId ? ctx.cat.byId.get(args.productId) : ctx.cat.productByHandle.get(args.productHandle);
  if (!p) return [];
  const out: any[] = [];
  for (const c of ctx.cat.snap.collections) {
    const ids: string[] = c.productIds ?? [];
    const at = ids.indexOf(p.id);
    if (at < 0) continue;
    for (const id of [...ids.slice(at + 1), ...ids.slice(0, at)]) {
      const q = ctx.cat.byId.get(id);
      if (q && !out.includes(q)) out.push(q);
      if (out.length >= 10) return out;
    }
  }
  return out;
}

// ---- carts -------------------------------------------------------------------------------------------------------

const money = (cents: number, currency: string): any => ({ amount: (cents / 100).toFixed(2), currencyCode: currency });
const cents = (m: any): number => Math.round(num(m) * 100);
const iso = (): string => new Date(now()).toISOString();

/** A variant's allocation to `planId`, or null when it isn't allocated that plan. */
const allocationOf = (v: any, planId: string): any => (v?.sellingPlanAllocations?.nodes ?? []).find((a: any) => a.sellingPlan?.id === planId) ?? null;

/** One unit's split under a plan (decision 6 *PM*), from its `checkoutCharge`: PRICE charges that fixed amount now (at most
 *  the price), PERCENTAGE that share of the price; the rest is the remaining balance. Cents. */
function planCents(v: any, plan: any): { checkout: number; remaining: number } {
  const per = cents(v.price);
  const charge = plan?.checkoutCharge;
  const checkout = charge?.type === "PERCENTAGE" ? Math.round((per * Number(charge.value?.percentage ?? 100)) / 100) : Math.min(per, cents(charge?.value ?? v.price));
  return { checkout, remaining: per - checkout };
}

function findCart(ctx: Ctx, id: string | null | undefined): CartState | null {
  if (!id) return null;
  return ctx.carts.get(id) ?? ctx.carts.get(id.split("?")[0]) ?? [...ctx.carts.values()].find((c) => c.id.split("?")[0] === id.split("?")[0]) ?? null;
}

function cartView(ctx: Ctx, c: CartState): any {
  const cur = ctx.cat.currency;
  const lines = c.lines.map((l) => {
    const v = ctx.cat.byId.get(l.merchandiseId);
    const per = cents(v.price);
    const cmp = v.compareAtPrice && cents(v.compareAtPrice) > per ? cents(v.compareAtPrice) : null;
    return {
      __typename: "CartLine",
      id: l.id,
      quantity: l.quantity,
      attributes: l.attributes,
      sellingPlanAllocation: l.sellingPlanId ? allocationOf(v, l.sellingPlanId) : null,
      cost: {
        totalAmount: money(per * l.quantity, v.price.currencyCode ?? cur),
        amountPerQuantity: money(per, v.price.currencyCode ?? cur),
        compareAtAmountPerQuantity: cmp === null ? null : money(cmp, v.price.currencyCode ?? cur),
      },
      discountAllocations: [],
      merchandise: v,
    };
  });
  const total = c.lines.reduce((s, l) => s + cents(ctx.cat.byId.get(l.merchandiseId).price) * l.quantity, 0);
  // What the cart charges now: the subtotal less every planned line's remaining balance (per unit × quantity).
  const deferred = c.lines.reduce((s, l) => {
    const v = ctx.cat.byId.get(l.merchandiseId);
    return l.sellingPlanId ? s + planCents(v, allocationOf(v, l.sellingPlanId).sellingPlan).remaining * l.quantity : s;
  }, 0);
  // The transitions' cart-level discounts, on a cart with lines only (Shopify allocates nothing to an empty cart).
  const allocations = c.lines.length ? ctx.shape.allocations : [];
  const orderOff = allocations.filter((a) => a.targetType !== "SHIPPING_LINE").reduce((s, a) => s + a.cents, 0);
  return {
    __typename: "Cart",
    id: c.id,
    checkoutUrl: `https://${c.host}/cart/c/fixture-${c.n}`,
    totalQuantity: c.lines.reduce((s, l) => s + l.quantity, 0),
    note: c.note,
    attributes: c.attributes,
    buyerIdentity: { ...c.buyer, countryCode: c.buyer.countryCode ?? ctx.shape.country },
    cost: {
      subtotalAmount: money(total, cur),
      totalAmount: money(total - orderOff, cur),
      totalTaxAmount: null,
      checkoutChargeAmount: money(total - deferred, cur),
    },
    discountCodes: c.discountCodes,
    discountAllocations: allocations.map(({ cents: off, ...a }) => ({ ...a, discountedAmount: money(off, cur) })),
    appliedGiftCards: c.giftCards.map((g) => ({ id: g.id, lastCharacters: g.lastCharacters, presentmentAmountUsed: money(0, cur), balance: money(0, cur), amountUsed: money(0, cur) })),
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    lines,
  };
}

const payload = (ctx: Ctx, cart: CartState | null, userErrors: any[] = []): any => ({
  cart: cart ? cartView(ctx, cart) : null,
  userErrors,
  warnings: [],
});

const missingCart = (): any => ({ cart: null, userErrors: [{ field: ["cartId"], message: "The specified cart does not exist.", code: "INVALID" }], warnings: [] });

/** A line's selling plan the variant isn't allocated (unknown, or another variant's) is a userError. */
const badPlan = (ctx: Ctx, merchandiseId: string, planId: string | null | undefined, i: number): any =>
  planId && !allocationOf(ctx.cat.byId.get(merchandiseId), planId)
    ? { field: ["lines", String(i), "sellingPlanId"], message: `The selling plan with id ${planId} is not available for the merchandise ${merchandiseId}.`, code: "INVALID" }
    : null;

/** Validates input lines; the merchandise a snapshot lacks, or a plan it isn't allocated, is a userError, and the cart
 *  stays as it was. */
function badMerchandise(ctx: Ctx, lines: any[]): any[] {
  const errors: any[] = [];
  lines.forEach((l, i) => {
    if (ctx.cat.byId.get(l.merchandiseId)?.__typename !== "ProductVariant")
      errors.push({ field: ["lines", String(i), "merchandiseId"], message: `The merchandise with id ${l.merchandiseId} does not exist.`, code: "INVALID" });
    else {
      const plan = badPlan(ctx, l.merchandiseId, l.sellingPlanId, i);
      if (plan) errors.push(plan);
    }
  });
  return errors;
}

function addLines(ctx: Ctx, cart: CartState, lines: any[]): void {
  for (const l of lines) {
    const attrs = l.attributes ?? [];
    const plan = l.sellingPlanId ?? null;
    // A line is a variant + plan + attributes: the same variant bought outright and on a plan are two lines.
    const same = cart.lines.find((x) => x.merchandiseId === l.merchandiseId && x.sellingPlanId === plan && JSON.stringify(x.attributes) === JSON.stringify(attrs));
    if (same) same.quantity += l.quantity ?? 1;
    else cart.lines.push({ id: `gid://shopify/CartLine/fixture-${ctx.nextId()}`, merchandiseId: l.merchandiseId, quantity: l.quantity ?? 1, attributes: attrs, sellingPlanId: plan });
  }
}

function mutateCart(ctx: Ctx, cartId: string, change: (cart: CartState) => any[] | void): any {
  const cart = findCart(ctx, cartId);
  if (!cart) return missingCart();
  const errors = change(cart) ?? [];
  if (errors.length === 0) cart.updatedAt = iso();
  return { cart: cartView(ctx, cart), userErrors: errors, warnings: [] };
}

function buyerFrom(input: any, base: CartState["buyer"]): CartState["buyer"] {
  return {
    countryCode: input?.countryCode ?? base.countryCode,
    email: input?.email ?? base.email,
    phone: input?.phone ?? base.phone,
  };
}

// ---- customers (DEL-3530) ----------------------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;
const personOf = (ctx: Ctx, token: unknown): Person | null => ctx.people.find((p) => p.tokens.has(String(token))) ?? null;
const customerError = (code: string, message: string, field: string[] | null = null) => ({ field, message, code });
const tokenFor = (p: Person, accessToken: string) => ({ accessToken, expiresAt: new Date(now() + p.lifeMs).toISOString() });

const CUSTOMER_MUTATIONS: Record<string, Handler> = {
  customerAccessTokenCreate: (ctx, a) => {
    const email = String(a.input?.email ?? "").toLowerCase();
    const p = ctx.people.find((x) => String(x.customer.email ?? "").toLowerCase() === email && (x.password === undefined || x.password === a.input?.password));
    if (!p) {
      const errors = [customerError("UNIDENTIFIED_CUSTOMER", "Unidentified customer")];
      return { customerAccessToken: null, customerUserErrors: errors, userErrors: errors };
    }
    p.tokens.add(p.mint.create);
    return { customerAccessToken: tokenFor(p, p.mint.create), customerUserErrors: [], userErrors: [] };
  },
  customerAccessTokenRenew: (ctx, a) => {
    const p = personOf(ctx, a.customerAccessToken);
    if (!p) return { customerAccessToken: null, userErrors: [{ field: ["customerAccessToken"], message: "The access token is invalid." }] };
    p.tokens.add(p.mint.renew);
    return { customerAccessToken: tokenFor(p, p.mint.renew), userErrors: [] };
  },
  customerAccessTokenDelete: (ctx, a) => {
    const p = personOf(ctx, a.customerAccessToken);
    if (!p) return { deletedAccessToken: null, deletedCustomerAccessTokenId: null, userErrors: [{ field: ["customerAccessToken"], message: "The access token is invalid." }] };
    p.tokens.delete(String(a.customerAccessToken));
    return { deletedAccessToken: a.customerAccessToken, deletedCustomerAccessTokenId: `gid://shopify/CustomerAccessToken/${String(a.customerAccessToken)}`, userErrors: [] };
  },
  customerCreate: (ctx, a) => {
    const input = a.input ?? {};
    const email = String(input.email ?? "");
    if (ctx.people.some((x) => String(x.customer.email ?? "").toLowerCase() === email.toLowerCase())) {
      return { customer: null, customerUserErrors: [customerError("TAKEN", "Email has already been taken", ["input", "email"])] };
    }
    const n = ctx.people.length + 1;
    const customer = {
      id: `gid://shopify/Customer/${9000000000000300 + n}`,
      firstName: input.firstName ?? null,
      lastName: input.lastName ?? null,
      displayName: [input.firstName, input.lastName].filter(Boolean).join(" ") || email,
      email,
      phone: input.phone ?? null,
      acceptsMarketing: input.acceptsMarketing ?? false,
      defaultAddress: null,
      addresses: { edges: [] },
    };
    ctx.people.push({ customer, password: input.password, tokens: new Set(), mint: { create: `sdkMock-sf-token-${n}`, renew: `sdkMock-sf-token-${n}` }, lifeMs: 30 * DAY_MS });
    return { customer, customerUserErrors: [] };
  },
  // Shopify answers the same whether or not the email is on file (no account enumeration).
  customerRecover: () => ({ customerUserErrors: [], userErrors: [] }),
  customerUpdate: (ctx, a) => {
    const p = personOf(ctx, a.customerAccessToken);
    if (!p) return { customer: null, customerAccessToken: null, customerUserErrors: [customerError("INVALID", "The access token is invalid.", ["customerAccessToken"])] };
    for (const k of ["firstName", "lastName", "email", "phone", "acceptsMarketing"]) if (a.customer?.[k] !== undefined) p.customer[k] = a.customer[k];
    p.customer.displayName = [p.customer.firstName, p.customer.lastName].filter(Boolean).join(" ") || p.customer.email;
    return { customer: p.customer, customerAccessToken: null, customerUserErrors: [], userErrors: [] };
  },
};

/** Mutation root fields the fake answers (coverage (a) reads the keys). */
export const MUTATIONS: Record<string, Handler> = {
  ...CUSTOMER_MUTATIONS,
  cartCreate: (ctx, a) => {
    const input = a.input ?? {};
    const errors = badMerchandise(ctx, input.lines ?? []);
    if (errors.length) return { cart: null, userErrors: errors, warnings: [] };
    const n = ctx.nextId();
    const t = iso();
    const cart: CartState = {
      id: `gid://shopify/Cart/fixture-${n}?key=fixture`,
      n,
      host: ctx.host,
      lines: [],
      attributes: input.attributes ?? [],
      note: input.note ?? "",
      buyer: buyerFrom(input.buyerIdentity, { countryCode: null, email: null, phone: null }),
      discountCodes: (input.discountCodes ?? []).map((code: string) => ({ code, applicable: false })),
      giftCards: [],
      createdAt: t,
      updatedAt: t,
    };
    addLines(ctx, cart, input.lines ?? []);
    ctx.carts.set(cart.id, cart);
    return payload(ctx, cart);
  },
  cartLinesAdd: (ctx, a) => {
    return mutateCart(ctx, a.cartId, (cart) => {
      const errors = badMerchandise(ctx, a.lines);
      if (!errors.length) addLines(ctx, cart, a.lines);
      return errors;
    });
  },
  cartLinesUpdate: (ctx, a) => {
    return mutateCart(ctx, a.cartId, (cart) => {
      const errors: any[] = [];
      a.lines.forEach((u: any, i: number) => {
        const line = cart.lines.find((l) => l.id === u.id);
        if (!line) errors.push({ field: ["lines", String(i), "id"], message: `The specified cart line ${u.id} does not exist.`, code: "INVALID" });
        else if (u.merchandiseId && ctx.cat.byId.get(u.merchandiseId)?.__typename !== "ProductVariant")
          errors.push({ field: ["lines", String(i), "merchandiseId"], message: `The merchandise with id ${u.merchandiseId} does not exist.`, code: "INVALID" });
        else {
          // The plan the line will have: the update's (null drops it), else its own, on the merchandise it will have.
          const plan = badPlan(ctx, u.merchandiseId ?? line.merchandiseId, "sellingPlanId" in u ? u.sellingPlanId : line.sellingPlanId, i);
          if (plan) errors.push(plan);
        }
      });
      if (errors.length) return errors;
      for (const u of a.lines) {
        const line = cart.lines.find((l) => l.id === u.id)!;
        if (u.merchandiseId) line.merchandiseId = u.merchandiseId;
        if (u.attributes) line.attributes = u.attributes;
        if ("sellingPlanId" in u) line.sellingPlanId = u.sellingPlanId ?? null;
        if (typeof u.quantity === "number") line.quantity = u.quantity;
      }
      cart.lines = cart.lines.filter((l) => l.quantity > 0);
    });
  },
  cartLinesRemove: (ctx, a) => {
    return mutateCart(ctx, a.cartId, (cart) => {
      const unknown = a.lineIds.filter((id: string) => !cart.lines.some((l) => l.id === id));
      if (unknown.length) return [{ field: ["lineIds"], message: `The specified cart lines ${unknown.join(", ")} do not exist.`, code: "INVALID" }];
      cart.lines = cart.lines.filter((l) => !a.lineIds.includes(l.id));
    });
  },
  cartDiscountCodesUpdate: (ctx, a) => {
    return mutateCart(ctx, a.cartId, (cart) => {
      cart.discountCodes = [...new Set<string>(a.discountCodes)].map((code) => ({ code, applicable: false }));
    });
  },
  cartAttributesUpdate: (ctx, a) => {
    return mutateCart(ctx, a.cartId, (cart) => {
      for (const at of a.attributes) {
        const have = cart.attributes.find((x) => x.key === at.key);
        if (have) have.value = at.value;
        else cart.attributes.push({ key: at.key, value: at.value });
      }
    });
  },
  cartNoteUpdate: (ctx, a) => {
    return mutateCart(ctx, a.cartId, (cart) => {
      cart.note = a.note;
    });
  },
  cartBuyerIdentityUpdate: (ctx, a) => {
    return mutateCart(ctx, a.cartId, (cart) => {
      cart.buyer = buyerFrom(a.buyerIdentity, cart.buyer);
    });
  },
  cartGiftCardCodesAdd: (ctx, a, name) => {
    return mutateCart(ctx, a.cartId, (cart) => {
      const mk = (code: string) => ({ id: `gid://shopify/AppliedGiftCard/fixture-${ctx.nextId()}`, lastCharacters: String(code).slice(-4) });
      const fresh = a.giftCardCodes.map(mk);
      cart.giftCards = name === "cartGiftCardCodesAdd" ? [...cart.giftCards, ...fresh] : fresh;
    });
  },
  cartGiftCardCodesUpdate: (ctx, a, name) => {
    return mutateCart(ctx, a.cartId, (cart) => {
      const mk = (code: string) => ({ id: `gid://shopify/AppliedGiftCard/fixture-${ctx.nextId()}`, lastCharacters: String(code).slice(-4) });
      const fresh = a.giftCardCodes.map(mk);
      cart.giftCards = name === "cartGiftCardCodesAdd" ? [...cart.giftCards, ...fresh] : fresh;
    });
  },
  cartGiftCardCodesRemove: (ctx, a) => {
    return mutateCart(ctx, a.cartId, (cart) => {
      cart.giftCards = cart.giftCards.filter((g) => !a.appliedGiftCardIds.includes(g.id));
    });
  },
};

type Handler = (ctx: Ctx, a: any, name: string) => any;

// ---- root fields and members ---------------------------------------------------------------------------------------

/** Query root fields the fake answers (coverage (a) reads the keys); anything else resolves null. */
export const QUERIES: Record<string, Handler> = {
  shop: ({ cat }, a) => cat.snap.shop,
  localization: ({ cat }, a) => cat.snap.localization,
  product: ({ cat }, a) => a.id ? (cat.byId.get(a.id)?.__typename === "Product" ? cat.byId.get(a.id) : null) : (cat.productByHandle.get(a.handle) ?? null),
  // A bare listing never shows the synthetic products (decision 19: deep link only); a text query may (search is `real`).
  products: ({ cat }, a) =>
    sortProducts(searchProducts(a.query ? cat.snap.products : cat.snap.products.filter((p) => !p.syntheticFixture), a.query), a.sortKey, a.reverse),
  productRecommendations: (ctx, a) => recommendations(ctx, a),
  collection: ({ cat }, a) => a.id ? (cat.byId.get(a.id)?.__typename === "Collection" ? cat.byId.get(a.id) : null) : (cat.collectionByHandle.get(a.handle) ?? null),
  collections: ({ cat }, a) => {
    const ts = a.query ? tokens(a.query) : [];
    // As `products`: a bare listing never shows the synthetic collection (decision 19: deep link only).
    let list = cat.snap.collections.filter((c) => (a.query || !c.syntheticFixture) && ts.every((t) => `${c.title} ${c.handle}`.toLowerCase().includes(t.replace(/^(title|handle):/, "").toLowerCase())));
    if (a.sortKey === "TITLE") list = list.slice().sort((x, y) => String(x.title).toLowerCase().localeCompare(String(y.title).toLowerCase()));
    return a.reverse ? list.slice().reverse() : list;
  },
  node: ({ cat }, a) => cat.byId.get(a.id) ?? null,
  nodes: ({ cat }, a) => a.ids.map((id: string) => cat.byId.get(id) ?? null),
  search: ({ cat }, a) => {
    if (a.types?.length && !a.types.includes("PRODUCT")) return [];
    return sortProducts(searchProducts(cat.snap.products, a.query), a.sortKey, a.reverse);
  },
  cart: (ctx, a) => {
    const c = findCart(ctx, a.id);
    return c ? cartView(ctx, c) : null;
  },
  // The signed-in customer, by the access token (Shopify's answer for an unknown one is null).
  customer: (ctx, a) => personOf(ctx, a.customerAccessToken)?.customer ?? null,
  blogs: () => [],
  // The snapshot captures no blogs and no metaobjects: Shopify's answer for a handle or id it doesn't have.
  blog: () => null,
  metaobject: () => null,
};

const resolver: GraphQLFieldResolver<any, Ctx> = (source, args, ctx, info) => {
  const parent = info.parentType.name;
  let value: any;
  if (parent === schema().getQueryType()!.name) value = QUERIES[info.fieldName]?.(ctx, args, info.fieldName) ?? null;
  else if (parent === "Mutation") value = MUTATIONS[info.fieldName]?.(ctx, args, info.fieldName) ?? null;
  else if (parent === "Collection" && info.fieldName === "products") value = collectionProducts(ctx, source, args);
  // Membership is captured collection → productIds (smart collections included); a product's collections walk it back.
  else if (parent === "Product" && info.fieldName === "collections") value = ctx.cat.snap.collections.filter((c) => c.productIds?.includes(source.id));
  else if (info.fieldName === "metafields") value = source?.[info.path.key] ?? (args.identifiers ?? []).map(() => null);
  else if (info.fieldName === "metafield") value = null;
  // `updatedAt` is not captured (Standing ruling "snapshot allowlist": a recapture of an unchanged catalogue keeps its
  // stamp) but is non-null in the schema the SDK selects it from: a product answers its own `createdAt`.
  else if (parent === "Product" && info.fieldName === "updatedAt") value = source?.updatedAt ?? source?.createdAt;
  // A plan's per-unit amounts (decision 6 *PM*), computed from its charge and the allocation's variant: the same answer
  // for a variant's `sellingPlanAllocations` and a cart line's `sellingPlanAllocation`.
  else if (parent === "SellingPlanAllocation" && (info.fieldName === "checkoutChargeAmount" || info.fieldName === "remainingBalanceChargeAmount")) {
    const split = planCents(source.variant, source.sellingPlan);
    value = money(info.fieldName === "checkoutChargeAmount" ? split.checkout : split.remaining, source.variant.price.currencyCode ?? ctx.cat.currency);
  }
  else value = source?.[info.fieldName];
  if (value != null && getNamedType(info.returnType).name.endsWith("Connection")) return page(value, args);
  // A persona carries only what its rule names; a non-null list or connection it doesn't carry is empty, never invented.
  if (value == null && isNonNullType(info.returnType)) {
    const inner = getNullableType(info.returnType);
    if (isListType(inner)) return [];
    if (getNamedType(inner).name.endsWith("Connection")) return page([], args);
  }
  return value;
};

const typeResolver = (value: any): string | undefined => value?.__typename;

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export function storefrontFake(): Fake {
  let cat: Catalogue | null = null;
  const carts = new Map<string, CartState>();
  let people: Person[] = [];
  let counter = 0;
  let shape = blankShape();
  /**
   * The password session's tags read (`CustomerTagsStorefront`), as the Customer Account fake's `CustomerTags`
   *: transitions `tagsFailing` / `tagsSlow` / `tagsAnswer`; every other operation, the profile
   * load included, answers normally in every mode.
   */
  let tagsMode: "normal" | "tagsFailing" | "tagsSlow" = "normal";
  let held: Array<() => void> = [];
  const release = (): void => {
    const waiting = held;
    held = [];
    for (const go of waiting) go();
  };

  const seed = (snapshot?: unknown): void => {
    cat = catalogue((snapshot as StorefrontSnapshot | undefined) ?? loadSnapshot());
  };

  return {
    reset(): void {
      carts.clear();
      people = [];
      counter = 0;
      shape = blankShape();
      tagsMode = "normal";
      release();
    },
    transition(name: string): void {
      if (name === "tagsFailing" || name === "tagsSlow" || name === "tagsAnswer") {
        tagsMode = name === "tagsAnswer" ? "normal" : name;
        if (tagsMode === "normal") release();
        return;
      }
      const apply = CART_TRANSITIONS[name];
      if (!apply) throw new TypeError(`sdkMock: no transition storefront/${name}`);
      apply(shape);
    },
    seed(snapshot: unknown, p?: unknown): void {
      // A snapshot loads the catalogue; a persona alone (a harness's) must not pay for 11.6 MB it won't read.
      if (snapshot !== undefined || !p) seed(snapshot);
      const part: StorefrontPart | undefined = (p as Persona | undefined)?.storefront;
      if (part) {
        people.push({
          customer: JSON.parse(JSON.stringify(part.customer)),
          password: part.password,
          tokens: new Set(part.tokens ?? []),
          mint: { create: part.mint?.create ?? "sdkMock-sf-token", renew: part.mint?.renew ?? part.mint?.create ?? "sdkMock-sf-token" },
          lifeMs: part.lifeMs ?? 30 * DAY_MS,
        });
      }
    },
    async handle(req: Request): Promise<Response> {
      if (req.method !== "POST") return json({ errors: [{ message: "Only POST is supported." }] }, 400);
      let body: any;
      try {
        body = JSON.parse(await req.text());
      } catch {
        return json({ errors: [{ message: "The request body is not JSON." }] }, 400);
      }
      if (!body || typeof body.query !== "string") return json({ errors: [{ message: "The request has no query." }] }, 400);
      if (!cat) seed();
      const ctx: Ctx = {
        people,
        cat: cat!,
        carts,
        nextId: () => ++counter,
        shape,
        host: /^[a-z][a-z0-9+.-]*:\/\/([^/?#:]+)/i.exec(req.url)?.[1] ?? "fixture.myshopify.com",
      };
      let document;
      try {
        document = parse(body.query);
      } catch (e) {
        return json({ errors: [{ message: (e as GraphQLError).message }] });
      }
      const invalid = validate(schema(), document);
      if (invalid.length) return json({ errors: invalid.map((e) => ({ message: e.message, locations: e.locations })) });
      if (document.definitions.some((d) => d.kind === "OperationDefinition" && d.name?.value === "CustomerTagsStorefront")) {
        if (tagsMode === "tagsFailing") return json({ errors: [{ message: "Internal error", extensions: { code: "INTERNAL_SERVER_ERROR" } }] });
        if (tagsMode === "tagsSlow") await new Promise<void>((resolve) => held.push(resolve));
      }
      const result = await execute({
        schema: schema(),
        document,
        variableValues: body.variables ?? {},
        contextValue: ctx,
        fieldResolver: resolver,
        typeResolver,
      });
      return json({ ...(result.data !== undefined ? { data: result.data } : {}), ...(result.errors ? { errors: result.errors.map((e) => ({ message: e.message, path: e.path })) } : {}) });
    },
  };
}
