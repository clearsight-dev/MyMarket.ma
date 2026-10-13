import { useLiveStreams, type LiveStream } from "@tiledev/sdk-apptile-live-selling";
import { onesignal } from "@tiledev/sdk-tile-notification";
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";

/** A show scheduled to start more than this long ago is stale (the list keeps old "scheduled" tests). */
const STALE_AFTER_MS = 60 * 60 * 1000;

/**
 * The pictures worth saving for the Live Activity card: each show on air, or scheduled to start no
 * more than an hour ago or later, that has a picture. Each address once.
 */
export function picturesToSave(shows: readonly LiveStream[], nowMs: number): string[] {
  const pictures = shows
    .filter((show) => show.status === "live" || (show.status === "scheduled" && (show.scheduledAtMs ?? 0) >= nowMs - STALE_AFTER_MS))
    .map((show) => show.thumbnailUrl)
    .filter((url): url is string => typeof url === "string" && /^https?:\/\//i.test(url));
  return [...new Set(pictures)];
}

/**
 * Saves the picture of every live or upcoming show where the iOS Live Activity card can read it
 * (decided 2026-10-09, Head of Engineering: "send new OTA WITH Live image changes"). The card can't
 * use the network: it shows only a picture the app saved in the App Group under that address
 * (`onesignal.prepareLiveActivityImage`, sdk-tile-notification), so a card the server starts later
 * finds its show's picture. Reads the show list when live selling is ready and each time the app comes
 * back; each picture is fetched once (the SDK skips one already saved). Draws nothing. Android's card
 * fetches its own picture, so this does nothing there.
 */
export function ShowPicturesForLiveActivities() {
  const { streams, refresh } = useLiveStreams();
  const saved = useRef(new Set<string>());

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    for (const picture of picturesToSave(streams, Date.now())) {
      if (saved.current.has(picture)) continue;
      saved.current.add(picture);
      // One that didn't save (offline, no App Group) is tried again on the next read.
      void onesignal.prepareLiveActivityImage(picture).then((ok) => {
        if (!ok) saved.current.delete(picture);
      });
    }
  }, [streams]);

  return null;
}
