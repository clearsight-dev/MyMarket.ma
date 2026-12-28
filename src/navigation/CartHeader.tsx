import { Ionicons } from "@expo/vector-icons";
import type { NativeStackHeaderProps } from "@react-navigation/native-stack";
import { useCart } from "@tiledev/sdk-shopify";
import { I18nManager, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tr, useTheme } from "@/core/providers";
import { tabPage } from "./tabPage";

/** The back button's size. */
const BACK = 44;

/** The title when the navigator gives none. */
const DEFAULT_TITLE = "Your Cart";

/**
 * The Cart's top bar, right under the status bar (navigation code, as the Cart's bar has been since
 * 2026-10-08): back, then the title with the cart's count once there is anything in it, "Your Cart (2)",
 * and a hairline under both. The title is the route's `options.title` in the navigator. Back returns to
 * where the shopper was, or Home when there is nothing behind (the Cart opened from a link).
 *
 * The Cart is the shopping cart alone (decided 2026-10-26, docs/D2C.md).
 */
export function CartHeader({ navigation, options }: NativeStackHeaderProps) {
  const insets = useSafeAreaInsets();
  const { theme, font, fontScaling } = useTheme();
  const { cart } = useCart();
  const count = cart?.totalQuantity ?? 0;
  const title = tr(options.title || DEFAULT_TITLE);

  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate("Tabs", tabPage("Home"));
  };

  return (
    <View
      style={[
        styles.bar,
        { paddingTop: insets.top, backgroundColor: theme.colors.background, borderBottomColor: "#E2E2E2" },
      ]}
    >
      <Pressable accessibilityRole="button" accessibilityLabel={tr("Go back")} onPress={goBack} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <Ionicons name={I18nManager.isRTL ? "chevron-forward" : "chevron-back"} size={24} color={theme.colors.onBackground} />
      </Pressable>
      <Text
        allowFontScaling={fontScaling}
        accessibilityRole="header"
        numberOfLines={1}
        style={[styles.title, { color: theme.colors.onBackground }, font("subheading", "600")]}
      >
        {count > 0 ? `${title} (${count})` : title}
      </Text>
    </View>
  );
}

/** The Cart tab's bar: the title and count, centred, with no back (a tab has nothing behind it). */
export function CartTabHeader() {
  const insets = useSafeAreaInsets();
  const { theme, font, fontScaling } = useTheme();
  const { cart } = useCart();
  const count = cart?.totalQuantity ?? 0;
  const title = tr(DEFAULT_TITLE);
  return (
    <View style={[styles.bar, styles.tabBar, { paddingTop: insets.top, backgroundColor: theme.colors.background, borderBottomColor: "#EEEEEE" }]}>
      <Text allowFontScaling={fontScaling} accessibilityRole="header" numberOfLines={1} style={[styles.tabTitle, { color: theme.colors.onBackground }, font("subheading", "500")]}>
        {count > 0 ? `${title} (${count})` : title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: { justifyContent: "center", paddingLeft: 12, paddingBottom: 2 },
  tabTitle: { fontSize: 18, lineHeight: BACK },
  bar: { flexDirection: "row", alignItems: "center", paddingRight: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { width: BACK, height: BACK, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontSize: 15.75 },
  pressed: { opacity: 0.5 },
});
