// sdkMock:fixture-code:7c41e9
// The tile-credit fake (workspace specs/fixture-layer.md decisions 6, 13 and 16, slice DEL-3532): the store-credit wallet
// service's public API, one wallet per signed-in persona. The shapes are the SDK's own declared types (`TileCredit*`, from
// `@tiledev/sdk-shopify`), so tier 0's typecheck holds the fake to them; the refusals follow the service's order of checks
// (workspace specs/extracted/store-credit.md, "Order of checks"). The shop registry is the real service's alone: any shop
// header is a registered shop here (an unknown shop's 401 is SC-32, `real` only). Pinned against the real service by
// `contract.test.ts`.
import type {
  TileCreditIssuedGiftCard,
  TileCreditLedgerEntry,
  TileCreditLedgerPage,
  TileCreditPublicConfig,
  TileCreditRedeemInput,
  TileCreditRedeemResult,
  TileCreditWallet,
} from "@tiledev/sdk-shopify";
import appJson from "../../../../app.json";

import { clock } from "../clock";
import type { Fake } from "../index";
import { persona as personaNamed, personaOfToken, type Persona, type TileCreditPart } from "../personas";

/** What a test seeds as the snapshot argument: the app's redemption rules. */
export type TileCreditSeed = { config?: Partial<TileCreditPublicConfig> };

/** The service's defaults for an app that set none (`tc src/shared/rtdb.ts` "redemptionMinCents: 1"). */
export const DEFAULT_CONFIG: TileCreditPublicConfig = { currency: "USD", redemptionMinCents: 1, redemptionMaxCents: null };

/** The service's page default and cap on `/public/me/ledger` (store-credit spec, "limit default 50, cap 200"); the SDK's screens ask for 25. */
const PAGE_CAP = 200;
const DEFAULT_LIMIT = 50;

const APP_ID = String((appJson.expo.extra as { apptile?: { appId?: string } }).apptile?.appId ?? "");

export type Account = {
  customer: TileCreditWallet["customer"];
  wallet: Omit<TileCreditWallet, "appId" | "customer">;
  /** Newest first, as the service pages them. */
  ledger: TileCreditLedgerEntry[];
  giftCards: TileCreditIssuedGiftCard[];
};

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const refuse = (status: number, message: string, details?: Record<string, unknown>): Response =>
  json({ error: status === 401 ? "unauthorized" : "error", message, ...(details ? { details } : {}) }, status);

function accountOf(p: Persona): Account {
  const part: TileCreditPart = p.tileCredit ?? {};
  const c = p.customer ?? {};
  return {
    customer: {
      shopifyCustomerGid: String(c.id ?? ""),
      email: c.emailAddress?.emailAddress ?? c.email ?? null,
      firstName: c.firstName ?? null,
      lastName: c.lastName ?? null,
    },
    wallet: {
      balanceCents: part.balanceCents ?? 0,
      lifetimeEarnedCents: part.lifetimeEarnedCents ?? part.balanceCents ?? 0,
      lifetimeRedeemedCents: part.lifetimeRedeemedCents ?? 0,
      expiringCents: part.expiringCents ?? 0,
    },
    ledger: JSON.parse(JSON.stringify(part.ledger ?? [])),
    giftCards: JSON.parse(JSON.stringify(part.giftCards ?? [])),
  };
}

export type TileCreditFake = Fake & {
  /** A persona's wallet as this run changed it, for tests. */
  state(name: string): Account | null;
};

