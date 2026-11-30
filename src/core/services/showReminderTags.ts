import type { ShowReminderChannel } from "@tiledev/sdk-apptile-live-selling";

/** The OneSignal tag a reminder for this show sets: the store's go-live push for the show is sent to it. */
export const showReminderTag = (streamingId: string) => `live_reminder_${streamingId}`;

type OneSignalUser = { addTag(key: string, value: string): void; removeTag(key: string): void };

/** react-native-onesignal's `User`, loaded only when a reminder changes (as sdk-tile-notification loads it). */
function oneSignalUser(): OneSignalUser {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require("react-native-onesignal") as { OneSignal: { User: OneSignalUser } }).OneSignal.User;
}

/**
 * Where a shopper's "Notify me" on an upcoming show goes (ENG-1065, decided 2026-11-25): a OneSignal tag
 * per show, `live_reminder_<streamingId>`, so the store's push when the show goes live can go to the
 * shoppers who asked. There is no heads-up before the show: the go-live push is the only one. The SDK
 * keeps the phone's own record (`useShowReminders`) and forgets reminders long past, which takes their
 * tags off here.
 */
export const showReminderTags: ShowReminderChannel = {
  remind: (streamingId) => oneSignalUser().addTag(showReminderTag(streamingId), "1"),
  forget: (streamingId) => oneSignalUser().removeTag(showReminderTag(streamingId)),
};
