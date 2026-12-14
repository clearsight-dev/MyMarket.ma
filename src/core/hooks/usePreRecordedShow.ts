/**
 * Whether a show is pre-recorded, for the Live screen (which player it needs) and the cards that show
 * a show on air (whether to wait for a Zego picture). One read of the show's record, kept for the app
 * run (`checkShow`); a show read before answers at once.
 *
 * Until the read answers the show is `checking`. A read that fails, or takes longer than `waitMs`, says
 * `other`: the show plays as every show did before pre-recorded shows (the SDK's Zego room). Should the
 * read answer later that it is pre-recorded after all, the answer moves to `preRecorded`.
 */
import { useEffect, useState } from "react";

import { checkShow, knownShow, onShowsRead, type PreRecordedShow } from "@/core/services/preRecorded";

export type PreRecordedCheck =
  | { state: "checking" }
  | { state: "preRecorded"; show: PreRecordedShow }
  | { state: "other" };

/** How long the Live screen waits on the read before playing the show the old way. */
export const SHOW_CHECK_WAIT_MS = 3_000;

const CHECKING: PreRecordedCheck = { state: "checking" };
const OTHER: PreRecordedCheck = { state: "other" };

function checkOf(show: PreRecordedShow | null | undefined): PreRecordedCheck {
  if (show === undefined) return CHECKING;
  return show ? { state: "preRecorded", show } : OTHER;
}

export function usePreRecordedShow(streamingId: string | null | undefined, waitMs: number = SHOW_CHECK_WAIT_MS): PreRecordedCheck {
  const id = streamingId ?? "";
  const [check, setCheck] = useState<PreRecordedCheck>(() => (id ? checkOf(knownShow(id)) : OTHER));

  useEffect(() => {
    if (!id) {
      setCheck(OTHER);
      return;
    }
    let alive = true;
    const settle = () => {
      const show = knownShow(id);
      if (alive && show !== undefined) setCheck(checkOf(show));
    };
    const giveUp = () => {
      if (alive && knownShow(id) === undefined) setCheck(OTHER);
    };
    setCheck(checkOf(knownShow(id)));
    const unsubscribe = onShowsRead(settle);
    const timer = setTimeout(giveUp, waitMs);
    checkShow(id).then(settle, giveUp);
    return () => {
      alive = false;
      clearTimeout(timer);
      unsubscribe();
    };
  }, [id, waitMs]);

  return check;
}

/** For a card: the show is known to be pre-recorded (false while it is being read). */
export function useIsPreRecorded(streamingId: string | null | undefined): boolean {
  return usePreRecordedShow(streamingId).state === "preRecorded";
}
