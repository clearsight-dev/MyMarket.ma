/**
 * A pre-recorded show, read off the gateway's own record. Pure.
 *
 * The live-selling SDK maps a record to its `LiveStream` and keeps only what a Zego show needs, so a
 * pre-recorded show's fields (apptile-live-selling `docs/PRE_RECORDED_LIVE.md` §1–2) are read here from
 * the same answer: `broadcast_mode: "pre_recorded"`, `pre_recorded: { playback_url, duration_ms,
 * video_status }` (a Bunny Stream HLS address), `comments: { ws_url, feed_url }` (the show's comment
 * room) and the products from `product_info`, featured by `meta.product_schedule`.
 */
import { bareProductId, productTimeline, type ScheduleSegment } from "./schedule";

export const PRE_RECORDED = "pre_recorded";

export interface PreRecordedShow {
  streamingId: string;
  title: string;
  posterUrl: string | null;
  /** The gateway's `streaming_status`: 1 scheduled, 2 on air, 3 over. */
  status: number;
  /** When the video starts for everyone, epoch ms. */
  startMs: number;
  /** The video's length; 0 while not known yet. */
  durationMs: number;
  /** The Bunny Stream HLS address. */
  playbackUrl: string;
  /** Encoded and playable (the gateway lists no other to viewers, but a record read by id may be). */
  videoReady: boolean;
  /** The comment room's WebSocket address, when the record names one. */
  wsUrl: string | null;
  /** The show's products, bare Shopify ids, in the host's order. */
  productIds: string[];
  /** Each product's lot number (the shopper-facing sell code), by bare product id. */
  lotNumbers: Record<string, string>;
  /** What is on screen when: `meta.product_schedule`, else `product_segments`. */
  schedule: ScheduleSegment[];
  /** The dashboard's view multiplier, applied to the room's viewer count as on a Zego show. */
  viewerMultiplier: number;
  /** The show's recording (`shoppable_feed_id`), made from the same video once the show has ended. */
  replayFeedId: string | null;
}

type RawProduct = { product_id?: unknown; store_product_id?: unknown; sell_id?: unknown };

type RawRecord = {
  streaming_id?: unknown;
  streaming_name?: unknown;
  streaming_thumbnail?: unknown;
  streaming_status?: unknown;
  shoppable_feed_id?: unknown;
  broadcast_mode?: unknown;
  start_time_unix?: unknown;
  actual_start_time_unix?: unknown;
  pre_recorded?: { playback_url?: unknown; duration_ms?: unknown; video_status?: unknown } | null;
  comments?: { ws_url?: unknown; feed_url?: unknown } | null;
  product_info?: RawProduct[] | null;
  product_segments?: unknown;
  meta?: Record<string, unknown> | null;
};

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const positive = (value: unknown): number => {
  const number = typeof value === "string" ? Number(value) : value;
  return typeof number === "number" && Number.isFinite(number) && number > 0 ? number : 0;
};

/** The record is a pre-recorded show's. */
export function isPreRecordedRecord(raw: unknown): boolean {
  return !!raw && typeof raw === "object" && (raw as RawRecord).broadcast_mode === PRE_RECORDED;
}

/** The show, or null for a record that isn't a playable pre-recorded show's (a Zego show's included). */
export function toPreRecordedShow(raw: unknown): PreRecordedShow | null {
  if (!isPreRecordedRecord(raw)) return null;
  const record = raw as RawRecord;
  const streamingId = text(record.streaming_id);
  const playbackUrl = text(record.pre_recorded?.playback_url);
  // The video plays from the scheduled start for everyone (the backend sets the actual start to it).
  const startSeconds = positive(record.start_time_unix) || positive(record.actual_start_time_unix);
  if (!streamingId || !/^https:\/\//i.test(playbackUrl) || !startSeconds) return null;

  const productIds: string[] = [];
  const lotNumbers: Record<string, string> = {};
  for (const product of record.product_info ?? []) {
    const id = bareProductId(product?.product_id) || bareProductId(product?.store_product_id);
    if (!id || productIds.includes(id)) continue;
    productIds.push(id);
    const lot = typeof product?.sell_id === "number" ? String(product.sell_id) : text(product?.sell_id);
    if (lot) lotNumbers[id] = lot;
  }
  const multiplier = positive(record.meta?.viewMultiplier);
  const wsUrl = text(record.comments?.ws_url);

  return {
    streamingId,
    title: text(record.streaming_name),
    posterUrl: text(record.streaming_thumbnail) || null,
    status: positive(record.streaming_status),
    startMs: startSeconds * 1000,
    durationMs: positive(record.pre_recorded?.duration_ms),
    playbackUrl,
    videoReady: (record.pre_recorded?.video_status ?? "ready") === "ready",
    wsUrl: /^wss?:\/\//i.test(wsUrl) ? wsUrl : null,
    productIds,
    lotNumbers,
    schedule: productTimeline(record.meta, record.product_segments),
    viewerMultiplier: multiplier || 1,
    replayFeedId: text(record.shoppable_feed_id) || null,
  };
}
