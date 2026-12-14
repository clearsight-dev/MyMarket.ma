// sdkMock:fixture-code:7c41e9
// The cart-hold fake (workspace specs/fixture-layer.md decisions 6, 7 and 13, slice DEL-3531): the manager
// (`api.apptile.io/carthold`: hold length, cart ledger) and the reservation service (`apptile-cart-hold-rtdb-*.run.app`:
// claim, release) as one stateful service. Dispatch is by path, not host: the family spans two hosts. Reservations
// lapse on the one clock (`clock()`, so jest fake timers move them); the `expire` transition lapses them all at once
// (the `…/fixtures/cartHold/expire` control). The SDK declares no wire types, so the four shapes are declared here
// from its `dist/client.js` (v0.6.0) and pinned against the real service by `contract.test.ts`.
import type { RefusalReason } from "@tiledev/sdk-apptile-cart-hold";

import { clock } from "../clock";
import type { Fake } from "../index";
import { loadSnapshot } from "../storefront";

/** GET {managerUrl}/users/{appId} (client.js:149): the hold length in seconds, flat or under `data`. */
export type UsersReply = { expiresAt: number };
/** POST {reservationUrl}/claim and /release (client.js:182, :207). */
export type ClaimRequest = { variantId: string; quantity: number };
/** A claim's answer (client.js:188-200): `ok` true holds; false refuses, with what is still free. */
export type ClaimReply = { ok: true } | { ok: false; reason: RefusalReason; effectiveInventory: number };
export type ReleaseReply = { ok: true };
/** POST {managerUrl}/cart/update (client.js:254-267): one line of the dashboard's cart ledger. */
export type CartUpdateRequest = {
  updateType: "ADD" | "DECREASE" | "REMOVE";
  variantId: string;
  productId?: string;
  quantity: number;
  cartId: string;
  lineItemId?: string;
  userId: string;
  userMail: string;
  shop: string;
  countryCode: string;
  languageCode: string;
};
export type CartUpdateReply = { ok: true };

/** What a test or flow seeds over the snapshot: the hold length, and stock per variant (keyed by the gid's tail). */
export type CartHoldSeed = { holdSeconds?: number; stock?: Record<string, number> };

/** The hold length the fake answers when nothing seeds one (the harness's old stub answered the same). */
export const DEFAULT_HOLD_SECONDS = 300;

let snapshotStock: Map<string, number> | null = null;

/** Stock from the snapshot: a variant not for sale has none; one for sale with
 *  `quantityAvailable` above 0 has that many; one for sale at 0 or below (inventory not tracked, or overselling) is
 *  left untracked — always free — as is a variant the snapshot doesn't have. Read once: the snapshot is committed. */
function stockOfSnapshot(): Map<string, number> {
  if (!snapshotStock) {
    snapshotStock = new Map();
    for (const product of loadSnapshot().products as any[]) {
      for (const v of product.variants?.nodes ?? []) {
        const id = String(v.id).split("/").pop()!;
        if (!v.availableForSale) snapshotStock.set(id, 0);
        else if (typeof v.quantityAvailable === "number" && v.quantityAvailable > 0) snapshotStock.set(id, v.quantityAvailable);
      }
    }
  }
  return snapshotStock;
}

type Reservation = { id: number; variantId: string; quantity: number; until: number };
type LedgerLine = CartUpdateRequest & { id: number };

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export type CartHoldFake = Fake & {
  /** What the fake holds now, for tests: live reservations and the cart ledger. */
  state(): { reservations: Reservation[]; ledger: LedgerLine[] };
};

export function cartHoldFake(onMiss: (family: string, req: Request) => never): CartHoldFake {
  let holdSeconds = DEFAULT_HOLD_SECONDS;
  let stock = new Map<string, number>();
  let reservations: Reservation[] = [];
  let ledger: LedgerLine[] = [];
  let nextId = 1;

  /** Reservations whose hold ran out on the clock are gone, as the service's sweep drops them. */
  const live = (): Reservation[] => (reservations = reservations.filter((r) => r.until > clock()));
  const heldOf = (variantId: string) => live().reduce((n, r) => (r.variantId === variantId ? n + r.quantity : n), 0);

  const claim = (body: ClaimRequest): Response => {
    const variantId = String(body.variantId);
    const total = stock.has(variantId) ? stock.get(variantId) : stockOfSnapshot().get(variantId);
    if (total !== undefined) {
      const free = Math.max(0, total - heldOf(body.variantId));
      if (body.quantity > free) return json({ ok: false, reason: "SOLD_OUT", effectiveInventory: free } satisfies ClaimReply, 409);
    }
    reservations.push({ id: nextId++, variantId: body.variantId, quantity: body.quantity, until: clock() + holdSeconds * 1000 });
    return json({ ok: true } satisfies ClaimReply);
  };

  const release = (body: ClaimRequest): Response => {
    let left = body.quantity;
    for (const r of live()) {
      if (r.variantId !== body.variantId || left <= 0) continue;
      const taken = Math.min(r.quantity, left);
      r.quantity -= taken;
      left -= taken;
    }
    reservations = reservations.filter((r) => r.quantity > 0);
    return json({ ok: true } satisfies ReleaseReply);
  };

  return {
    reset(): void {
      holdSeconds = DEFAULT_HOLD_SECONDS;
      stock = new Map();
      reservations = [];
      ledger = [];
      nextId = 1;
    },
    seed(snapshot: unknown): void {
      const seed = (snapshot ?? {}) as CartHoldSeed;
      if (seed.holdSeconds !== undefined) holdSeconds = seed.holdSeconds;
      for (const [variantId, n] of Object.entries(seed.stock ?? {})) stock.set(variantId, n);
    },
    transition(name: string): void {
      if (name !== "expire") throw new TypeError(`sdkMock: cartHold has no transition "${name}"`);
      reservations = [];
    },
    state() {
      return { reservations: live().map((r) => ({ ...r })), ledger: ledger.map((l) => ({ ...l })) };
    },
    async handle(req: Request): Promise<Response> {
      const path = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]+([^?#]*)/i.exec(req.url)?.[1] ?? "";
      const method = req.method.toUpperCase();
      if (method === "GET" && /\/users\/[^/]+$/.test(path)) return json({ expiresAt: holdSeconds } satisfies UsersReply);
      const at = method === "POST" ? (["/claim", "/release", "/cart/update"] as const).find((p) => path.endsWith(p)) : undefined;
      if (!at) return onMiss("cartHold", req);
      let body: any;
      try {
        body = JSON.parse(await req.text());
      } catch {
        return json({ error: "body is not JSON" }, 400);
      }
      if (at === "/claim") return claim(body as ClaimRequest);
      if (at === "/release") return release(body as ClaimRequest);
      ledger.push({ ...(body as CartUpdateRequest), id: nextId++ });
      return json({ ok: true } satisfies CartUpdateReply);
    },
  };
}
