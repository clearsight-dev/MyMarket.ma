import AsyncStorage from "@react-native-async-storage/async-storage";
import { onesignal, type NotificationEvent } from "@tiledev/sdk-tile-notification";
import * as Linking from "expo-linking";
import { useEffect, type ReactNode } from "react";
import { PUSH } from "@/config";
import { DefaultEvents } from "@tiledev/sdk-analytics-core";
import { useAnalytics } from "./AnalyticsProvider";
import { asAppLink } from "@/core/services/storeLinks";
import { waitForTrackingAnswer } from "@/core/services/trackingPermission";

/**
 * Production's Notifications switch saved this on the phone but never stopped pushes (bug B1). A
 * shopper who turned it off is opted out once, on v2's first launch, as they asked (decided
 * 2026-10-04, Head of Engineering); `:applied` records that it ran, and the old key is left as it was.
 */
const OLD_NOTIFICATIONS_SETTING = "prefs.notificationsEnabled";
const OLD_SETTING_APPLIED = `${OLD_NOTIFICATIONS_SETTING}:applied`;

async function honourOldNotificationsSetting() {
  if (await AsyncStorage.getItem(OLD_SETTING_APPLIED)) return;
  if ((await AsyncStorage.getItem(OLD_NOTIFICATIONS_SETTING)) === "false") await onesignal.optOut();
  await AsyncStorage.setItem(OLD_SETTING_APPLIED, "true");
}

/** The Apptile wire shape the warehouse reads for `apptile_notification_*`. */
function notificationParams(event: NotificationEvent) {
  return {
    messageId: event.notificationId,
    messageName: event.title,
    launchUrl: event.launchUrl,
    messageDeviceTime: event.at,
  };
}

/**
 * Registers this device for push (ported from k-marie). OneSignal is the delivery; that is an
 * implementation detail of this provider.
 *
 * `init()` also asks for the permission (the SDK can't do one without the other), limited by
 * `reOptInPeriodDays`, so mounting this IS the ask. It waits for the App Tracking Transparency answer
 * first (`waitForTrackingAnswer`: for as long as the question's rounds go, 2.5 min at most): iOS shows
 * one system alert at a time, and the tracking question goes first (docs/ARCHITECTURE.md §8.2, "Launch permissions"). A notification's
 * link opens through the navigator's deep linking. The notification SDK also reports every
 * notification opened or received with the app open (`onNotification`), and shows the foreground
 * ones itself.
 *
 * Inside `AnalyticsProvider` (k-marie mounts it outermost and uses a module singleton; this
 * app's analytics lives in context). Off on web (`PUSH.enabled`). Push must never be why the app fails
 * to start, so every step is guarded.
 *
 * App-level: imported by App.tsx directly, not through the `@/core/providers` barrel tiles use.
 */
export function TileNotificationProvider({ children }: { children: ReactNode }) {
  const analytics = useAnalytics();

  useEffect(() => {
    if (!PUSH.enabled) return;
    (async () => {
      // Never rejects; on Android it's already over.
      await waitForTrackingAnswer();
      try {
        await onesignal.init({
          appId: PUSH.oneSignalAppId,
          storage: AsyncStorage,
          reOptInPeriodDays: 7,
          // iOS Live Activities (decided 2026-10-06, Head of Engineering): registers this phone's
          // push-to-start token, nothing more. A card shows only when the backend starts one through
          // OneSignal (iOS 17.2+); the app never starts one itself. No notification permission needed.
          liveActivities: true,
          // A link to the store's website goes as the app's own link, so it opens its screen (and its
          // tags are saved) without the phone's browser in between (src/core/services/storeLinks.ts).
          onDeeplink: (url) => {
            Promise.resolve(Linking.openURL(asAppLink(url))).catch(() => {});
          },
          // `apptile_notification_open` / `_foreground`, including notifications without a link.
          onNotification: (event) => {
            analytics.track(
              event.type === "opened" ? DefaultEvents.NOTIFICATION_OPEN : DefaultEvents.NOTIFICATION_FOREGROUND,
              notificationParams(event),
            );
          },
        });
        await honourOldNotificationsSetting();
      } catch (error) {
        console.warn("[TileNotification] init failed", error);
      }
    })();
    // Once per launch. `analytics` is stable for the app's lifetime.
  }, []);

  return <>{children}</>;
}
