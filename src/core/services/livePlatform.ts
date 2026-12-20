/**
 * Which live platform a show runs on (Live on Cloudflare, 2026-12-20; apptile-live-selling
 * docs/LIVE_CLOUDFLARE.md §2, §7): `zego`, today's show, or `cloudflare`, Live v2 with WebRTC video. The
 * Live screen hands it to the SDK's `LivePlatformGate` to pick the front.
 *
 * No read of its own: the Live screen already reads every show's record before it joins anything (the
 * pre-recorded check, `readPreRecordedShow`), and that read remembers the platform here. A show whose
 * record hasn't been read (the read failed or was slow) has no entry, and the screen treats it as
 * today's show — which is how every show played before.
 */
import { useEffect, useState } from "react";
import { toVideoPlayback, type LiveStream } from "@tiledev/sdk-apptile-live-selling";

/** The record fields the platform gate reads. */
export type ShowPlatformRecord = Pick<LiveStream, "platform" | "liveVersion" | "videoPlayback" | "isPreRecorded">;

const known = new Map<string, ShowPlatformRecord>();
const listeners = new Set<() => void>();

/** The platform fields of a raw stream record (`/live-streaming/plugin/stream-info/:id`'s `data`). */
export function toShowPlatformRecord(raw: unknown): ShowPlatformRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as {
    platform?: unknown;
    live_version?: unknown;
    broadcast_mode?: unknown;
    video_playback?: unknown;
    video?: { playback?: unknown } | null;
  };
  // `platform: "cloudflare"` and `live_version: 2` say the same thing; anything else is today's show.
  const cloudflare = record.platform === "cloudflare" || Number(record.live_version) === 2;
  return {
    platform: cloudflare ? "cloudflare" : "zego",
    liveVersion: cloudflare ? 2 : 1,
    videoPlayback: toVideoPlayback(record.video_playback ?? record.video?.playback),
    isPreRecorded: record.broadcast_mode === "pre_recorded",
  };
}

/** Kept from a record just read. */
export function rememberShowPlatform(streamingId: string, raw: unknown): void {
  const record = toShowPlatformRecord(raw);
  if (!streamingId || !record) return;
  known.set(streamingId, record);
  listeners.forEach((listener) => listener());
}

/** The show's platform fields, or undefined when its record hasn't been read. */
export function knownShowPlatform(streamingId: string): ShowPlatformRecord | undefined {
  return known.get(streamingId);
}

/** The show's platform fields, again whenever a read brings them. Undefined until one has. */
export function useShowPlatform(streamingId: string): ShowPlatformRecord | undefined {
  const [record, setRecord] = useState(() => knownShowPlatform(streamingId));
  useEffect(() => {
    const update = () => setRecord(knownShowPlatform(streamingId));
    update();
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, [streamingId]);
  return record;
}

