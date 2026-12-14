import { useIsFocused } from "@react-navigation/native";
import { useEffect } from "react";

import { usePreRecordedPlayer } from "@/core/providers/PreRecordedPlayerProvider";

/**
 * One show at a time: a Zego show's or a recording's screen stops a pre-recorded show (left in its bubble)
 * as it arrives, as the SDK's pages close each other's bubbles. Pre Record Live does the same the other way.
 */
export function useStopsPreRecordedShow(): void {
  const { show, stop } = usePreRecordedPlayer();
  const isFocused = useIsFocused();
  const holding = !!show;
  useEffect(() => {
    if (isFocused && holding) stop();
  }, [isFocused, holding, stop]);
}
