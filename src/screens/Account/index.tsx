import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart, useCustomer, useSignIn, useStoreCredit } from "@tiledev/sdk-shopify";
import { useCallback } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AccountProfile01,
  AppSettings01,
  AppVersion01,
  CustomerAccountDetails01,
  LogoutButton01,
  MenuHeader01,
  MenuLink01,
  SettingsHeader01,
  type AccountProfile01Props,
  type AppSettings01Props,
  type AppSettingsRow,
  type AppVersion01Props,
  type CustomerAccountDetails01Props,
  type CustomerAccountRow,
  type LogoutButton01Props,
  type MenuHeader01Props,
  type MenuLink01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { APP_VERSION, BRAND, REF_NUMBER } from "@/config";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";
import { openWebPage } from "@/core/services/storeLinks";
import { usePushNotifications } from "@/core/hooks/notifications";

const ROUTES: Record<CustomerAccountRow | AppSettingsRow, string> = {
  orderHistory: "OrderHistory",
  storeCredit: "StoreCredit",
  notificationHistory: "NotificationHistory",
  notifications: "Notifications",
  accessibility: "Accessibility",
};

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
const PRIVACY_POLICY_PAGE: MenuLink01Props = { url: BRAND.privacyPolicyUrl };
const CONTACT_PAGE: MenuLink01Props = { url: BRAND.contactUrl };
const SHIPPING_POLICY_PAGE: MenuLink01Props = { url: BRAND.shippingPolicyUrl };
const REFUND_POLICY_PAGE: MenuLink01Props = { url: BRAND.refundPolicyUrl };
const REWARDS_PAGE: MenuLink01Props = { url: BRAND.rewardsUrl };

// The store's own pages (policies, contact) in the in-app browser: the app owns the store's domain, so
// the phone would hand them back to the app (src/core/services/storeLinks.ts). Other sites in the phone's browser.
const openLink = openWebPage;

/**
 * Account: who is signed in (or Sign In), the account, settings and link rows, and Logout.
 *
 * Signing in is sdk-shopify's (`useCustomer`, `useSignIn`). The app offers one sign-in at a time, chosen
 * in the Live Layer (`settings.auth.method`): Shopify's web sign-in for shoppers, as in production, in
 * the system sheet or, by `settings.auth.signInSurface`, inside the app; or email and password while a
 * build is in App Store review. The Edit Profile sheet in `AccountProfile01` saves through
 * `updateProfile`, whose "Profile updated" is the SDK's alert (`auth.profileUpdated`).
 */
export default function Account() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { itemCount } = useCart();
  const customer = useCustomer();
  const credit = useStoreCredit();
  // The Notifications row's pill: push on or off on this phone, none until known (and never on web).
  const push = usePushNotifications();
  const signIn = useSignIn({ onOpenSignInPage: (method) => nav.navigate("SignIn", { method }) });

  // The Settings panel's Common Buttons: each tile's default for these words and icons.

  const commonButtons = useCommonButtons();

  // tile3 was the single menu tile, split into tile7–18 on 2026-10-02; its number isn't reused.
  const header = useLLGroup<SettingsHeader01Props>(["account", "tile1"], undefined, commonButtons.headers);
  const profile = useLLGroup<AccountProfile01Props>(["account", "tile2"]);
  const accountHeading = useLLGroup<MenuHeader01Props>(["account", "tile7"]);
  const accountDetails = useLLGroup<CustomerAccountDetails01Props>(["account", "tile8"]);
  const settingsHeading = useLLGroup<MenuHeader01Props>(["account", "tile9"]);
  const appSettings = useLLGroup<AppSettings01Props>(["account", "tile10"]);
  const linksHeading = useLLGroup<MenuHeader01Props>(["account", "tile11"]);
  const policyLink = useLLGroup<MenuLink01Props>(["account", "tile12"], undefined, PRIVACY_POLICY_PAGE);
  const contactLink = useLLGroup<MenuLink01Props>(["account", "tile13"], undefined, CONTACT_PAGE);
  const shippingLink = useLLGroup<MenuLink01Props>(["account", "tile14"], undefined, SHIPPING_POLICY_PAGE);
  const returnsLink = useLLGroup<MenuLink01Props>(["account", "tile15"], undefined, REFUND_POLICY_PAGE);
  const rewardsLink = useLLGroup<MenuLink01Props>(["account", "tile16"], undefined, REWARDS_PAGE);
  const logoutButton = useLLGroup<LogoutButton01Props>(["account", "tile17"]);
  const version = useLLGroup<AppVersion01Props>(["account", "tile18"]);

  // On focus, not mount: this screen stays in the stack, and a balance from the first visit goes stale.
  const { loggedIn, refresh } = customer;
  const refreshCredit = credit.refresh;
  useFocusEffect(
    useCallback(() => {
      if (!loggedIn) return;
      refresh().catch(() => undefined);
      void refreshCredit();
    }, [loggedIn, refresh, refreshCredit]),
  );

  const status = customer.restoring ? "restoring" : customer.loggedIn ? "signedIn" : "signedOut";

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="account.tile1"
        {...header}
        cartCount={itemCount}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }))}
        onPressCart={() => nav.navigate("Cart")}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }} showsVerticalScrollIndicator={false}>
        <AccountProfile01
          llPath="account.tile2"
          {...profile}
          status={status}
          customer={customer.customer}
          busy={signIn.signingIn}
          error={signIn.failed}
          onPressSignIn={signIn.start}
          onSaveProfile={customer.updateProfile}
        />
        <MenuHeader01 llPath="account.tile7" {...accountHeading} />
        <CustomerAccountDetails01
          llPath="account.tile8"
          {...accountDetails}
          // The balance the app's source can read for this shopper; none while signed out.
          storeCredit={credit.balance}
          onPressRow={(row) => nav.navigate(ROUTES[row])}
        />
        <MenuHeader01 llPath="account.tile9" {...settingsHeading} />
        <AppSettings01
          llPath="account.tile10"
          {...appSettings}
          notificationsOn={push.permission === null ? null : push.enabled}
          onPressRow={(row) => nav.navigate(ROUTES[row])}
        />
        <MenuHeader01 llPath="account.tile11" {...linksHeading} />
        <MenuLink01 llPath="account.tile12" {...policyLink} onPress={openLink} />
        <MenuLink01 llPath="account.tile13" {...contactLink} onPress={openLink} />
        <MenuLink01 llPath="account.tile14" {...shippingLink} onPress={openLink} />
        <MenuLink01 llPath="account.tile15" {...returnsLink} onPress={openLink} />
        <MenuLink01 llPath="account.tile16" {...rewardsLink} onPress={openLink} />
        {/* It asks before signing out: the confirmation is part of the tile (§6.2 rule 13). */}
        <LogoutButton01
          llPath="account.tile17"
          {...logoutButton}
          signedIn={customer.loggedIn}
          onConfirmLogout={customer.logout}
        />
        <AppVersion01 llPath="account.tile18" {...version} version={APP_VERSION} refNumber={REF_NUMBER} />
      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
