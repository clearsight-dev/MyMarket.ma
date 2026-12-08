import { liveSelling } from "@tiledev/sdk-apptile-live-selling";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/**
 * This phone's Remind me on each upcoming show, shared by every screen that draws one (Home's strip, the
 * show's own page), so a Remind me on one shows as set on the other.
 *
 * Subscribed: the show's count went up by one (sdk-apptile-live-selling's `countReminder`) and the button
 * shows a tick. Tapping it again unsubscribes: the count comes down by one (`uncountReminder`) and the
 * button reads Remind me again. Unsubscribing only moves the count. The go-live push is the store's, sent to
 * every phone with notifications on, so it still reaches this one.
 *
 * What a phone remembers lives in the SDK's storage (`isReminded`); this module only keeps it in memory for
 * the screens, with the count the server answered last, by show.
 */

interface ReminderState {
  /** True: subscribed. Absent: not read yet. */
  reminded: Map<string, boolean>;
  /** The count the server answered after this phone's last tap, by show, and when. */
  counts: Map<string, { count: number; at: number }>;
}

let state: ReminderState = { reminded: new Map(), counts: new Map() };
const listeners = new Set<() => void>();
const reading = new Set<string>();
/**
 * Each show's requests, one after another: a Remove reminder tapped while its Remind me is still counting
 * waits for the count, so the phone's record (which `uncountReminder` checks) is written first.
 */
const queues = new Map<string, Promise<unknown>>();

function update(change: (next: ReminderState) => void) {
  const next = { reminded: new Map(state.reminded), counts: new Map(state.counts) };
  change(next);
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getState = () => state;

/** Runs `request` after the show's earlier ones; `isLatest()` says whether a newer tap is queued behind it. */
function queue<T>(streamingId: string, request: (isLatest: () => boolean) => Promise<T>): Promise<T> {
  const before = queues.get(streamingId) ?? Promise.resolve();
  const run: Promise<T> = before.catch(() => undefined).then(() => request(() => queues.get(streamingId) === run));
  queues.set(streamingId, run);
  void run
    .catch(() => undefined)
    .then(() => {
      if (queues.get(streamingId) === run) queues.delete(streamingId);
    });
  return run;
}

/** Reads what this phone remembers for the shows not read yet. A tap made meanwhile stands. */
async function readReminded(ids: string[]) {
  const unread = ids.filter((id) => id && !state.reminded.has(id) && !reading.has(id));
  if (unread.length === 0) return;
  unread.forEach((id) => reading.add(id));
  const answers = await Promise.all(unread.map(async (id) => [id, await liveSelling.streams.isReminded(id).catch(() => false)] as const));
  unread.forEach((id) => reading.delete(id));
  update((next) => answers.forEach(([id, on]) => !next.reminded.has(id) && next.reminded.set(id, on === true)));
}

/** After a request that changed nothing, the phone's own record decides what the button shows. */
async function resync(id: string) {
  const on = await liveSelling.streams.isReminded(id).catch(() => false);
  update((next) => next.reminded.set(id, on === true));
}

/**
 * Subscribe: the button shows the tick at once, then the count goes up. A request that didn't count
 * (already counted on this phone, the show isn't scheduled any more, or it failed) leaves the phone's own
 * record to decide, unless a newer tap is waiting behind it.
 */
export async function remindShow(streamingId: string): Promise<number | null> {
  if (!streamingId) return null;
  update((next) => next.reminded.set(streamingId, true));
  return queue(streamingId, async (isLatest) => {
    const count = await liveSelling.streams.countReminder(streamingId).catch(() => null);
    if (typeof count === "number") update((next) => next.counts.set(streamingId, { count, at: Date.now() }));
    else if (isLatest()) await resync(streamingId);
    return count;
  });
}

/**
 * Unsubscribe: the button reads Remind me again at once, then the count comes down. A request that didn't
 * take one back leaves the phone's own record to decide (a failed one: still subscribed), unless a newer tap
 * is waiting behind it.
 */
export async function unremindShow(streamingId: string): Promise<number | null> {
  if (!streamingId) return null;
  update((next) => next.reminded.set(streamingId, false));
  return queue(streamingId, async (isLatest) => {
    const count = await liveSelling.streams.uncountReminder(streamingId).catch(() => null);
    if (typeof count === "number") update((next) => next.counts.set(streamingId, { count, at: Date.now() }));
    else if (isLatest()) await resync(streamingId);
    return count;
  });
}

/** For tests: forget everything. */
export function resetShowReminders() {
  reading.clear();
  queues.clear();
  update((next) => {
    next.reminded.clear();
    next.counts.clear();
  });
}

/**
 * The Remind me state of these shows: which this phone is subscribed to, and the count the server answered
 * after a tap on this screen (in place of the count the show was read with). A screen opened later reads the
 * show afresh, so it starts from that read, with other shoppers' taps in it.
 */
export function useShowReminders(streamingIds: (string | null | undefined)[]) {
  const current = useSyncExternalStore(subscribe, getState, getState);
  const [openedAt] = useState(() => Date.now());
  const key = streamingIds.filter(Boolean).join(",");
  useEffect(() => {
    if (key) void readReminded(key.split(","));
  }, [key]);
  const isReminded = useCallback((id: string | null | undefined) => (id ? current.reminded.get(id) === true : false), [current]);
  const countOf = useCallback(
    (id: string | null | undefined) => {
      const answered = id ? current.counts.get(id) : undefined;
      return answered && answered.at >= openedAt ? answered.count : undefined;
    },
    [current, openedAt],
  );
  const remindedIds = streamingIds.filter((id): id is string => !!id && current.reminded.get(id) === true);
  return { isReminded, countOf, remindedIds, remind: remindShow, unremind: unremindShow };
}

/** The toast once unsubscribed, when the PM has published no words. */
export const DEFAULT_UNSUBSCRIBED_MESSAGE = "Reminder removed";

/** The toast's words: the PM's when published (not blank), else the default. */
export function unsubscribedWords(published: unknown): string {
  return typeof published === "string" && published.trim() ? published : DEFAULT_UNSUBSCRIBED_MESSAGE;
}
