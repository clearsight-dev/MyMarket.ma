import { createContext, useContext } from "react";
import { useSafeAreaInsets, type EdgeInsets } from "react-native-safe-area-context";

/** The phone's own insets, where a page above the tab bar is told it has no bottom one. */
export const WindowInsetsContext = createContext<EdgeInsets | null>(null);

/** The insets for a sheet over the whole screen, the tab bar included. */
export function useSheetInsets(): EdgeInsets {
  const pageInsets = useSafeAreaInsets();
  return useContext(WindowInsetsContext) ?? pageInsets;
}