export function tileCreditFake(onMiss: (family: string, req: Request) => never): TileCreditFake {
  let config: TileCreditPublicConfig = { ...DEFAULT_CONFIG };
  /** Personas seeded beyond the app's own files (a harness's), by name. */
  const seeded = new Map<string, Persona>();
  /** Each persona's account as this run changed it, by name. */
  const accounts = new Map<string, Account>();
  /** Redeem answers by persona and idempotency key: a retry gets the same card, `duplicate: true`. */
  const redeemed = new Map<string, TileCreditRedeemResult>();
  let nextCard = 1;

  const account = (name: string): Account | null => {
    if (!accounts.has(name)) {
      let p: Persona | undefined = seeded.get(name);
      if (!p) {
        try {
          p = personaNamed(name);
        } catch {
          return null;
        }
      }
      accounts.set(name, accountOf(p));
    }
    return accounts.get(name)!;
  };

  /** A token signs in the persona that names it: a seeded persona's Customer Account or Storefront tokens, else the persona token. */
  const nameOf = (token: string): string | null => {
    for (const p of seeded.values()) {
      const known = [...(p.tokens ?? []), ...(p.storefront?.tokens ?? []), p.storefront?.mint?.create, p.storefront?.mint?.renew];
      if (known.includes(token)) return p.persona;
    }
    return personaOfToken(token);
  };

  function redeem(name: string, acc: Account, input: TileCreditRedeemInput): Response {
    const amountCents = Math.floor(Number(input.amountCents));
    if (!Number.isFinite(amountCents) || amountCents <= 0) return refuse(400, "amountCents must be a positive integer");
    const key = `${name}|${input.idempotencyKey ?? ""}`;
    const earlier = input.idempotencyKey ? redeemed.get(key) : undefined;
    if (earlier) return json({ ...earlier, duplicate: true });
    if (amountCents < config.redemptionMinCents || (config.redemptionMaxCents !== null && amountCents > config.redemptionMaxCents)) {
      return refuse(400, `Amount must be between ${config.redemptionMinCents} and ${config.redemptionMaxCents ?? "your balance"} cents`, {
        min: config.redemptionMinCents,
        max: config.redemptionMaxCents,
      });
    }
    // Reserve-at-mint (store-credit spec V7): the wallet is not debited here (an order's spend debits it), and the one active
    // card is disabled and re-minted, so the spendable amount is always the full balance.
    if (amountCents > acc.wallet.balanceCents) return refuse(402, "Insufficient tile credit balance");
    const n = nextCard++;
    const createdAt = new Date(clock()).toISOString();
    const code = `FIXTURE${String(n).padStart(9, "0")}`;
    const giftCardGid = `gid://shopify/GiftCard/${9000000000000200 + n}`;
    const ledgerEntryId = `fixture-reserve-${n}`;
    for (const card of acc.giftCards) if (card.status === "active") card.status = "disabled";
    acc.giftCards.unshift({
      id: `fixture-card-${n}`,
      shopifyGiftCardGid: giftCardGid,
      last4: code.slice(-4),
      initialAmountCents: amountCents,
      currencyCode: config.currency,
      createdAt,
      expiresAt: null,
      status: "active",
      ledgerEntryId,
      redemptionAmountCents: amountCents,
    });
    const result: TileCreditRedeemResult = {
      giftCardGid,
      code,
      last4: code.slice(-4),
      amountCents,
      currencyCode: config.currency,
      expiresOn: null,
      ledgerEntryId,
      duplicate: false,
      balanceCents: acc.wallet.balanceCents,
    };
    if (input.idempotencyKey) redeemed.set(key, result);
    return json(result, 201);
  }

  /** One page of the ledger, newest first; `before` is the last entry id of the previous page. */
  function page(acc: Account, search: URLSearchParams): TileCreditLedgerPage {
    const asked = Number(search.get("limit") ?? DEFAULT_LIMIT);
    const limit = Math.min(Math.max(Number.isFinite(asked) && asked > 0 ? Math.floor(asked) : DEFAULT_LIMIT, 1), PAGE_CAP);
    const before = search.get("before");
    const at = before ? acc.ledger.findIndex((e) => e.id === before) : -1;
    if (before && at < 0) return { entries: [], nextCursor: null };
    const from = at + 1;
    const entries = acc.ledger.slice(from, from + limit);
    return { entries, nextCursor: from + limit < acc.ledger.length ? entries[entries.length - 1].id : null };
  }

  return {
    reset(): void {
      config = { ...DEFAULT_CONFIG };
      seeded.clear();
      accounts.clear();
      redeemed.clear();
      nextCard = 1;
    },
    seed(snapshot: unknown, p?: unknown): void {
      const s = snapshot as TileCreditSeed | undefined;
      if (s?.config) config = { ...config, ...s.config };
      if (!p) return;
      // Seeding a persona again replaces it, the wallet this run changed included.
      seeded.set((p as Persona).persona, p as Persona);
      accounts.delete((p as Persona).persona);
    },
    state(name: string): Account | null {
      return accounts.get(name) ?? null;
    },
    async handle(req: Request): Promise<Response> {
      const url = new URL(req.url);
      const path = url.pathname.replace(/\/+$/, "");
      const read = req.method === "GET" && ["/public/config", "/public/me", "/public/me/ledger", "/public/me/gift-cards"].includes(path);
      if (!read && !(req.method === "POST" && path === "/public/me/redeem")) return onMiss("tileCredit", req);
      if (!req.headers.get("x-shopify-shop-domain")) return refuse(400, "Missing x-shopify-shop-domain header");
      if (path === "/public/config") return json(config);
      const m = /^Customer\s+(\S+)$/.exec(req.headers.get("authorization") ?? "");
      if (!m) return refuse(401, "Expected Authorization: Customer <accessToken>");
      const name = nameOf(m[1]);
      const acc = name ? account(name) : null;
      if (!name || !acc) return refuse(401, "Invalid or expired customer access token");
      if (path === "/public/me") {
        const wallet: TileCreditWallet = { appId: APP_ID, customer: acc.customer, ...acc.wallet };
        return json({ ok: true, ...wallet });
      }
      if (path === "/public/me/ledger") return json(page(acc, url.searchParams));
      if (path === "/public/me/gift-cards") return json({ giftCards: acc.giftCards });
      let input: TileCreditRedeemInput;
      try {
        input = JSON.parse(await req.text());
      } catch {
        return refuse(400, "Invalid JSON body");
      }
      return redeem(name, acc, input);
    },
  };
}
