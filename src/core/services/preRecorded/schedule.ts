/**
 * Which product a pre-recorded show has on screen. Pure.
 *
 * The merchant plans it in the show's `meta.product_schedule`: `{ product_id, start_time, end_time }`,
 * positions in the video in ms. `product_segments` is the fallback (a schedule the server copies over as
 * the show ends). Only segments with both ends can be placed on the video. The web widget's rules
 * (apptile-live-web `widgets/live/preRecorded.ts`), so a phone and a storefront feature the same product
 * at the same moment.
 */

export interface ScheduleSegment {
  /** The Shopify product's id as the dashboard keeps it: a bare number, or a product GID. */
  productId: string;
  startMs: number;
  endMs: number;
}

const SHOPIFY_PRODUCT_GID = "gid://shopify/Product/";

/** A product id as one spelling, the bare number, so a GID and a number match. */
export function bareProductId(id: unknown): string {
  if (typeof id === "number" && Number.isFinite(id)) return String(id);
  if (typeof id !== "string") return "";
  const trimmed = id.trim();
  return trimmed.startsWith(SHOPIFY_PRODUCT_GID) ? trimmed.slice(SHOPIFY_PRODUCT_GID.length) : trimmed;
}

type RawSegment = { product_id?: unknown; start_time?: unknown; end_time?: unknown };

function toSegments(raw: unknown): ScheduleSegment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((item: RawSegment | null) => {
      const productId = bareProductId(item?.product_id);
      const startMs = item?.start_time;
      const endMs = item?.end_time;
      if (!productId || typeof startMs !== "number" || typeof endMs !== "number") return [];
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs < 0 || endMs <= startMs) return [];
      return [{ productId, startMs, endMs }];
    })
    .sort((a, b) => a.startMs - b.startMs);
}

/** The show's timeline: the merchant's schedule when there is one, else the record's segments. */
export function productTimeline(meta: Record<string, unknown> | null | undefined, productSegments: unknown): ScheduleSegment[] {
  const planned = toSegments(meta?.product_schedule);
  return planned.length > 0 ? planned : toSegments(productSegments);
}

/** The product on screen at `positionMs`: the latest-starting segment that covers it, or null. */
export function activeSegmentAt(segments: readonly ScheduleSegment[], positionMs: number): ScheduleSegment | null {
  let active: ScheduleSegment | null = null;
  for (const segment of segments) {
    if (segment.startMs <= positionMs && positionMs < segment.endMs) active = segment;
  }
  return active;
}
