/**
 * Notification SDK pieces that also run in the Tile web preview.
 *
 * The preview's player replaces `@tiledev/sdk-tile-notification` with its own 0.1-era no-op, so every
 * export added since is undefined there (docs/00-platform-context.md, proven 2026-10-01). The bell's
 * badge hook falls back to 0 instead of crashing the screen. Native builds and real web builds get the
 * SDK's own hook. Push and analytics don't run on web, so they import the package directly.
 */
import * as NotificationSdk from "@tiledev/sdk-tile-notification";

const noBadge: typeof NotificationSdk.useUnreadNotificationCount = () => 0;

export const useUnreadNotificationCount: typeof NotificationSdk.useUnreadNotificationCount =
  typeof NotificationSdk.useUnreadNotificationCount === "function" ? NotificationSdk.useUnreadNotificationCount : noBadge;

/**
 * The push switch and the sent-notification history (sdk-tile-notification 0.4; the history page's model,
 * 0.5): the Notifications settings screen, Account's pill and the NotificationHistory screen. On web the push hook reports
 * nothing (`permission: null`), and the history reads the store's file as on a phone.
 */
export {
  useNotificationHistory,
  useNotificationHistoryPage,
  usePushNotifications,
  type SentNotification,
} from "@tiledev/sdk-tile-notification";
