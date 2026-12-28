import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppSettings, useTheme } from "@/core/providers";

type Icon = keyof typeof Ionicons.glyphMap;

/** A tab's words and its two Ionicons: closed and open. */
interface TabIcons {
  label: string;
  idle: Icon;
  active: Icon;
}

/** The D2C base's five tabs (decided 2026-10-26): Home · Shop · Search · Wishlist · Account. */
const TABS: Record<string, TabIcons> = {
  Home: { label: "Home", idle: "home-outline", active: "home" },
  Shop: { label: "Shop", idle: "bag-handle-outline", active: "bag-handle" },
  Search: { label: "Search", idle: "search-outline", active: "search" },
  Wishlist: { label: "Wishlist", idle: "heart-outline", active: "heart" },
  Account: { label: "Account", idle: "person-outline", active: "person" },
};

/**
 * `activeColor` is the active tab's icon and label colour, a theme token or a colour (as TopTabBar's): ink
 * (`colors.onBackground`) when unset, as Amore's (decided 2026-10-05, Head of Engineering). A free look prop
 * (fleet-lift-2 B): an app that wants its brand colour sets it where it mounts the bar.
 */
export function TabBar({ state, navigation, activeColor }: BottomTabBarProps & { activeColor?: string }) {
  const { theme, font, fontScaling, getThemeValue } = useTheme();
  const active = getThemeValue(activeColor, "colors.onBackground");
  // The Wishlist tab draws the app's wishlist icons (Common Buttons, hearts by default), as every heart does.
  const { buttons } = useAppSettings();
  const tabs: typeof TABS = {
    ...TABS,
    Wishlist: {
      label: TABS.Wishlist.label,
      idle: (buttons.wishlistNotSavedIcon as Icon | undefined) ?? TABS.Wishlist.idle,
      active: (buttons.wishlistSavedIcon as Icon | undefined) ?? TABS.Wishlist.active,
    },
  };
  return (
    <SafeAreaView
      edges={["bottom"]}
      style={{
        // The page's own colour, under a light grey line.
        backgroundColor: theme.colors.background,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: "#E2E2E2",
      }}
    >
      <View accessibilityRole="tablist" style={styles.row}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const tab: TabIcons = tabs[route.name] ?? { label: route.name, idle: "ellipse-outline", active: "ellipse" };
          const color = focused ? active : "#707070";
          const onPress = () => {
            const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (event.defaultPrevented) return;
            if (!focused) return navigation.navigate(route.name, route.params);
            // Pressed again, a tab with screens of its own goes back to its first one: Home from a collection tab
            // to Featured. The tabPress above still reaches the screen.
            const inner = route.state;
            const first = inner?.routeNames?.[0];
            if (inner?.index && first) navigation.navigate(route.name, { screen: first });
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={`${tab.label} tab`}
              onPress={onPress}
              style={styles.tab}
            >
              <View style={styles.icon}>
                <Ionicons name={focused ? tab.active : tab.idle} size={24} color={color} />
              </View>
              <Text allowFontScaling={fontScaling} style={[styles.label, { color }, font("body")]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", paddingTop: 8 },
  tab: { flex: 1, alignItems: "center", gap: 3 },
  // Every icon in the same box, Ionicons' glyph box (26 in the web preview), so the labels line up.
  icon: { height: 26, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 10 },
});
