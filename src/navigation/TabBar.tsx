import { Entypo, Fontisto, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { StackActions } from "@react-navigation/native";
import { useCart } from "@tiledev/sdk-shopify";
import { useEffect, useState, useSyncExternalStore, type ReactElement } from "react";
import { Keyboard, Platform, Pressable, StyleSheet, Text, View, type ViewProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tr, useTheme } from "@/core/providers";

const ICON = 22;
/** A phone takes the row's direction from its style, a browser from this. */
const LEFT_TO_RIGHT = { dir: "ltr" } as ViewProps;

/** The live MyMarket app's four tabs, its words and icons. */
const TABS: Record<string, { label: string; icon: (color: string) => ReactElement }> = {
  HomeTab: { label: "HOME", icon: (color) => <Entypo name="home" size={ICON} color={color} /> },
  CollectionsListTab: { label: "SHOP ALL", icon: (color) => <Ionicons name="grid" size={ICON} color={color} /> },
  CartTab: { label: "CART", icon: (color) => <Fontisto name="shopping-basket" size={ICON - 2} color={color} /> },
  AccountTab: { label: "Profile", icon: (color) => <MaterialCommunityIcons name="account-circle" size={ICON} color={color} /> },
};

/**
 * The bar's height as last drawn, the safe area under it included. It is drawn over the pages' foot, so a page's room
 * never changes as the bar hides and shows; the pages that keep it leave this much free (`AboveTabBar`).
 */
let barHeight = 0;
const listeners = new Set<() => void>();
const setBarHeight = (height: number) => {
  const rounded = Math.round(height);
  if (rounded <= 0 || rounded === barHeight) return;
  barHeight = rounded;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useTabBarHeight = () => useSyncExternalStore(subscribe, () => barHeight, () => barHeight);

/** Android lifts the page over its keyboard, and the bar would ride on top of it. */
function useAndroidKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const shown = Keyboard.addListener("keyboardDidShow", () => setOpen(true));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return open;
}

/** The pages that hide the bar: the product page, whose bottom bar is Add to Cart. */
const WITHOUT_BAR = new Set(["Product"]);

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const { theme, font, fontScaling } = useTheme();
  // The Cart tab's count, as the product page's header shows it on its cart.
  const { itemCount } = useCart();
  const keyboardOpen = useAndroidKeyboardOpen();
  // The page showing in the open tab: the last of its history.
  const history = state.routes[state.index]?.state as { index?: number; routes: { name: string }[] } | undefined;
  const showing = history?.routes[history.index ?? history.routes.length - 1]?.name;
  if (keyboardOpen || (showing && WITHOUT_BAR.has(showing))) return null;
  return (
    <SafeAreaView onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)} edges={["bottom"]} style={[styles.bar, { backgroundColor: theme.colors.background }]}>
      <View {...LEFT_TO_RIGHT} accessibilityRole="tablist" style={styles.row}>
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const focused = state.index === index;
          const color = focused ? theme.colors.primary : "#CDCFCC";
          const label = tr(tab.label);
          const count = route.name === "CartTab" ? itemCount : 0;
          const onPress = () => {
            const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (event.defaultPrevented) return;
            if (!focused) {
              navigation.navigate(route.name);
              return;
            }
            // The open tab again: back to its first page.
            const pages = route.state as { index?: number; key?: string } | undefined;
            if (pages?.key && (pages.index ?? 0) > 0) navigation.dispatch({ ...StackActions.popToTop(), target: pages.key });
          };
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={count > 0 ? `${label}, ${count}` : label} onPress={onPress} style={styles.tab}>
              <View style={styles.icon}>
                {tab.icon(color)}
                {count > 0 ? (
                  <View style={[styles.badge, { backgroundColor: theme.colors.primary, borderColor: theme.colors.background }]}>
                    <Text allowFontScaling={false} style={[styles.badgeText, { color: theme.colors.onPrimary }, font("body")]}>
                      {count > 99 ? "99+" : count}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.label, { color }, font("body")]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#EEEEEE" },
  // Home first from the left in every language, Arabic too.
  row: { flexDirection: "row", direction: "ltr", paddingTop: 8 },
  tab: { flex: 1, alignItems: "center", gap: 3 },
  // Every icon in the same box, so the labels line up.
  icon: { height: 26, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 10 },
  // Over the basket's corner; its line keeps it apart from the icon when the tab is open and both are one colour.
  badge: { position: "absolute", top: -5, left: 13, minWidth: 19, height: 19, borderRadius: 10, borderWidth: 1.5, paddingHorizontal: 3, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 10, lineHeight: 14, fontWeight: "700" },
});
