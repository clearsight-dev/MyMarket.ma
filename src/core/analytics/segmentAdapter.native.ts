import type { AnalyticsAdapter } from "@tiledev/sdk-analytics-core";
import { captureWarning } from "@/core/utils/log";
import { toSegmentCall } from "./segmentEvents";

type SegmentClient = {
  identify: (userId?: string, traits?: Record<string, unknown>) => Promise<void>;
  track: (event: string, properties?: Record<string, unknown>) => Promise<void>;
  screen: (name: string, properties?: Record<string, unknown>) => Promise<void>;
  reset: () => Promise<void>;
};

/**
 * Segment for MyMarket (2026-12-28), as Leziter's: only the tracking plan's events and fields (`segmentEvents.ts`). It replaces
 * the Segment leg of `createApptileAnalyticsAdapter`, which sent every event and a `screen` per route
 * with the platform's stamps; that adapter still reports to Apptile's own analytics,
 * now without a Segment key. The shopper is identified as before: the install's id, then the customer's.
 */
export function createSegmentAnalyticsAdapter(writeKey: string): AnalyticsAdapter {
  let client: SegmentClient | null = null;
  const send = (what: string, call: (segment: SegmentClient) => Promise<void>) => {
    if (!client) return;
    call(client).catch((error: unknown) => captureWarning(error, { at: `segment.${what}` }));
  };
  return {
    name: "segment",
    // The provider identifies the install right after start-up.
    init: () => {
      if (!writeKey.trim()) return;
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { createClient } = require("@segment/analytics-react-native") as { createClient: (config: { writeKey: string }) => SegmentClient };
        client = createClient({ writeKey });
      } catch (error) {
        captureWarning(error, { at: "segment.init" });
      }
    },
    identify: (userId, traits) => send("identify", (segment) => segment.identify(userId, traits)),
    setUserProperties: (properties) => send("identify", (segment) => segment.identify(undefined, properties)),
    track: (event, properties) => {
      const call = toSegmentCall(event, properties);
      if (!call) return;
      send(call.name, (segment) => (call.kind === "screen" ? segment.screen(call.name, call.properties) : segment.track(call.name, call.properties)));
    },
    // Screens arrive as `pageView` events too (the provider sends both): only that one reaches Segment.
    screen: () => undefined,
    reset: () => send("reset", (segment) => segment.reset()),
  };
}
