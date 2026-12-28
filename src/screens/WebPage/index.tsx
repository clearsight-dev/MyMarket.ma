import { useIsFocused, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { useCart } from "@tiledev/sdk-shopify";
import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SettingsHeader01, WebPage01, type SettingsHeader01Props, type WebPage01Props } from "@/components/modules";
import { inAppLanguage, openWebPage } from "@/core/services/storeLinks";
import { APP_INFO, useAppSettings, useLLGroup, useTheme } from "@/core/providers";
import { tabPage } from "@/navigation/tabPage";

type WebPageRoute = RouteProp<{ WebPage: { url?: string; title?: string } }, "WebPage">;

/**
 * A page of the store's website in the app's own frame (2026-10-19): the app's header over the page, the
 * website's own header and footer hidden when the PM lists them (`WebPage01`'s `hiddenSelectors`). An
 * app's `openWebPageInApp` opens it (src/navigation/webPage.ts); the base's own links keep the in-app
 * browser (docs/ARCHITECTURE.md §9). The `page?url=…` link opens only the store's own pages.
 *
 * The bar's title is the route's, else the page's own title once it has loaded. Back goes back inside the
 * page first (the bar's and Android's), then leaves: to where the shopper was, or Home from a link. A link
 * to another site, an email or a phone number opens on the phone (`openWebPage`); the store's own domains
 * (`APP_INFO.storeWebHosts`) count as the page's site.
 */
export default function WebPage() {
  const { theme } = useTheme();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { url, title } = useRoute<WebPageRoute>().params ?? {};
  const screenOnShow = useIsFocused();
  const { itemCount } = useCart();
  // The page's own title once loaded: the bar's when the route gives none.
  const [pageTitle, setPageTitle] = useState("");
  // Whether the page has an earlier page; while it has, each press of the bar's back is a new count the
  // page goes back on.
  const [canGoBackInPage, setCanGoBackInPage] = useState(false);
  const [backPressCount, setBackPressCount] = useState(0);
  // Android draws edge to edge: the page clears its navigation bar, as Checkout's does. iOS's web view
  // keeps its own content clear of the home indicator.
  const insets = useSafeAreaInsets();
  const androidBottom = Platform.OS === "android" ? insets.bottom : 0;
  // The Settings panel's Common Buttons: the header's cart icon, should a PM show the cart.
  const app = useAppSettings();
  const header = useLLGroup<Partial<SettingsHeader01Props>>(["webPage", "tile1"], undefined, {
    cartIcon: app.buttons.cartIcon,
    favoritesIcon: app.buttons.wishlistNotSavedIcon,
  });
  const page = useLLGroup<Partial<WebPage01Props>>(["webPage", "tile2"]);
  const routeTitle = typeof title === "string" ? title.trim() : "";

  const goBack = () => {
    if (canGoBackInPage) {
      setBackPressCount((count) => count + 1);
      return;
    }
    if (nav.canGoBack()) nav.goBack();
    else nav.navigate("Tabs", tabPage("Home"));
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background, paddingBottom: androidBottom }]}>
      <SettingsHeader01
        llPath="webPage.tile1"
        {...header}
        title={routeTitle || pageTitle}
        cartCount={itemCount}
        onBack={goBack}
        onPressCart={() => nav.navigate("Cart")}
      />
      <WebPage01
        llPath="webPage.tile2"
        {...page}
        url={url ? inAppLanguage(url) : null}
        sameSiteHosts={APP_INFO.storeWebHosts}
        screenOnShow={screenOnShow}
        backPressCount={backPressCount}
        onPageTitle={setPageTitle}
        onCanGoBackChange={setCanGoBackInPage}
        onOpenOutside={openWebPage}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
