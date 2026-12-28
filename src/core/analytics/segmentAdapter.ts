import type { AnalyticsAdapter } from "@tiledev/sdk-analytics-core";

/** Segment on the web preview: nothing. The phones use `segmentAdapter.native.ts`. */
export function createSegmentAnalyticsAdapter(_writeKey: string): AnalyticsAdapter {
  return { name: "segment" };
}
