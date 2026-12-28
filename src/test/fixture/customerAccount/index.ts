// sdkMock:fixture-code:7c41e9
// The Customer Account fake (workspace specs/fixture-layer.md decisions 4 and 6, slice DEL-3530). The SDK's own Customer Account
// documents are parsed, validated and EXECUTED by graphql-js against the pinned introspection schema
// (src/fixture/schema/customer-account-2025-07.json, pinned by the workspace's `shopify-session.mjs introspect`), with resolvers
// over the signed-in persona. The access token names the persona (personas.ts); any other token is Shopify's 401. Only the
// GraphQL endpoint is answered: the OAuth token and logout endpoints are misses, so a seeded session that reaches a refresh
// (an `expiresAt` in the past) shows in the miss-log.
import {
  buildClientSchema,
  execute,
  getNamedType,
  getNullableType,
  isListType,
  isNonNullType,
  parse,
  validate,
  type GraphQLError,
  type GraphQLFieldResolver,
  type GraphQLSchema,
} from "graphql";
import type { Fake } from "../index";
import { persona, personaOfToken, type Persona } from "../personas";

declare const require: (path: string) => any;

let schemaCache: GraphQLSchema | null = null;
function schema(): GraphQLSchema {
  if (!schemaCache) {
    const pinned = require("../schema/customer-account-2025-07.json");
    schemaCache = buildClientSchema(pinned.data ?? pinned);
  }
  return schemaCache;
}

/** The path the SDK's Customer Account GraphQL calls take: `/<shopId>/account/customer/api/<version>/graphql`. */
const GRAPHQL_PATH = /^\/\d+\/account\/customer\/api\/[^/]+\/graphql(\.json)?$/;

interface Ctx {
  customer: Record<string, any>;
}

const EMPTY_CONNECTION = { nodes: [], edges: [], pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null } };

export const QUERIES: Record<string, (ctx: Ctx, args: any) => unknown> = {
  customer: (ctx) => ctx.customer,
  // A persona has no orders until a family gives it some (decision 16): Shopify's answer for an id it doesn't have.
  order: () => null,
};

export const MUTATIONS: Record<string, (ctx: Ctx, args: any) => unknown> = {
  customerUpdate: (ctx, a) => {
    for (const k of ["firstName", "lastName"]) if (a.input?.[k] !== undefined) ctx.customer[k] = a.input[k];
    return { customer: ctx.customer, userErrors: [] };
  },
  customerEmailMarketingSubscribe: (ctx) => marketing(ctx, "SUBSCRIBED"),
  customerEmailMarketingUnsubscribe: (ctx) => marketing(ctx, "UNSUBSCRIBED"),
};

function marketing(ctx: Ctx, state: string) {
  ctx.customer.emailAddress = { ...ctx.customer.emailAddress, marketingState: state };
  return { emailAddress: ctx.customer.emailAddress, userErrors: [] };
}

const resolver: GraphQLFieldResolver<any, Ctx> = (source, args, ctx, info) => {
  const parent = info.parentType.name;
  let value: any;
  if (parent === schema().getQueryType()!.name) value = QUERIES[info.fieldName]?.(ctx, args) ?? null;
  else if (parent === "Mutation") value = MUTATIONS[info.fieldName]?.(ctx, args) ?? null;
  else if (parent === "Customer" && info.fieldName === "displayName") value = source.displayName ?? [source.firstName, source.lastName].filter(Boolean).join(" ");
  else if (info.fieldName === "metafields") value = (args.identifiers ?? []).map((i: { namespace: string; key: string }) => metafieldOf(source, i.namespace, i.key));
  else if (info.fieldName === "metafield") value = metafieldOf(source, args.namespace, args.key);
  else value = source?.[info.fieldName];
  // A persona carries only what its rule names; a non-null list or connection it doesn't carry is empty, never invented.
  if (value == null && isNonNullType(info.returnType)) {
    const inner = getNullableType(info.returnType);
    if (isListType(inner)) return [];
    if (getNamedType(inner).name.endsWith("Connection")) return EMPTY_CONNECTION;
  }
  return value;
};

/** A persona's metafield, from its `metafields` map (`"<namespace>.<key>": <value string>`); none: null, as Shopify answers
 *  an owner without it (decision 20: `auction.winner` for `shopper.winner`). */
