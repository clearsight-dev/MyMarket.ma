import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StyleSheet, View } from "react-native";
import {
  EmptyState01,
  NotificationList01,
  SettingsHeader01,
  type EmptyState01Props,
  type NotificationList01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { NOTIFICATION_HISTORY_URL } from "@/config";
import { useNotificationHistoryPage } from "@/core/hooks/notifications";
import { useLLGroup, useTheme } from "@/core/providers";
import { openPushLink, pushLinkDestination } from "@/navigation/pushLinks";

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADER: SettingsHeader01Props = { title: "Notifications" };
const EMPTY: EmptyState01Props = {
  title: "No notifications yet",
  message: "Offers, live sale reminders and product drops will show up here.",
};

/**
 * What the store has sent, newest first: the store header's bell opens it. The list is the scroller;
 * the empty state shows when nothing has been sent.
 *
 * sdk-tile-notification's `useNotificationHistoryPage` (0.5, "Way 1"): pull to refresh; the bell's count
 * cleared while the list is on screen; a failed first load is the list's Retry (production showed the
 * empty state, as if nothing had been sent); a failed refresh keeps the list. A push whose link leads
 * somewhere in the app opens it (`pushLinks`). Back returns to where the shopper was, or Home from a
 * link (production fell back to Account, though the screen opens from the store header).
 */
export default function NotificationHistory() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const history = useNotificationHistoryPage({ historyUrl: NOTIFICATION_HISTORY_URL, storage: AsyncStorage });
  useFocusEffect(history.viewed);
  const header = useLLGroup(["notificationHistory", "tile1"], HEADER);
  const empty = useLLGroup(["notificationHistory", "tile2"], EMPTY);
  const list = useLLGroup<Partial<NotificationList01Props>>(["notificationHistory", "tile3"]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="notificationHistory.tile1"
        {...header}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }))}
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
        canOpen={(notification) => pushLinkDestination(notification.link) !== null}
        onOpen={(notification) => openPushLink(nav, notification.link)}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
