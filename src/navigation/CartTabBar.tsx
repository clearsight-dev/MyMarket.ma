import { Ionicons } from "@expo/vector-icons";
import type { MaterialTopTabBarProps } from "@react-navigation/material-top-tabs";
import { useCart } from "@tiledev/sdk-shopify";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";
import { TopTabBar, type TabStripLook } from "./TopTabBar";

/** The back button's size, and the room kept at the right so the tabs sit in the middle. */
const BACK = 44;

/** The base's look: what each option is when the navigator leaves it out. */
const DEFAULTS = { barLayout: "oneRow", title: "Your Cart", bottomLineWidth: StyleSheet.hairlineWidth } as const;

/** How the navigator sets up the Cart's bar (src/navigation/index.tsx), on top of the tab strip's spacing. */
export interface CartTabBarOptions extends TabStripLook {
  /**
   * `oneRow` (the default): back, then the two tabs, in one row. `twoRows`: back and the title in the
   * first row, then the tabs across the whole width under them. (Not `layout`, which React Navigation
   * already gives a tab bar: the screen's size.)
   */
  barLayout?: "oneRow" | "twoRows";
  /** The title row's words, in `twoRows` only. Default: "Your Cart". */
  title?: string;
}

/**
 * The Cart's top bar, right under the status bar. The tabs' words are each tab screen's `options.title`
 * in the navigator. The count is the cart's items, once there are any. Back returns to where the shopper
 * was, or Home.
 *
 * - **`oneRow`**, the default (decided 2026-10-08, Head of Engineering: "Title in the tab but less space
 *   at top just max statusbar space"): back, then the two tabs, "Cart (2)" and "Items You Won", one line
 *   under both. It replaced a title row ("Your Cart (2)", the `SettingsHeader01` tile in `CartLayout`)
 *   above the tabs, which put the first line 147 points down.
 * - **`twoRows`**: back and the title, "Your Cart (2)", then the tabs under them, the line under the tabs.
 *   The count goes on the title, so the tab keeps its own words.
 */
export function CartTabBar({
  barLayout = DEFAULTS.barLayout,
  title = DEFAULTS.title,
  bottomLineWidth = DEFAULTS.bottomLineWidth,
  ...tabStrip
}: MaterialTopTabBarProps & CartTabBarOptions) {
  const insets = useSafeAreaInsets();
  const { theme, font, fontScaling } = useTheme();
  const { cart } = useCart();
  const count = cart?.totalQuantity ?? 0;
  const stack = tabStrip.navigation.getParent();
  const withCount = (words: string) => (count > 0 ? `${words} (${count})` : words);

  const goBack = () => {
    if (stack?.canGoBack()) stack.goBack();
    else stack?.navigate("Tabs", { screen: "Home" });
  };

  const backButton = (
    <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
      <Ionicons name="chevron-back" size={24} color={theme.colors.onBackground} />
    </Pressable>
  );

  if (barLayout === "twoRows") {
    return (
      <View style={{ paddingTop: insets.top, backgroundColor: theme.colors.background }}>
        <View style={styles.titleRow}>
          {backButton}
          <Text
            allowFontScaling={fontScaling}
            accessibilityRole="header"
            numberOfLines={1}
            style={[styles.title, { color: theme.colors.onBackground }, font("subheading", "600")]}
          >
            {withCount(title)}
          </Text>
        </View>
        <TopTabBar {...tabStrip} equalWidths bottomLineWidth={bottomLineWidth} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.bar,
        { paddingTop: insets.top, borderBottomWidth: bottomLineWidth, backgroundColor: theme.colors.background, borderBottomColor: "#E2E2E2" },
      ]}
    >
      {backButton}
      <View style={styles.tabs}>
        <TopTabBar
          {...tabStrip}
          equalWidths
          bordered={false}
          labelOf={(routeName, tabTitle) => (routeName === "CartItems" ? withCount(tabTitle) : tabTitle)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "flex-end", paddingRight: BACK },
  back: { width: BACK, height: BACK, alignItems: "center", justifyContent: "center" },
  tabs: { flex: 1 },
  titleRow: { flexDirection: "row", alignItems: "center", paddingRight: 12 },
  title: { flex: 1, fontSize: 15.75 },
  pressed: { opacity: 0.5 },
});
