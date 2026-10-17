import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useTheme } from "@/core/providers";

type Icon = keyof typeof Ionicons.glyphMap;

/** A tab's icons: Ionicons, or one glyph from Material Community where Ionicons has none (Live's TV). */
type TabIcons =
  | { label: string; idle: Icon; active: Icon; family?: undefined }
  | { label: string; glyph: keyof typeof MaterialCommunityIcons.glyphMap; family: "material-community" };

const TABS: Record<string, TabIcons> = {
  Home: { label: "Home", idle: "home-outline", active: "home" },
  Shop: { label: "Shop", idle: "bag-handle-outline", active: "bag-handle" },
  // Amore's Live tab: a TV with a play triangle, which Ionicons doesn't draw; one glyph, filled or not.
  LiveTab: { label: "Live", glyph: "television-play", family: "material-community" },
  Waitlist: { label: "Waitlist", idle: "heart-outline", active: "heart" },
  Favorites: { label: "Favorites", idle: "star-outline", active: "star" },
};

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const { theme, font, fontScaling } = useTheme();
  // The Favorites tab draws the app's wishlist icons (Common Buttons), as every star does.
  const { favoritesTab } = useCommonButtons();
  const tabs: typeof TABS = {
    ...TABS,
    Favorites: {
      label: TABS.Favorites.label,
      idle: (favoritesTab.favoriteNotSavedIcon as Icon | undefined) ?? "star-outline",
      active: (favoritesTab.favoriteSavedIcon as Icon | undefined) ?? "star",
    },
  };
  return (
    <SafeAreaView
      edges={["bottom"]}
      style={{
        // The raised ground (cards, headers): the page's own colour in this app, white over a grey page in others.
        backgroundColor: theme.colors.elevated,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: theme.colors.border,
      }}
    >
      <View accessibilityRole="tablist" style={styles.row}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const tab: TabIcons = tabs[route.name] ?? { label: route.name, idle: "ellipse-outline", active: "ellipse" };
          // Amore's active tab is ink, not the brand colour (decided 2026-10-05, Head of Engineering).
          const color = focused ? theme.colors.text : theme.colors.muted;
          const onPress = () => {
            const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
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
                {tab.family === "material-community" ? (
                  <MaterialCommunityIcons name={tab.glyph} size={24} color={color} />
                ) : (
                  <Ionicons name={focused ? tab.active : tab.idle} size={24} color={color} />
                )}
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
  // Every icon in the same box, so the labels line up whichever set draws it: Material Community's
  // glyph box is 2pt shorter than Ionicons' (24 against 26 in the web preview, 2026-10-05), which
  // lifted the Live label.
  icon: { height: 26, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 10 },
});
