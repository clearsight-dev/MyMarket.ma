import { googleCalendarLink, type LiveStream } from "@tiledev/sdk-apptile-live-selling";
import { Linking } from "react-native";
import { LINK_PREFIXES } from "@/config";
import { APP_INFO } from "@/core/providers";

/**
 * Opens a Google Calendar entry for a scheduled show (ENG-1065): "<title> (Live on <app>)", its time, its
 * description and the show's link. Nothing for a show with no time. Shared by Home's upcoming strip and
 * the show's upcoming page.
 */
export function openShowInCalendar(show: Pick<LiveStream, "streamingId" | "title" | "scheduledAtMs" | "description"> | null | undefined) {
  if (!show?.scheduledAtMs) return;
  const link = `${LINK_PREFIXES[0]}live-selling/${show.streamingId}`;
  void Linking.openURL(
    googleCalendarLink({ title: `${show.title} (Live on ${APP_INFO.name})`, startMs: show.scheduledAtMs, details: show.description, link })
  ).catch(() => undefined);
}
