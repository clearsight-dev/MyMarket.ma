// sdkMock:fixture-code:7c41e9
// Personas (workspace specs/fixture-layer.md decisions 4 and 16, slice DEL-3530): base-owned named signed-in states with
// fabricated `@example.test` identities, one file each under fixtures/personas/. A persona is signed in through the SDK's own
// restore path: its stored-token keys are written with an opaque fixture token and a future `expiresAt` (restore then makes no
// refresh and no nonce check), and the Customer Account fake answers the profile load for that token.

import type { TileCreditIssuedGiftCard, TileCreditLedgerEntry } from "@tiledev/sdk-shopify";

declare const require: (path: string) => any;

export interface Persona {
  persona: string;
  rule: string;
  /** The Customer Account API `customer` the fake answers for this persona's token. */
  customer: Record<string, any>;
  /** Opaque access tokens that also sign this persona in at the Customer Account fake (a test harness's own, e.g. "sh-old"). */
  tokens?: string[];
  /** The persona's Storefront side, for `password` sign-in: what the Storefront fake's customer operations answer from. */
  storefront?: StorefrontPart;
  /** The persona's tile-credit wallet (DEL-3532); none: a registered shop's new customer, an empty wallet. */
  tileCredit?: TileCreditPart;
}

/** What the tile-credit fake answers for a persona: the wallet's numbers, its ledger (newest first) and the cards it made. */
export interface TileCreditPart {
  balanceCents?: number;
  /** Default: `balanceCents`. */
  lifetimeEarnedCents?: number;
  lifetimeRedeemedCents?: number;
  expiringCents?: number;
  ledger?: TileCreditLedgerEntry[];
  giftCards?: TileCreditIssuedGiftCard[];
}

export interface StorefrontPart {
  /** The Storefront `customer` (not the Customer Account one). */
  customer: Record<string, any>;
  /** The password `customerAccessTokenCreate` accepts for `customer.email`; none: any password. */
  password?: string;
  /** Customer access tokens `customer(customerAccessToken:)` already knows (a restored session's). */
  tokens?: string[];
  /** The access tokens a mint (`create`) and a renew answer with; default `sdkMock-sf-token`. */
  mint?: { create?: string; renew?: string };
  /** How long a minted token lives, ms (default 30 days). */
  lifeMs?: number;
}

/** Every persona the base has. `shopper.new` names no pick, so its file is committed as is, not written by capture. */
const PERSONAS: Record<string, () => Persona> = {
  "shopper.new": () => require("../../../fixtures/personas/shopper.new.json"),
  // Decision 20: its `auction.winner` names the `inStock` pick by bare id, as the proxy writes it; hand-written, nothing checks the ids yet (ledger DEL-3533 #4).
  "shopper.winner": () => require("../../../fixtures/personas/shopper.winner.json"),
  // Names no pick: its wallet is tile-credit's alone, so the file is committed as is (DEL-3532).
  "shopper.withCredit": () => require("../../../fixtures/personas/shopper.withCredit.json"),
};

export function personaNames(): string[] {
  return Object.keys(PERSONAS);
}

/** The named persona; throws on a name with no file, so a typo can't fall through to signed out. */
export function persona(name: string): Persona {
  const load = PERSONAS[name];
  if (!load) throw new Error(`sdkMock: no persona "${name}" (have ${personaNames().join(", ")})`);
  return load();
}

const TOKEN_PREFIX = "sdkMock-persona:";

/** The opaque access token a persona's session carries; the Customer Account fake reads the persona back from it. */
export const personaToken = (name: string): string => `${TOKEN_PREFIX}${name}`;

export function personaOfToken(token: string | null | undefined): string | null {
  const bare = token?.replace(/^Bearer\s+/i, "") ?? "";
  return bare.startsWith(TOKEN_PREFIX) ? bare.slice(TOKEN_PREFIX.length) : null;
}

/** A day: the persona token's life, so a flow never reaches the SDK's refresh. */
const SESSION_MS = 24 * 60 * 60 * 1000;

/** The SDK's Shopify stored-token keys (sdk-shopify `SHOPIFY_SESSION_KEYS`) for a persona, `expiresAt` in epoch ms. */
export function sessionKeys(name: string, now: number): Record<string, string> {
  persona(name);
  return {
    "auth.token": personaToken(name),
    "auth.expiresAt": String(now + SESSION_MS),
  };
}

/** The preview's persona control (Test seams, `fixtureSession=<persona>`): `tile override --set fixtureSession=…`, or the
 *  `?fixtureSession=` query. Null: signed out. */
export function fixtureSession(overrides: { fixtureSession?: unknown } | undefined, search: string): string | null {
  const o = overrides?.fixtureSession;
  if (typeof o === "string" && o) return o;
  return /[?&]fixtureSession=([^&#]+)/.exec(search)?.[1] ?? null;
}
