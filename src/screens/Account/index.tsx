import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart, useCustomer, useStoreCredit } from "@tiledev/sdk-shopify";
import { usePushNotifications } from "@tiledev/sdk-tile-notification";
import { useCallback } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AccountProfile01,
  AppSettings01,
  AppVersion01,
  CustomerAccountDetails01,
  LogoutButton01,
  MenuAccordion01,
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
  type MenuAccordion01Props,
  type MenuHeader01Props,
  type MenuLink01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { useRequireSignIn } from "@/core/hooks/useRequireSignIn";
import { APP_INFO, useAppSettings, useLLGroup, useTheme } from "@/core/providers";
import { LANGUAGE_PAGE } from "@/config";
import { isStoreWebLink, openWebPage } from "@/core/services/storeLinks";
import { openScreenByName } from "@/navigation/tabPage";
import { openWebPageInApp } from "@/navigation/webPage";
import { deleteAccountLink as fillDeleteAccountLink } from "@/integrations/deleteAccountLink";
import { useProfilePhoto } from "@/integrations/shopperProfile";

const ROUTES: Record<CustomerAccountRow | AppSettingsRow, string> = {
  orderHistory: "OrderHistory",
  storeCredit: "StoreCredit",
  notificationHistory: "NotificationHistory",
  notifications: "Notifications",
  accessibility: "Accessibility",
};

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
const CONTACT_PAGE: MenuLink01Props = { url: APP_INFO.brand.contactUrl };
const LANGUAGE_ROW: MenuLink01Props = { icon: LANGUAGE_PAGE.icon, link: LANGUAGE_PAGE.link as MenuLink01Props["link"] };
const REWARDS_PAGE: MenuLink01Props = { url: APP_INFO.brand.rewardsUrl };
// The store's account-deletion request (a form or page): Apple requires an app where shoppers sign in to offer
// a way to delete the account (Guideline 5.1.1(v)). Empty `extra.brand.deleteAccountUrl`: no row (MenuLink01
// draws nothing without an address). As K-Marie's app offered it (2026-10-26).
const DELETE_ACCOUNT_PAGE: MenuLink01Props = { url: APP_INFO.brand.deleteAccountUrl };

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADER: SettingsHeader01Props = { title: "My Account" };
const ACCOUNT_HEADING: MenuHeader01Props = { title: "Account" };
const SETTINGS_HEADING: MenuHeader01Props = { title: "Settings" };
const LINKS_HEADING: MenuHeader01Props = { title: "Links" };
const CONTACT_LINK: MenuLink01Props = { label: "Contact Us" };
const LANGUAGE_LINK: MenuLink01Props = { label: "Language" };
// The store's policies, together under one heading; the list is what the store publishes, in each language.
const POLICIES: MenuAccordion01Props = { title: "Terms & Policies" };
const DELETE_ACCOUNT_LINK: MenuLink01Props = { label: "Delete my account" };

