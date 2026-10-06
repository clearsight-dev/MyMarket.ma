import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart } from "@tiledev/sdk-shopify";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { SettingsHeader01, type SettingsHeader01Props } from "@/components/modules";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults (`cartLayout.tile1`): production's left-aligned "Your Cart (n)", no cart button.
const HEADER: SettingsHeader01Props = { title: "Your Cart", titleAlign: "left", showCart: false };

/**
 * Wraps the Cart's top tabs (Cart, Items You Won) with the header pinned above them.
 *
 * Hook-free on purpose: React Navigation calls a screen's `layout` as a plain function inside the
 * navigator's own render (`useDescriptors`), so hooks here would become the root stack's, and opening
 * the Cart would change its hook count (React's "reading 'length'" crash, found 2026-10-04). It hands
 * straight to a component of its own. HomeLayout gets away without this only because Home is always
 * mounted.
 */
export default function CartLayout({ children }: { children: ReactNode }) {
  return <CartHeaderLayout>{children}</CartHeaderLayout>;
}

/**
 * The header: the title and the number of items in the cart, "Your Cart (2)", as production; just
 * "Your Cart" while it's empty. Back returns to where the shopper was, or Home.
 */
function CartHeaderLayout({ children }: { children: ReactNode }) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  const { cart } = useCart();
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();
  const header = useLLGroup(["cartLayout", "tile1"], HEADER, commonButtons.headers);
  const count = cart?.totalQuantity ?? 0;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="cartLayout.tile1"
        {...header}
        title={count > 0 && header.title ? `${header.title} (${count})` : header.title}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }))}
      />
      <View style={styles.tabs}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  tabs: { flex: 1 },
});
