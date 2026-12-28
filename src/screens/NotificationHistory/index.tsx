import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useNotificationHistoryPage } from "@tiledev/sdk-tile-notification";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Linking, StyleSheet, View } from "react-native";
import {
  EmptyState01,
  NotificationList01,
  SettingsHeader01,
  type EmptyState01Props,
  type NotificationList01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { APP_INFO, useLLGroup, useTheme } from "@/core/providers";
import { notificationTarget, openWebPage } from "@/core/services/storeLinks";
import { tabPage } from "@/navigation/tabPage";

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADER: SettingsHeader01Props = { title: "Notifications" };
const EMPTY: EmptyState01Props = {
  title: "No notifications yet",
  message: "Offers and product drops will show up here.",
};

/**
 * What the store has sent, newest first: the store header's bell opens it. The list is the scroller;
 * the empty state shows when nothing has been sent.
 *
 * sdk-tile-notification's `useNotificationHistoryPage` (0.5, "Way 1"): pull to refresh; the bell's count
 * cleared while the list is on screen; a failed first load is the list's Retry (production showed the
 * empty state, as if nothing had been sent); a failed refresh keeps the list. A push whose link leads
 * somewhere (a product, a collection, a page) has an arrow and opens it (`notificationTarget`). A live show's link (`live-selling/…`) opens nothing: the D2C base has no live selling
 * (docs/D2C.md), so its row isn't a button. Back returns to where the shopper was, or Home from a
 * link (production fell back to Account, though the screen opens from the store header). A notification
 * with no image shows the app's own icon in its place (`APP_INFO.icon`, ENG-949, 2026-10-22), unless the PM
 * gives the list a picture of its own.
 */
export default function NotificationHistory() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const history = useNotificationHistoryPage();
  const openLink = (link: string | null) => {
    const to = notificationTarget(link);
    if (to?.kind === "product") nav.navigate("Product", { handle: to.handle });
    if (to?.kind === "collection") nav.navigate("Collection", { handle: to.handle });
    if (to?.kind === "page") openWebPage(to.url);
    // Another of the app's pages (the cart, a blog): through the app's own links, as the push itself opens it.
    if (to?.kind === "appLink") Linking.openURL(to.url).catch(() => undefined);
  };
  useFocusEffect(history.viewed);
  const header = useLLGroup(["notificationHistory", "tile1"], HEADER);
  const empty = useLLGroup(["notificationHistory", "tile2"], EMPTY);
  const list = useLLGroup<Partial<NotificationList01Props>>(["notificationHistory", "tile3"]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="notificationHistory.tile1"
        {...header}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", tabPage("Home")))}
      />
      <EmptyState01 llPath="notificationHistory.tile2" {...empty} visible={history.status === "empty"} />
      <NotificationList01
        llPath="notificationHistory.tile3"
        {...list}
        hidden={history.status === "empty"}
        notifications={history.notifications}
        loading={history.status === "loading"}
        error={history.status === "failed"}
        onRetry={history.refresh}
        refreshing={history.refreshing}
        onRefresh={history.pullToRefresh}
        canOpen={(notification) => notificationTarget(notification.link) !== null}
        onOpen={(notification) => openLink(notification.link)}
        bottomInset={insets.bottom}
        appIcon={APP_INFO.icon}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
