import type { AnalyticsAdapter } from "@tiledev/sdk-analytics-core";
import { waitForTrackingAnswer } from "@/core/services/trackingPermission";

/**
 * The same analytics adapter, with each of its calls made once the App Tracking Transparency question is
 * answered (or its wait has run out: `waitForTrackingAnswer`), in the order they were made. Nothing
 * reaches Segment, Apptile's events or OneSignal before then, and nothing is dropped or changed: the
 * launch event, the first page views and any identify are sent as they would have been, a moment
 * later. Decided 2026-10-20, Head of Engineering: "Ask first, data unchanged" (docs/ARCHITECTURE.md §8.2,
 * "Launch permissions").
 *
 * Each call returns a promise of the adapter's own call, so `ApptileAnalyticsProvider` still waits for
 * `init` before the launch event, and still swallows a call that throws or rejects.
 */
export function sendAfterTrackingAnswer(adapter: AnalyticsAdapter): AnalyticsAdapter {
  const afterAnswer = <T>(send: () => T) => waitForTrackingAnswer().then(send);
  return {
    name: adapter.name,
    init: async () => {
      await waitForTrackingAnswer();
      await adapter.init?.();
    },
    identify: (userId, traits) => afterAnswer(() => adapter.identify?.(userId, traits)),
    track: (event, properties) => afterAnswer(() => adapter.track?.(event, properties)),
    screen: (name, properties) => afterAnswer(() => adapter.screen?.(name, properties)),
    reset: () => afterAnswer(() => adapter.reset?.()),
    setUserProperties: (properties) => afterAnswer(() => adapter.setUserProperties?.(properties)),
    logError: (error, context) => afterAnswer(() => adapter.logError?.(error, context)),
  };
}