function metafieldOf(source: any, namespace: string, key: string) {
  const value = source?.metafields?.[`${namespace}.${key}`];
  if (typeof value !== "string") return null;
  let jsonValue: unknown = value;
  try {
    jsonValue = JSON.parse(value);
  } catch {
    // A value that isn't JSON is still a value (the reader is what refuses it).
  }
  return { id: `gid://shopify/Metafield/fixture-${namespace}-${key}`, namespace, key, type: "json", value, jsonValue, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", compareDigest: "fixture" };
}

const typeResolver = (value: any): string | undefined => value?.__typename;

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export function customerAccountFake(onMiss: (family: string, req: Request) => never): Fake {
  /** Personas seeded beyond the app's own files (a test's), by name. */
  const seeded = new Map<string, Persona>();
  /** Each signed-in persona's customer as this run changed it (a name update), by name. */
  const state = new Map<string, Record<string, any>>();

  const customerOf = (name: string): Record<string, any> | null => {
    if (!state.has(name)) {
      let p: Persona | undefined = seeded.get(name);
      if (!p) {
        try {
          p = persona(name);
        } catch {
          return null;
        }
      }
      state.set(name, JSON.parse(JSON.stringify(p.customer)));
    }
    return state.get(name)!;
  };

  /** The CustomerTags read's answer (transitions `tagsFailing` / `tagsSlow` / `tagsAnswer`); every other operation, the profile load included, answers normally in every mode. */
  let tagsMode: "normal" | "tagsFailing" | "tagsSlow" = "normal";
  /** `profileFailing`: every operation but CustomerTags answers a GraphQL error, so a restored session keeps no profile (offline at launch). */
  let profileFailing = false;
  /** CustomerTags requests held by `tagsSlow`, released by `tagsAnswer` or `reset`. */
  let held: Array<() => void> = [];
  const release = (): void => {
    const waiting = held;
    held = [];
    for (const go of waiting) go();
  };

  return {
    reset(): void {
      state.clear();
      seeded.clear();
      tagsMode = "normal";
      profileFailing = false;
      release();
    },
    transition(name: string): void {
      if (name === "profileFailing") {
        profileFailing = true;
        return;
      }
      if (name !== "tagsFailing" && name !== "tagsSlow" && name !== "tagsAnswer") throw new TypeError(`sdkMock: no transition customerAccount/${name}`);
      tagsMode = name === "tagsAnswer" ? "normal" : name;
      if (tagsMode === "normal") release();
    },
    seed(_snapshot: unknown, p?: unknown): void {
      if (!p) return;
      // Seeding a persona again replaces it, the customer this run changed included (a harness that moves the record).
      seeded.set((p as Persona).persona, p as Persona);
      state.delete((p as Persona).persona);
    },
    async handle(req: Request): Promise<Response> {
      const path = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]+([^?#]*)/i.exec(req.url)?.[1] ?? "";
      if (!GRAPHQL_PATH.test(path)) return onMiss("customerAccount", req);
      if (req.method !== "POST") return json({ errors: [{ message: "Only POST is supported." }] }, 400);
      const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
      // A seeded persona may name opaque access tokens that sign it in (a harness's own); otherwise the token names the persona.
      const name = [...seeded.values()].find((p) => p.tokens?.includes(bearer))?.persona ?? personaOfToken(bearer);
      const customer = name ? customerOf(name) : null;
      if (!customer) return json({ errors: [{ message: "Invalid token", extensions: { code: "UNAUTHORIZED" } }] }, 401);
      let body: any;
      try {
        body = JSON.parse(await req.text());
      } catch {
        return json({ errors: [{ message: "The request body is not JSON." }] }, 400);
      }
      if (!body || typeof body.query !== "string") return json({ errors: [{ message: "The request has no query." }] }, 400);
      let document;
      try {
        document = parse(body.query);
      } catch (e) {
        return json({ errors: [{ message: (e as GraphQLError).message }] });
      }
      const invalid = validate(schema(), document);
      if (invalid.length) return json({ errors: invalid.map((e) => ({ message: e.message, locations: e.locations })) });
      if (document.definitions.some((d) => d.kind === "OperationDefinition" && d.name?.value === "CustomerTags")) {
        // A 200 carrying a GraphQL error, not a 401: a 401 may sign the shopper out.
        if (tagsMode === "tagsFailing") return json({ errors: [{ message: "Internal error", extensions: { code: "INTERNAL_SERVER_ERROR" } }] });
        if (tagsMode === "tagsSlow") await new Promise<void>((resolve) => held.push(resolve));
      } else if (profileFailing) return json({ errors: [{ message: "Internal error", extensions: { code: "INTERNAL_SERVER_ERROR" } }] });
      const result = await execute({
        schema: schema(),
        document,
        variableValues: body.variables ?? {},
        contextValue: { customer } satisfies Ctx,
        fieldResolver: resolver,
        typeResolver,
      });
      return json({ ...(result.data !== undefined ? { data: result.data } : {}), ...(result.errors ? { errors: result.errors.map((e) => ({ message: e.message, path: e.path })) } : {}) });
    },
  };
}
