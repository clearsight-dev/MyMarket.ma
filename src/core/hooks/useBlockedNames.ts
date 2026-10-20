import { DEFAULT_BLOCKED_VIEWER_NAMES } from "@tiledev/sdk-apptile-live-selling";
import { useMemo } from "react";
import { useLL } from "@/core/providers";

/** Where the Settings panel keeps the list: one row a name (`{ name }`). */
const BLOCKED_NAMES = ["settings", "live", "blockedNames"] as const;
/** The most names read: the field's `maxItems` in the generator. */
const MOST_NAMES = 15;

/**
 * The names nobody watching a show may comment or enter a giveaway under, as the show's team goes by
 * them (decided 2026-10-19, Head of Engineering): the Settings panel's Live Room list
 * (`settings.live.blockedNames`), else the live-selling SDK's own, Host and Moderator. An empty or
 * unreadable list reads as unset, so the team's names are never left open by a cleared field.
 *
 * The app's live session refuses them (`AppLiveSessionProvider` passes them on as `blockedNames`), and
 * the name asks check a typed name against them first, to say why (`useLiveChat`,
 * `useLiveGiveawaysAndPolls`). The SDK compares them (`isBlockedViewerName`): capitals, accents,
 * spaces, punctuation and symbols left out, the whole name.
 */
export function useBlockedNames(): readonly string[] {
  const published = useLL<unknown>(BLOCKED_NAMES);
  return useMemo(() => {
    const rows = Array.isArray(published) ? published : [];
    const names = rows
      .map((row: unknown) => {
        const name = typeof row === "string" ? row : (row as { name?: unknown } | null)?.name;
        return typeof name === "string" ? name.trim() : "";
      })
      .filter(Boolean)
      .slice(0, MOST_NAMES);
    return names.length > 0 ? names : DEFAULT_BLOCKED_VIEWER_NAMES;
  }, [published]);
}
