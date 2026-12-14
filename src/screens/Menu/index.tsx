import { StackActions, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { openWebPage } from "@tiledev/sdk-shopify";
import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  MenuAccordion01,
  MenuHeader01,
  MenuLink01,
  type MenuAccordion01Props,
  type MenuHeader01Props,
  type MenuLink01Props,
} from "@/components/modules";
import { useBrandLogo, useLLGroup, useTheme } from "@/core/providers";
import { screenForLink } from "@/navigation/screenForLink";

/**
 * The slide-out shopping menu (fleet-lift-2 story 24: Resort to Style's RtsMenu, e0a2976, as O'Reilly's Boutique
 * named it): the store's menu in a panel that slides in from the left over the dimmed screen, opened by a tab
 * header's menu button (StoreHeader01 `onPressMenu`). The panel is this screen's own frame, every row a tile beside
 * the others (a tile holds no tiles): MenuHeader01's top row, then seven groups and 17 links. The words and where
 * each row goes are the store's, published.
 */
export default function Menu() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  const brandLogo = useBrandLogo();
  const insets = useSafeAreaInsets();
  const panelWidth = useWindowDimensions().width * 0.9;
  const translateX = useRef(new Animated.Value(-panelWidth)).current;

  const header = useLLGroup<MenuHeader01Props>(["menu", "tile1"]);
  const t2 = useLLGroup<MenuAccordion01Props>(["menu", "tile2"]);
  const t3 = useLLGroup<MenuAccordion01Props>(["menu", "tile3"]);
  const t4 = useLLGroup<MenuAccordion01Props>(["menu", "tile4"]);
  const t5 = useLLGroup<MenuAccordion01Props>(["menu", "tile5"]);
  const t6 = useLLGroup<MenuAccordion01Props>(["menu", "tile6"]);
  const t7 = useLLGroup<MenuAccordion01Props>(["menu", "tile7"]);
  const t8 = useLLGroup<MenuAccordion01Props>(["menu", "tile8"]);
  const t9 = useLLGroup<MenuLink01Props>(["menu", "tile9"]);
  const t10 = useLLGroup<MenuLink01Props>(["menu", "tile10"]);
  const t11 = useLLGroup<MenuLink01Props>(["menu", "tile11"]);
  const t12 = useLLGroup<MenuLink01Props>(["menu", "tile12"]);
  const t13 = useLLGroup<MenuLink01Props>(["menu", "tile13"]);
  const t14 = useLLGroup<MenuLink01Props>(["menu", "tile14"]);
  const t15 = useLLGroup<MenuLink01Props>(["menu", "tile15"]);
  const t16 = useLLGroup<MenuLink01Props>(["menu", "tile16"]);
  const t17 = useLLGroup<MenuLink01Props>(["menu", "tile17"]);
  const t18 = useLLGroup<MenuLink01Props>(["menu", "tile18"]);
  const t19 = useLLGroup<MenuLink01Props>(["menu", "tile19"]);
  const t20 = useLLGroup<MenuLink01Props>(["menu", "tile20"]);
  const t21 = useLLGroup<MenuLink01Props>(["menu", "tile21"]);
  const t22 = useLLGroup<MenuLink01Props>(["menu", "tile22"]);
  const t23 = useLLGroup<MenuLink01Props>(["menu", "tile23"]);
  const t24 = useLLGroup<MenuLink01Props>(["menu", "tile24"]);
  const t25 = useLLGroup<MenuLink01Props>(["menu", "tile25"]);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (cancelled) return;
      if (reduced) translateX.setValue(0);
      else Animated.timing(translateX, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }).catch(() => {
      // A failed read still shows the panel, without the slide.
      if (!cancelled) translateX.setValue(0);
    });
    return () => {
      cancelled = true;
    };
  }, [translateX]);

  const close = () => nav.goBack();
  // Replaced, so back from the collection returns to the tab, not the menu.
  const openCollection = (handle: string) => nav.dispatch(StackActions.replace("Collection", { handle }));
  const openProduct = (handle: string) => nav.dispatch(StackActions.replace("Product", { handle }));
  // The store's products and collections open their screens; any other page opens over the menu.
  const openLink = (url: string) => {
    const to = screenForLink(url);
    if (to?.route === "Collection" || to?.route === "Product") nav.dispatch(StackActions.replace(to.route, to.params));
    else openWebPage(url);
  };
  const openScreen = (name: string) => nav.navigate(name);
  const ACCORDION_OPENS = { onPress: openCollection, onPressUrl: openLink, onOpenProduct: openProduct, onOpenScreen: openScreen };
  const LINK_OPENS = { onPress: openLink, onOpenCollection: openCollection, onOpenProduct: openProduct, onOpenScreen: openScreen };

  return (
    <View style={styles.root}>
      <Pressable testID="menu-backdrop" accessible={false} importantForAccessibility="no" onPress={close} style={styles.backdrop} />
      <Animated.View
        accessibilityViewIsModal
        style={[styles.panel, { width: panelWidth, backgroundColor: theme.colors.background, transform: [{ translateX }] }]}
      >
        <MenuHeader01 llPath="menu.tile1" {...header} logo={brandLogo?.uri} logoWidth={brandLogo?.size} onClose={close} />
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}>
          <MenuAccordion01 llPath="menu.tile2" {...t2} {...ACCORDION_OPENS} />
          <MenuAccordion01 llPath="menu.tile3" {...t3} {...ACCORDION_OPENS} />
          <MenuAccordion01 llPath="menu.tile4" {...t4} {...ACCORDION_OPENS} />
          <MenuAccordion01 llPath="menu.tile5" {...t5} {...ACCORDION_OPENS} />
          <MenuAccordion01 llPath="menu.tile6" {...t6} {...ACCORDION_OPENS} />
          <MenuAccordion01 llPath="menu.tile7" {...t7} {...ACCORDION_OPENS} />
          <MenuAccordion01 llPath="menu.tile8" {...t8} {...ACCORDION_OPENS} />
          <MenuLink01 llPath="menu.tile9" {...t9} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile10" {...t10} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile11" {...t11} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile12" {...t12} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile13" {...t13} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile14" {...t14} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile15" {...t15} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile16" {...t16} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile17" {...t17} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile18" {...t18} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile19" {...t19} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile20" {...t20} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile21" {...t21} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile22" {...t22} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile23" {...t23} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile24" {...t24} {...LINK_OPENS} />
          <MenuLink01 llPath="menu.tile25" {...t25} {...LINK_OPENS} />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: "row" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.3)" },
  panel: { height: "100%" },
});