/**
 * Account, a bottom tab (the D2C base, 2026-10-26: no back, nowhere to go back to): who is signed in (or
 * Sign In), the account, settings and link rows, and Logout.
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
  const signIn = useRequireSignIn({ showsFailure: true });

  // The Settings panel's Common Buttons: each tile's default for these words and icons.

  const app = useAppSettings();

  // tile3 was the single menu tile, split into tile7–18 on 2026-10-02; its number isn't reused.
  const header = useLLGroup(["account", "tile1"], HEADER, {
    cartIcon: app.buttons.cartIcon,
    favoritesIcon: app.buttons.wishlistNotSavedIcon,
  });
  const profile = useLLGroup<AccountProfile01Props>(["account", "tile2"]);
  const accountHeading = useLLGroup(["account", "tile7"], ACCOUNT_HEADING);
  const accountDetails = useLLGroup<CustomerAccountDetails01Props>(["account", "tile8"]);
  const settingsHeading = useLLGroup(["account", "tile9"], SETTINGS_HEADING);
  const appSettings = useLLGroup<AppSettings01Props>(["account", "tile10"]);
  const languageLink = useLLGroup(["account", "tile20"], LANGUAGE_LINK, LANGUAGE_ROW);
  const categoriesLink = useLLGroup<MenuLink01Props>(["account", "tile21"]);
  const linksHeading = useLLGroup(["account", "tile11"], LINKS_HEADING);
  // tile12, tile14 and tile15 were the policies, a row each; their numbers aren't reused.
  const policies = useLLGroup(["account", "tile22"], POLICIES);
  const contactLink = useLLGroup(["account", "tile13"], CONTACT_LINK, CONTACT_PAGE);
  const rewardsLink = useLLGroup<MenuLink01Props>(["account", "tile16"], undefined, REWARDS_PAGE);
  const deleteAccountLink = useLLGroup(["account", "tile19"], DELETE_ACCOUNT_LINK, DELETE_ACCOUNT_PAGE);
  // Every build draws the deletion row (Apple 5.1.1(v), Play account deletion), even when the dashboard blanks its words.
  const deleteAccountFill = fillDeleteAccountLink(deleteAccountLink, APP_INFO.brand.deleteAccountUrl);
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

  // The store's own pages (policies) under the app's header; other sites (WhatsApp) in their app or the phone's browser.
  const openLink = (url: string, title?: string) => (isStoreWebLink(url) ? openWebPageInApp(nav, url, title) : openWebPage(url));

  const status = customer.restoring ? "restoring" : customer.loggedIn ? "signedIn" : "signedOut";
  // The profile photo (sdk-shopify 0.28; none on an older SDK, or a store without the photo service).
  const photo = useProfilePhoto();

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="account.tile1"
        {...header}
        cartCount={itemCount}
        onPressCart={() => nav.navigate("Cart")}
        onPressSearch={() => nav.navigate("Search")}
      />
      {/* "handled": the Edit Profile sheet is a Modal, and its touches still pass through this ScrollView. With
          the default ("never") a tap while the keyboard was up only closed it, so Update Profile's first tap
          was lost and nothing saved (DEL-4089). */}
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        testID="account-scroll"
      >
        <AccountProfile01
          llPath="account.tile2"
          {...profile}
          status={status}
          customer={customer.customer}
          busy={signIn.signingIn}
          error={signIn.failed}
          onPressSignIn={() => signIn.requireSignIn()}
          onSaveProfile={customer.updateProfile}
          photoUrl={photo.url}
          photoBusy={photo.busy}
          photoError={photo.error}
          {...(photo.available ? { onChoosePhoto: () => void photo.choose(), onRemovePhoto: () => void photo.remove() } : {})}
        />
        <MenuHeader01 llPath="account.tile7" {...accountHeading} />
        <CustomerAccountDetails01
          llPath="account.tile8"
          {...accountDetails}
          // An app with no store credit (no `extra.storeCredit`) has no row to open: the page would only say it
          // couldn't load.
          {...(credit.source === null ? { showStoreCredit: false } : {})}
          // The balance the app's source can read for this shopper; none while signed out.
          storeCredit={credit.balance}
          // The shopper's own pages: signed out, sign-in first, then the page they asked for.
          onPressRow={(row) => signIn.requireSignIn(() => nav.navigate(ROUTES[row]))}
        />
        <MenuHeader01 llPath="account.tile9" {...settingsHeading} />
        <AppSettings01
          llPath="account.tile10"
          {...appSettings}
          notificationsOn={push.permission === null ? null : push.enabled}
          onPressRow={(row) => nav.navigate(ROUTES[row])}
        />
        <MenuLink01 llPath="account.tile20" {...languageLink} onOpenScreen={(screen) => openScreenByName(nav, screen)} />
        <MenuLink01 llPath="account.tile21" {...categoriesLink} onOpenScreen={(screen) => openScreenByName(nav, screen)} />
        <MenuHeader01 llPath="account.tile11" {...linksHeading} />
        <MenuLink01
          llPath="account.tile13"
          {...contactLink}
          onPress={(url) => openLink(url, contactLink.label)}
          onOpenCollection={(handle) => nav.navigate("Collection", { handle })}
          onOpenProduct={(handle) => nav.navigate("Product", { handle })}
          onOpenScreen={(screen) => openScreenByName(nav, screen)}
        />
        <MenuAccordion01
          llPath="account.tile22"
          {...policies}
          onPress={(handle) => nav.navigate("Collection", { handle })}
          onPressUrl={(url) => openLink(url, policies.items?.find((item) => item.link?.type === "page" && item.link.url === url)?.title)}
          onOpenProduct={(handle) => nav.navigate("Product", { handle })}
          onOpenScreen={(screen) => openScreenByName(nav, screen)}
        />
        <MenuLink01
          llPath="account.tile16"
          {...rewardsLink}
          onPress={(url) => openLink(url, rewardsLink.label)}
          onOpenCollection={(handle) => nav.navigate("Collection", { handle })}
          onOpenProduct={(handle) => nav.navigate("Product", { handle })}
          onOpenScreen={(screen) => openScreenByName(nav, screen)}
        />
        <MenuLink01
          llPath="account.tile19"
          {...deleteAccountLink}
          {...deleteAccountFill}
          onPress={(url) => openLink(url, deleteAccountLink.label)}
          onOpenCollection={(handle) => nav.navigate("Collection", { handle })}
          onOpenProduct={(handle) => nav.navigate("Product", { handle })}
          onOpenScreen={(screen) => openScreenByName(nav, screen)}
        />
        {/* It asks before signing out: the confirmation is part of the tile (§6.2 rule 13). */}
        <LogoutButton01
          llPath="account.tile17"
          {...logoutButton}
          signedIn={customer.loggedIn}
          onConfirmLogout={customer.logout}
        />
        <AppVersion01 llPath="account.tile18" {...version} version={APP_INFO.version} refNumber={APP_INFO.refNumber} />
      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
