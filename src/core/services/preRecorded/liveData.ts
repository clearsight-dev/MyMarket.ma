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

/**
 * A reaction the shopper can send (the reaction button's `LiveReactionChoice`): its slot id, its emoji
 * (empty for one that is only a picture) and its picture.
 */
export interface ReactionChoice {
  id: string;
  emoji?: string;
  reactionUrl: string;
}

/** Reactions by key (a reaction's emoji, or its slot id: `reactionKeyOf`): how many of each. */
export type ReactionCounts = Record<string, number>;

/** Which reactions a `live` frame's hearts were, from a room that says. */
export interface RoomReactions {
  /** Others' since the last frame (this phone's own aren't in it). */
  counts: ReactionCounts;
  /** The room's running totals. */
  totals: ReactionCounts;
}

export const MAX_HEARTS_PER_MESSAGE = 20;
export const HEART_FLUSH_MS = 500;
/** Hearts drawn for one frame from the room; more would be a blob. */
export const MAX_HEARTS_PER_BURST = 10;
/** Different reactions in one heart message, as the room takes them. */
export const MAX_REACTION_KEYS = 8;
/** A reaction's key, in UTF-16 units (JavaScript's `length`, as the room counts it). */
export const MAX_REACTION_KEY_LENGTH = 16;
/** The key of a tap when the tray offers nothing at all: the heart every tap was before. */
const DEFAULT_REACTION_KEY = "❤️";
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

/** A count as a whole number, 0 for anything else. */
const wholeCount = (count: number): number => Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));

const isReactionKey = (key: unknown): key is string =>
  typeof key === "string" && key.length > 0 && key.length <= MAX_REACTION_KEY_LENGTH;

/**
 * What the room is told a reaction is: its emoji, or, for one with no emoji or one too long to be a key
 * (a word or two in the emoji's place), its slot id (`reaction3`). The same on every phone with the same
 * tray, so another phone draws it in the same picture.
 */
export function reactionKeyOf(choice: ReactionChoice): string {
  const emoji = choice.emoji?.trim() ?? "";
  if (isReactionKey(emoji)) return emoji;
  return choice.id.slice(0, MAX_REACTION_KEY_LENGTH) || DEFAULT_REACTION_KEY;
}

/**
 * The key of a tap on the reaction with this picture (the tray hands over the picture): the first
 * reaction with it; for one not offered, the first reaction's, as every tap was a heart before.
 */
export function reactionKeyForUrl(choices: readonly ReactionChoice[], reactionUrl: string): string {
  const choice = choices.find((each) => each.reactionUrl === reactionUrl) ?? choices[0];
  return choice ? reactionKeyOf(choice) : DEFAULT_REACTION_KEY;
}

/** Emoji compared without the variation selector: the web may send ❤ where this app sends ❤️. */
const bareEmoji = (key: string) => key.replace(/️/g, "");

/** Whole numbers of at least `least` by key, or null when it isn't a map. */
function countsOf(raw: unknown, least: number): ReactionCounts | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).flatMap(([key, value]) =>
      key && typeof value === "number" && Number.isFinite(value) && Math.floor(value) >= least ? [[key, Math.floor(value)]] : []
    )
  );
}

/** A `live` frame's `reactions`, read; null from a room that doesn't say which reactions (or says it wrong). */
export function roomReactionsOf(raw: unknown): RoomReactions | null {
  const counts = countsOf((raw as { counts?: unknown } | null)?.counts, 1);
  if (!counts) return null;
  return { counts, totals: countsOf((raw as { totals?: unknown }).totals, 0) ?? {} };
}

/**
 * A heart message, trimmed to what the room takes: with `reactions`, up to 8 of them, 1 to 20 in all,
 * and `count` their sum; without (or with none the room would take), `count` alone, 1 to 20. Null when
 * there is nothing to send.
 */
export function heartPayload(count: number, reactions?: ReactionCounts): { count: number; reactions?: ReactionCounts } | null {
  const kept: [string, number][] = [];
  let sum = 0;
  for (const [key, value] of Object.entries(reactions ?? {})) {
    if (kept.length >= MAX_REACTION_KEYS || sum >= MAX_HEARTS_PER_MESSAGE) break;
    const taken = Math.min(clampHeartCount(value), MAX_HEARTS_PER_MESSAGE - sum);
    if (!isReactionKey(key) || taken < 1) continue;
    kept.push([key, taken]);
    sum += taken;
  }
  // `fromEntries`, not assignment: a key of "__proto__" stays a key.
  if (kept.length) return { count: sum, reactions: Object.fromEntries(kept) };
  const clamped = clampHeartCount(count);
  return clamped >= 1 ? { count: clamped } : null;
}

/**
 * Shares `budget` out among counts that come to more than it: one each first (the biggest first), so
 * every kind shows while there's room, then the rest by how many each had beyond that one.
 */
