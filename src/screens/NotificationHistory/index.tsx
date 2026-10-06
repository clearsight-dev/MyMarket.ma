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
import { useNotificationHistoryPage } from "@/core/hooks/useNotificationHistoryPage";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`notificationHistory.tile<N>`), in production's words.
const HEADER: SettingsHeader01Props = { title: "Notifications", showCart: false, showDivider: false };
const EMPTY: EmptyState01Props = {
  icon: "notifications-outline",
  title: "No notifications yet",
  message: "Offers, live sale reminders and product drops will show up here.",
};
const LIST: Partial<NotificationList01Props> = {};

/**
 * What the store has sent, newest first: the store header's bell opens it. The list is the scroller;
 * the empty state shows when nothing has been sent. `useNotificationHistoryPage` wires both.
 */
export default function NotificationHistory() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const page = useNotificationHistoryPage();
  const header = useLLGroup(["notificationHistory", "tile1"], HEADER);
  const empty = useLLGroup(["notificationHistory", "tile2"], EMPTY);
  const list = useLLGroup(["notificationHistory", "tile3"], LIST);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01 llPath="notificationHistory.tile1" {...header} {...page.header} />
      <EmptyState01 llPath="notificationHistory.tile2" {...empty} {...page.empty} />
      <NotificationList01 llPath="notificationHistory.tile3" {...list} {...page.list} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
