/**
 * The two gateway calls a pre-recorded show needs that the live-selling SDK doesn't make: the show's own
 * record (the SDK keeps none of the pre-recorded fields), and a ticket into its comment room. Both are
 * the gateway's public plugin routes, asked as the SDK asks (`x-company-id`, the same request source).
 *
 * - `GET /live-streaming/plugin/stream-info/:id`: the record, with `server_time_ms` beside it (the
 *   server's clock, which the video keeps to).
 * - `POST /live-streaming/plugin/comments-token`: `{ token, expires_at, ws_url, feed_url }` for this
 *   phone's viewer id and the name it comments under (the room shows the name the ticket carries).
 */
import { LIVE_SELLING } from "@/config";
import { rememberShowPlatform } from "@/core/services/livePlatform";
import { shopperAuthHeaders } from "@/core/shopper/auth";

import { syncServerClock } from "./serverClock";
import { toPreRecordedShow, type PreRecordedShow } from "./show";

/** As the SDK's own requests (sdk-apptile-live-selling `DEFAULT_REQUEST_TIMEOUT_MS`). */
const REQUEST_TIMEOUT_MS = 10_000;

/** A failed gateway call, with its status. */
export class PreRecordedRequestError extends Error {
  constructor(readonly status: number) {
    super(`Live-selling API responded ${status}`);
    this.name = "PreRecordedRequestError";
  }
}

async function gatewayRequest(path: string, init?: { method: "POST"; body: unknown; headers?: Record<string, string> }): Promise<unknown> {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = setTimeout(() => controller?.abort(), REQUEST_TIMEOUT_MS);
  const sentAt = Date.now();
  try {
    const response = await fetch(`${LIVE_SELLING.apiUrl}${path}`, {
      method: init?.method ?? "GET",
      headers: {
        // Extra headers first: the gateway's own always win.
        ...init?.headers,
        "x-company-id": LIVE_SELLING.companyId,
        "X-Request-Source": "APPTILE",
        ...(init ? { "Content-Type": "application/json" } : {}),
      },
      body: init ? JSON.stringify(init.body) : undefined,
      signal: controller?.signal,
    });
    if (!response.ok) throw new PreRecordedRequestError(response.status);
    const body = (await response.json()) as { server_time_ms?: unknown } | null;
    syncServerClock(body?.server_time_ms, sentAt, Date.now());
    return body;
  } finally {
    clearTimeout(timer);
  }
}

/** The show's record: a pre-recorded show, or null for any other show (or none). */
export async function readPreRecordedShow(streamingId: string): Promise<PreRecordedShow | null> {
  if (!streamingId) return null;
  const body = (await gatewayRequest(`/live-streaming/plugin/stream-info/${encodeURIComponent(streamingId)}`)) as {
    data?: unknown;
  } | null;
  // The same record says which platform the show runs on: the Live screen's front (Live on Cloudflare).
  // Never in the way of the pre-recorded answer.
  try {
    rememberShowPlatform(streamingId, body?.data);
  } catch {
    /* the platform stays unknown: today's front */
  }
  return toPreRecordedShow(body?.data);
}

export interface CommentsTicket {
  token: string;
  /** Epoch ms. */
  expiresAt: number;
  wsUrl: string | null;
}

/** A ticket into the show's comment room, for this viewer under this name. */
export async function fetchCommentsTicket(streamingId: string, viewerId: string, name: string): Promise<CommentsTicket> {
  // A signed-in shopper's headers let the backend put their profile photo (`pic`) in the ticket, so the
  // room shows it beside their comments. Without them the ticket is as before.
  const headers = await shopperAuthHeaders();
  const body = (await gatewayRequest("/live-streaming/plugin/comments-token", {
    method: "POST",
    body: { streaming_id: streamingId, viewer_id: viewerId, name },
    headers,
  })) as { data?: unknown } | null;
  const data = ((body as { data?: unknown } | null)?.data ?? body) as {
    token?: unknown;
    expires_at?: unknown;
    ws_url?: unknown;
  } | null;
  if (typeof data?.token !== "string" || !data.token) throw new Error("Comments token missing from response");
  const expiresAt = Number(data.expires_at);
  return {
    token: data.token,
    expiresAt: Number.isFinite(expiresAt) && expiresAt > 0 ? expiresAt : Date.now() + 60 * 60_000,
    wsUrl: typeof data.ws_url === "string" && /^wss?:\/\//i.test(data.ws_url) ? data.ws_url : null,
  };
}
