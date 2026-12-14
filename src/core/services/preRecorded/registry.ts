/**
 * What the app knows about pre-recorded shows, outside any one screen.
 *
 * - **Which shows are pre-recorded** (`checkShow`, `knownShow`): read once per show and kept, so the Live
 *   screen knows which player a show needs before it joins anything, and the Live tab's and Home's cards
 *   know not to wait for a Zego picture that will never come. A show's mode doesn't change; its record
 *   (the times, the schedule) is read again when older than `maxAgeMs`.
 * - **The room this phone is watching** (`setWatchedRoom`): the variant page tells it about an add that
 *   landed (`announcePreRecordedAdd`), as it tells a Zego show's room through the SDK.
 */
import type { AddedFromShow } from "@tiledev/sdk-analytics-core";

import { readPreRecordedShow } from "./api";
import { variantLabelOf, type CartActivity } from "./liveData";
import { bareProductId } from "./schedule";
import type { PreRecordedShow } from "./show";

type Known = { show: PreRecordedShow | null; readAt: number };

const known = new Map<string, Known>();
const reading = new Map<string, Promise<PreRecordedShow | null>>();
const listeners = new Set<() => void>();

/** The show as last read: undefined when never read, null when it isn't a pre-recorded show. */
export function knownShow(streamingId: string): PreRecordedShow | null | undefined {
  return known.get(streamingId)?.show;
}

/** Called whenever a show is read; returns the unsubscribe. */
export function onShowsRead(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The show, read now unless one read within `maxAgeMs` is kept (a show that isn't pre-recorded is
 * never read again: its mode doesn't change). Concurrent calls share one read. Throws when the read
 * fails and nothing is known.
 */
export async function checkShow(streamingId: string, maxAgeMs = 60_000): Promise<PreRecordedShow | null> {
  const kept = known.get(streamingId);
  if (kept && (kept.show === null || Date.now() - kept.readAt < maxAgeMs)) return kept.show;
  const pending = reading.get(streamingId);
  if (pending) return pending;
  const read = readPreRecordedShow(streamingId)
    .then((show) => {
      known.set(streamingId, { show, readAt: Date.now() });
      listeners.forEach((listener) => listener());
      return show;
    })
    .catch((error: unknown) => {
      if (kept) return kept.show;
      throw error;
    })
    .finally(() => reading.delete(streamingId));
  reading.set(streamingId, read);
  return read;
}

/** For tests: forget every show and room. */
export function resetPreRecordedRegistry(): void {
  known.clear();
  reading.clear();
  listeners.clear();
  watched = null;
}

// ─── The room this phone is watching ──────────────────────────────────────────────────────────────

type WatchedRoom = { streamingId: string; announce: (activity: CartActivity) => void };
let watched: WatchedRoom | null = null;

/** The Live screen's room while it shows a pre-recorded show; returns the release. */
export function setWatchedRoom(room: WatchedRoom): () => void {
  watched = room;
  return () => {
    if (watched === room) watched = null;
  };
}

/** What a landed add tells the room: the product's bare id, its title and the variant's label. */
export function cartActivityOf(
  product: { id: string; title: string },
  variant: { title?: string | null } | null | undefined
): CartActivity {
  const label = variantLabelOf(variant?.title);
  return {
    product_id: bareProductId(product.id),
    product_name: product.title,
    ...(label ? { variant_label: label } : {}),
  };
}

/**
 * An add that landed with a live show's credit: told to that show's comment room when it is the
 * pre-recorded show this phone is watching, so every viewer sees "Jane Doe added …". Anything else is
 * the SDK's to announce (a Zego show's room), and nothing happens here.
 */
export function announcePreRecordedAdd(
  addedFromShow: AddedFromShow | null | undefined,
  product: { id: string; title: string },
  variant: { title?: string | null } | null | undefined
): void {
  if (addedFromShow?.streamType !== "live-stream" || !watched) return;
  if (watched.streamingId !== addedFromShow.streamId) return;
  watched.announce(cartActivityOf(product, variant));
}
