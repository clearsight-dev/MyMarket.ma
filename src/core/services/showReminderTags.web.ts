import type { ShowReminderChannel } from "@tiledev/sdk-apptile-live-selling";

export const showReminderTag = (streamingId: string) => `live_reminder_${streamingId}`;

/** No OneSignal on the web: a reminder is kept in the browser only. */
export const showReminderTags: ShowReminderChannel = { remind: () => undefined, forget: () => undefined };
