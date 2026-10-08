import { Ionicons } from "@expo/vector-icons";
import type { MaterialTopTabBarProps } from "@react-navigation/material-top-tabs";
import { useCart } from "@tiledev/sdk-shopify";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";
import { TopTabBar } from "./TopTabBar";

/** The back button's size, and the room kept at the right so the tabs sit in the middle. */
const BACK = 44;

/**
 * The Cart's top bar: back, then the two tabs, "Cart (2)" and "Items You Won", in one row right under
 * the status bar (decided 2026-10-08, Head of Engineering: "Title in the tab but less space at top just
 * max statusbar space"). It replaced a title row ("Your Cart (2)", the `SettingsHeader01` tile in
 * `CartLayout`) above the tabs, which put the first line 147 points down. The count is the cart's
 * items, on the Cart tab once there are any. Back returns to where the shopper was, or Home.
 */
export function CartTabBar(props: MaterialTopTabBarProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { cart } = useCart();
  const count = cart?.totalQuantity ?? 0;
  const stack = props.navigation.getParent();

  const goBack = () => {
    if (stack?.canGoBack()) stack.goBack();
    else stack?.navigate("Tabs", { screen: "Home" });
  };

  return (
    <View style={[styles.bar, { paddingTop: insets.top, backgroundColor: theme.colors.background, borderBottomColor: theme.colors.border }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <Ionicons name="chevron-back" size={24} color={theme.colors.text} />
      </Pressable>
      <View style={styles.tabs}>
        <TopTabBar
          {...props}
          equalWidths
          bordered={false}
          labelOf={(routeName, title) => (routeName === "CartItems" && count > 0 ? `${title} (${count})` : title)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "flex-end", paddingRight: BACK, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { width: BACK, height: BACK, alignItems: "center", justifyContent: "center" },
  tabs: { flex: 1 },
  pressed: { opacity: 0.5 },
});
