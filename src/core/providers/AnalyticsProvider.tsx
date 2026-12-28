import { ApptileAnalyticsProvider, createApptileAnalyticsAdapter } from "@tiledev/sdk-analytics-apptile";
import { createOneSignalAnalyticsAdapter, onesignal } from "@tiledev/sdk-tile-notification";
import type { ReactNode } from "react";
import { Linking, Platform } from "react-native";
import { ANALYTICS } from "@/config";
import { installIdentity } from "@/core/analytics/installIdentity";
import { createSegmentAnalyticsAdapter } from "@/core/analytics/segmentAdapter";
import { sendAfterTrackingAnswer } from "@/core/analytics/sendAfterTrackingAnswer";
import { createMetaAdapters } from "@/integrations/meta";
import { navigationRef } from "@/navigation/navigationRef";

/**
 * The store's three adapters: Apptile's (the Apptile events-api; no Segment key, so nothing to Segment; its notification leg fed
 * OneSignal's subscription id, so shopper behaviour is credited to the push that drove it), Segment's own and the
 * notification SDK's, which sends every event to OneSignal with the push automations' tags and
 * outcomes (abandoned cart, purchase, identity). A third, Meta App Events, only in an app that opts in
 * (`src/integrations/meta.ts`). Made once, when the provider mounts with analytics on.
 * Each sends nothing until the App Tracking Transparency question is answered, then everything it was
 * given, in order (`sendAfterTrackingAnswer`; docs/ARCHITECTURE.md §8.2, "Launch permissions").
 */
function createAdapters() {
  return [
    createApptileAnalyticsAdapter({
      appId: ANALYTICS.apptileAppId,
      oneSignalAppId: ANALYTICS.oneSignalAppId,
      getDeviceId: installIdentity.getDeviceId,
      getOneSignalUserId: () => onesignal.getSubscriptionId(),
    }),
    // Segment: the tracking plan's events and fields only (segmentEvents.ts).
    createSegmentAnalyticsAdapter(ANALYTICS.segmentWriteKey),
    createOneSignalAnalyticsAdapter(),
    // Meta App Events, an opt-in (src/integrations/meta.ts): nothing here unless the app sets fb_appId.
    ...createMetaAdapters(),
  ].map(sendAfterTrackingAnswer);
}

// React Native 0.88 may resolve to undefined where it meant no link; the SDKs take null.
const getInitialUrl = async () => (await Linking.getInitialURL()) ?? null;

/**
 * The store's analytics: sdk-analytics-apptile's `ApptileAnalyticsProvider` (SDK move 7) with
 * these adapters. It sends every call to every adapter, stamps every event and screen with `platform`,
 * `source: "apptile_mobile_app"` and the customer's and cart's gids, identifies the install and sends
 * one of first open, update or open at launch, and one page view per route change. On only in prod
 * store builds on a device (`ANALYTICS.enabled`).
 */
export function AnalyticsProvider({ children }: { children: ReactNode }) {
  return (
    <ApptileAnalyticsProvider
      enabled={ANALYTICS.enabled}
      createAdapters={createAdapters}
      identity={installIdentity}
      platform={Platform.OS}
      getInitialUrl={getInitialUrl}
      navigation={navigationRef}
    >
      {children}
    </ApptileAnalyticsProvider>
  );
}

export { useAnalytics } from "@tiledev/sdk-analytics-apptile";
