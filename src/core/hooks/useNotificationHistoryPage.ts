import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { NOTIFICATION_HISTORY_URL } from "@/config";
import { useNotificationHistory } from "@/core/notifications";

type Destination =
  | { route: "Product" | "Collection"; params: { handle: string } }
  | { route: "Live"; params: { streamId: string } };

/**
 * Where a push's link leads in the app, from its `app_url` (either scheme). Products and collections
 * open their pages. A live show's (`live-selling/<streamId>`, every push sent so far) opens the Live
 * screen, which goes on to the show's recording when it has ended, or to the Live tab when there is
 * neither (`useLivePage`, as production). The query and fragment are dropped, which production didn't
 * do (`products/foo?variant=1` became the handle `foo?variant=1`).
 */
export function destinationOf(link: string | null): Destination | null {
  if (!link) return null;
  const at = link.indexOf("://");
  if (at < 0) return null;
  const [kind, value] = link.slice(at + 3).split(/[?#]/)[0].split("/");
  if (!value) return null;
  const id = decodeURIComponent(value);
  if (kind === "products") return { route: "Product", params: { handle: id } };
  if (kind === "collections") return { route: "Collection", params: { handle: id } };
  if (kind === "live-selling") return { route: "Live", params: { streamId: id } };
  return null;
}

/**
 * Everything the NotificationHistory screen wires: the store's sent pushes (sdk-tile-notification's
 * `useNotificationHistory`), pull-to-refresh, and the bell's count cleared while the list is on
 * screen. The bell in the store header opens it.
 *
 * - **Nothing sent yet:** the empty state. **A failed first load:** the list's Retry (production
 *   showed the empty state, as if nothing had been sent). A failed refresh keeps the list.
 * - **Back** returns to where the shopper was, or Home when opened straight from a link (production
 *   fell back to Account, though the screen opens from the store header).
 */
export function useNotificationHistoryPage() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const history = useNotificationHistory({ historyUrl: NOTIFICATION_HISTORY_URL, storage: AsyncStorage });
  const [refreshing, setRefreshing] = useState(false);
  const { notifications, loading, error, refresh, markSeen } = history;

  // Seen once shown: the bell's count goes to 0 while the list is on screen.
  useFocusEffect(
    useCallback(() => {
      if (notifications.length) void markSeen();
    }, [notifications, markSeen]),
  );

  async function pullToRefresh() {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }

  const nothingSent = !loading && !error && notifications.length === 0;
  return {
    header: { onBack: () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" })) },
    empty: { visible: nothingSent },
    list: {
      hidden: nothingSent,
      items: notifications.map((notification) => ({
        id: notification.id,
        title: notification.title,
        body: notification.body,
        sentAt: notification.sentAt,
        imageUrl: notification.imageUrl,
        canOpen: destinationOf(notification.link) !== null,
      })),
      loading,
      error: !!error && notifications.length === 0,
      onRetry: () => void refresh(),
      refreshing,
      onRefresh: () => void pullToRefresh(),
      onPressItem: (id: string) => {
        const destination = destinationOf(notifications.find((notification) => notification.id === id)?.link ?? null);
        if (destination) nav.navigate(destination.route, destination.params);
      },
    },
  };
}
