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

// Live Layer defaults, one per tile instance (`account.tile<N>`). tile3 was the single menu tile,
// split into tile7–18 on 2026-10-02; its number isn't reused.
// Amore's account page: no cart in the bar, and its rows divided in ink (2026-10-05).
const HEADER: SettingsHeader01Props = { title: "My Account", showCart: false };
const PROFILE: AccountProfile01Props = {};
const ACCOUNT_HEADING: MenuHeader01Props = { title: "Account" };
const ACCOUNT_DETAILS: CustomerAccountDetails01Props = { dividerColor: "colors.text" };
const SETTINGS_HEADING: MenuHeader01Props = { title: "Settings" };
const APP_SETTINGS: AppSettings01Props = { dividerColor: "colors.text" };
const LINKS_HEADING: MenuHeader01Props = { title: "Links" };
// Production's links, in its order. Each is its own tile, so a PM edits, hides or adds one alone.
const POLICY_LINK: MenuLink01Props = { label: "App Policy", url: BRAND.privacyPolicyUrl, dividerColor: "colors.text" };
const CONTACT_LINK: MenuLink01Props = { label: "Contact Us", url: BRAND.contactUrl, dividerColor: "colors.text" };
const SHIPPING_LINK: MenuLink01Props = { label: "Shipping", url: BRAND.shippingPolicyUrl, dividerColor: "colors.text" };
const RETURNS_LINK: MenuLink01Props = { label: "Returns", url: BRAND.refundPolicyUrl, dividerColor: "colors.text" };
// The rewards link has no words by default, so it shows nothing until a store gives it its own (Live Layer
// `account.tile16.label`) and a page (`extra.brand.rewardsUrl`). It said old Amore's "WIN A CAR!" until 2026-10-19.
const REWARDS_LINK: MenuLink01Props = { label: "", url: BRAND.rewardsUrl, dividerColor: "colors.text" };
const LOGOUT_BUTTON: LogoutButton01Props = {};
const VERSION: AppVersion01Props = {};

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

  const header = useLLGroup(["account", "tile1"], HEADER, commonButtons.settingsHeader);
  const profile = useLLGroup(["account", "tile2"], PROFILE);
  const accountHeading = useLLGroup(["account", "tile7"], ACCOUNT_HEADING);
  const accountDetails = useLLGroup(["account", "tile8"], ACCOUNT_DETAILS);
  const settingsHeading = useLLGroup(["account", "tile9"], SETTINGS_HEADING);
  const appSettings = useLLGroup(["account", "tile10"], APP_SETTINGS);
  const linksHeading = useLLGroup(["account", "tile11"], LINKS_HEADING);
  const policyLink = useLLGroup(["account", "tile12"], POLICY_LINK);
  const contactLink = useLLGroup(["account", "tile13"], CONTACT_LINK);
  const shippingLink = useLLGroup(["account", "tile14"], SHIPPING_LINK);
  const returnsLink = useLLGroup(["account", "tile15"], RETURNS_LINK);
  const rewardsLink = useLLGroup(["account", "tile16"], REWARDS_LINK);
  const logoutButton = useLLGroup(["account", "tile17"], LOGOUT_BUTTON);
  const version = useLLGroup(["account", "tile18"], VERSION);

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