function shareOut(counts: number[], budget: number): number[] {
  if (counts.reduce((sum, count) => sum + count, 0) <= budget) return counts;
  const shares = counts.map(() => 0);
  let left = budget;
  const biggestFirst = counts.map((_, index) => index).sort((a, b) => counts[b] - counts[a]);
  for (const index of biggestFirst) {
    if (left === 0) break;
    shares[index] = 1;
    left -= 1;
  }
  const beyond = counts.map((count, index) => (shares[index] ? count - 1 : 0));
  const beyondSum = beyond.reduce((sum, count) => sum + count, 0);
  if (left === 0 || beyondSum === 0) return shares;
  const exact = beyond.map((count) => (count * left) / beyondSum);
  exact.forEach((value, index) => (shares[index] += Math.floor(value)));
  left -= exact.reduce((sum, value) => sum + Math.floor(value), 0);
  // What rounding down left over goes to the largest remainders.
  const byRemainder = exact.map((_, index) => index).sort((a, b) => (exact[b] % 1) - (exact[a] % 1));
  for (const index of byRemainder.slice(0, left)) shares[index] += 1;
  return shares;
}

/**
 * Others' reactions in a frame from the room, as the pictures to draw, mixed: each reaction the room
 * names in its own picture (one this tray doesn't offer, in the first reaction's), and hearts it doesn't
 * name (all of a frame's, from a room that names none; an older app's, from one that does) in the first
 * reaction's, as all were before. At most 10 a frame, as `heartsToAnimate`.
 */
export function reactionsToDraw(choices: readonly ReactionChoice[], count: number, counts?: ReactionCounts | null): string[] {
  const fallbackUrl = choices[0]?.reactionUrl;
  if (!fallbackUrl) return [];
  const urlByKey = new Map<string, string>();
  for (const choice of choices) {
    const key = reactionKeyOf(choice);
    for (const each of [key, bareEmoji(key)]) if (!urlByKey.has(each)) urlByKey.set(each, choice.reactionUrl);
  }
  const byUrl = new Map<string, number>();
  const add = (url: string, n: number) => {
    if (n >= 1) byUrl.set(url, (byUrl.get(url) ?? 0) + n);
  };
  let named = 0;
  for (const [key, value] of Object.entries(counts ?? {})) {
    const n = wholeCount(value);
    named += n;
    add(urlByKey.get(key) ?? urlByKey.get(bareEmoji(key)) ?? fallbackUrl, n);
  }
  add(fallbackUrl, wholeCount(count) - named);

  const urls = [...byUrl.keys()];
  const shares = shareOut([...byUrl.values()], MAX_HEARTS_PER_BURST);
  const total = shares.reduce((sum, share) => sum + share, 0);
  // Round by round, one of each, so a frame's reactions rise mixed rather than in blocks.
  const drawn: string[] = [];
  for (let round = 0; drawn.length < total; round += 1) {
    urls.forEach((url, index) => {
      if (shares[index] > round) drawn.push(url);
    });
  }
  return drawn;
}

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
  /** Counts taps on one reaction (its key: `reactionKeyOf`); they go out with the next message. */
  tap: (key: string, count?: number) => void;
  dispose: () => void;
}

export interface HeartBatcherOptions {
  intervalMs?: number;
  now?: () => number;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
}

/**
 * Sends heart taps at most every 500 ms, 1 to 20 a message, with how many of each reaction they were
 * (`reactions`, up to 8 reactions; `count` is their sum); taps past that go in the next one. The first
 * tap goes at once.
 */
export function createHeartBatcher(
  send: (count: number, reactions: ReactionCounts) => void,
  options: HeartBatcherOptions = {}
): HeartBatcher {
  const intervalMs = options.intervalMs ?? HEART_FLUSH_MS;
  const now = options.now ?? Date.now;
  const setTimer = options.setTimer ?? ((run, ms) => setTimeout(run, ms));
  const clearTimer = options.clearTimer ?? ((timer) => clearTimeout(timer as ReturnType<typeof setTimeout>));
  /** Taps waiting, by reaction, in the order each was first tapped. */
  const pending = new Map<string, number>();
  let lastSentAt = -Infinity;
  let timer: unknown = null;

  const flush = (): void => {
    timer = null;
    if (pending.size === 0) return;
    const taken: [string, number][] = [];
    let count = 0;
    for (const [key, waiting] of pending) {
      if (count >= MAX_HEARTS_PER_MESSAGE || taken.length >= MAX_REACTION_KEYS) break;
      const take = Math.min(waiting, MAX_HEARTS_PER_MESSAGE - count);
      taken.push([key, take]);
      count += take;
      if (take === waiting) pending.delete(key);
      else pending.set(key, waiting - take);
    }
    lastSentAt = now();
    send(count, Object.fromEntries(taken));
    if (pending.size > 0) schedule();
  };

  const schedule = (): void => {
    if (timer !== null) return;
    timer = setTimer(flush, Math.max(0, lastSentAt + intervalMs - now()));
  };

  return {
    tap: (key, count = 1) => {
      const taps = wholeCount(count);
      if (taps < 1 || !key) return;
      pending.set(key, (pending.get(key) ?? 0) + taps);
      schedule();
    },
    dispose: () => {
      if (timer !== null) clearTimer(timer);
      timer = null;
      pending.clear();
    },
  };
}
