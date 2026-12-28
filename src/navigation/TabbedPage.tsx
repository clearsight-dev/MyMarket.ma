import type { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { WindowInsetsContext } from "@/core/providers";
import { useTabBarHeight } from "./TabBar";

/** The bar without the safe area, until it is measured: 8 above, a 26 icon, 3 and a 10pt label's line. */
const FALLBACK_BAR = 51;

/**
 * A tab's page, above the tab bar, which is drawn over the pages' foot. The bar keeps the phone's bottom safe area,
 * so the page is told it has none: its own bottom bar sits right on the tab bar. Sheets cover the bar, so they read
 * the phone's own insets (`useSheetInsets`).
 */
export function AboveTabBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const barHeight = useTabBarHeight() || FALLBACK_BAR + insets.bottom;
  return (
    <WindowInsetsContext.Provider value={insets}>
      <SafeAreaInsetsContext.Provider value={{ ...insets, bottom: 0 }}>
        <View style={{ flex: 1, paddingBottom: barHeight }}>{children}</View>
      </SafeAreaInsetsContext.Provider>
    </WindowInsetsContext.Provider>
  );
}
