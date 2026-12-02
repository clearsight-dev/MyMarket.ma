/**
 * The comment room's second pipeline: live data that isn't chat (hearts, add-to-bag activity, the
 * viewer count). It rides the same WebSocket as the comments but never touches the comment list or its
 * sequence. Protocol: apptile-live-selling `docs/PRE_RECORDED_LIVE.md` §9. Pure; the web widget's
 * `liveData` (apptile-live-web), so a phone and a storefront send and read the same frames.
 */

/** Someone put a product in their bag, as the room reports it. */
export interface ActivityItem {
  id: string;
  kind: "cart_add";
  /** The sender's room id: `v:<viewer id>` for a viewer. */
  uid: string;
  /** The sender's full chat name. */
  name: string;
  product_id: string;
  product_name: string;
  variant_label?: string;
  /** When the room took it, server ms. */
  ts: number;
}

/** What this phone tells the room after an add to the cart lands. */
export interface CartActivity {
  product_id: string;
  product_name: string;
  variant_label?: string;
}

export const MAX_HEARTS_PER_MESSAGE = 20;
export const HEART_FLUSH_MS = 500;
/** Hearts drawn for one frame from the room; more would be a blob. */
export const MAX_HEARTS_PER_BURST = 10;
/** The room keeps 50. */
const MAX_ACTIVITY_KEPT = 50;
const MAX_PRODUCT_NAME = 120;
const MAX_VARIANT_LABEL = 60;
const MAX_PRODUCT_ID = 64;

/** A heart message's count, 0 to 20. */
export const clampHeartCount = (count: number): number =>
  Math.max(0, Math.min(MAX_HEARTS_PER_MESSAGE, Math.floor(Number.isFinite(count) ? count : 0)));

/** Hearts to draw for a frame from the room. */
export const heartsToAnimate = (count: number): number =>
  Math.max(0, Math.min(MAX_HEARTS_PER_BURST, Math.floor(Number.isFinite(count) ? count : 0)));

/** This phone's own item: it already showed its own add. */
export const isOwnActivity = (item: Pick<ActivityItem, "uid">, viewerId: string): boolean => item.uid === `v:${viewerId}`;

/** What the room is told, trimmed to what it accepts; null when there is nothing to tell. */
export function cartActivityPayload(activity: CartActivity): CartActivity | null {
  const product_id = String(activity.product_id || "").slice(0, MAX_PRODUCT_ID);
  const product_name = String(activity.product_name || "").trim().slice(0, MAX_PRODUCT_NAME);
  if (!product_id || !product_name) return null;
  const variant_label = activity.variant_label?.trim().slice(0, MAX_VARIANT_LABEL);
  return variant_label ? { product_id, product_name, variant_label } : { product_id, product_name };
}

/** A variant's label for the room: none for a product's only variant ("Default Title"). */
export function variantLabelOf(title: string | null | undefined): string | undefined {
  const label = title?.trim();
  return label && label.toLowerCase() !== "default title" ? label : undefined;
}

function isActivityItem(value: unknown): value is ActivityItem {
  const item = value as ActivityItem | null;
  return (
    !!item &&
    item.kind === "cart_add" &&
    typeof item.id === "string" &&
    typeof item.uid === "string" &&
    typeof item.product_name === "string" &&
    typeof item.ts === "number"
  );
}

/**
 * Received items added to the list (or in place of it, for `hello`): cart adds only, not this phone's
 * own, no repeats, oldest first.
 */
export function mergeActivity(prev: ActivityItem[], incoming: unknown, viewerId: string, replace: boolean): ActivityItem[] {
  const fresh = (Array.isArray(incoming) ? incoming : []).filter(
    (item): item is ActivityItem => isActivityItem(item) && !isOwnActivity(item, viewerId)
  );
  if (!replace && fresh.length === 0) return prev;
  const base = replace ? [] : prev;
  const seen = new Set(base.map((item) => item.id));
  const merged = [...base];
  for (const item of fresh) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  merged.sort((a, b) => a.ts - b.ts);
  return merged.slice(-MAX_ACTIVITY_KEPT);
}

export interface HeartBatcher {
  /** Counts taps; they go out with the next message. */
  tap: (count?: number) => void;
  dispose: () => void;
}

export interface HeartBatcherOptions {
  intervalMs?: number;
  now?: () => number;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
}

/**
 * Sends heart taps at most every 500 ms, 1 to 20 a message; taps past 20 go in the next one. The first
 * tap goes at once.
 */
export function createHeartBatcher(send: (count: number) => void, options: HeartBatcherOptions = {}): HeartBatcher {
  const intervalMs = options.intervalMs ?? HEART_FLUSH_MS;
  const now = options.now ?? Date.now;
  const setTimer = options.setTimer ?? ((run, ms) => setTimeout(run, ms));
  const clearTimer = options.clearTimer ?? ((timer) => clearTimeout(timer as ReturnType<typeof setTimeout>));
  let pending = 0;
  let lastSentAt = -Infinity;
  let timer: unknown = null;

  const flush = (): void => {
    timer = null;
    if (pending <= 0) return;
    const count = Math.min(pending, MAX_HEARTS_PER_MESSAGE);
    pending -= count;
    lastSentAt = now();
    send(count);
    if (pending > 0) schedule();
  };

  const schedule = (): void => {
    if (timer !== null) return;
    timer = setTimer(flush, Math.max(0, lastSentAt + intervalMs - now()));
  };

  return {
    tap: (count = 1) => {
      if (!(count > 0)) return;
      pending += Math.floor(count);
      schedule();
    },
    dispose: () => {
      if (timer !== null) clearTimer(timer);
      timer = null;
      pending = 0;
    },
  };
}
