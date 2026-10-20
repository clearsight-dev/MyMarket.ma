import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { usePushNotifications } from "@tiledev/sdk-tile-notification";
import { Alert, Linking, StyleSheet, View } from "react-native";
import {
  MenuHeader01,
  NoticeCard01,
  SettingsHeader01,
  SettingToggle01,
  type MenuHeader01Props,
  type NoticeCard01Props,
  type SettingToggle01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { showToast, useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`notifications.tile<N>`), in production's words and look:
// no cart and no line under the bar; a 21pt bold section title.
const HEADER: SettingsHeader01Props = { title: "Notifications", showCart: false, showDivider: false };
const SECTION: MenuHeader01Props = {
  title: "Notification Preference",
  titleTypography: { fontSize: 21 },
  spacing: { paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 },
};
const GENERAL: Partial<SettingToggle01Props> = {
  label: "General",
  description: "Push notifications about your orders,\ndeliveries, and account on your device.",
  confirmTurnOff: true,
};
// Amore's notice while the phone's settings refuse push: why the switch can't help, and the way there.
const PUSH_REFUSED: NoticeCard01Props = {
  icon: "notifications-off-outline",
  title: "Notifications are off for this app",
  message: "You turned them off in your device settings, so we can't switch them back on from here.",
  actionLabel: "Open Settings",
};

const COPY = {
  deniedTitle: "Notifications are off",
  deniedMessage: "Notifications are turned off for this app in your device settings. Turn them on there to receive updates.",
  openSettings: "Open Settings",
  cancel: "Cancel",
  turnOnFailed: "Couldn't turn on notifications. Try again later.",
};

const openPhoneSettings = () => void Linking.openSettings().catch(() => undefined);

/**
 * Account's Notifications row: one switch that turns push on and off on this phone (Off asks first),
 * and a notice with the way to the phone's settings while they refuse push for the app.
 *
 * sdk-tile-notification's `usePushNotifications` (0.5, "Way 1"; decided 2026-10-04, Head of
 * Engineering): off opts this phone out of push, on opts it back in, asking for the permission first if
 * it was never asked (production's switch only saved a preference: B1, B2). The switch stays disabled
 * until the first check (always on web). Permission refused in the phone's settings: the system alert
 * offers Open Settings, as production's did. Permission granted but the opt-in doesn't take after a
 * moment's grace (no push token): a message says it couldn't turn on (2026-10-05).
 */
export default function Notifications() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  const push = usePushNotifications({
    onDenied: () =>
      Alert.alert(COPY.deniedTitle, COPY.deniedMessage, [
        { text: COPY.cancel, style: "cancel" },
        { text: COPY.openSettings, onPress: openPhoneSettings },
      ]),
    onCouldNotTurnOn: () => showToast(COPY.turnOnFailed, "error"),
  });
  const header = useLLGroup(["notifications", "tile1"], HEADER);
  const section = useLLGroup(["notifications", "tile2"], SECTION);
  const general = useLLGroup(["notifications", "tile3"], GENERAL);
  const pushRefused = useLLGroup(["notifications", "tile4"], PUSH_REFUSED);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="notifications.tile1"
        {...header}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Account"))}
      />
      <MenuHeader01 llPath="notifications.tile2" {...section} />
      <SettingToggle01
        llPath="notifications.tile3"
        {...general}
        value={push.enabled}
        disabled={push.permission === null}
        turningOff={push.turningOff}
        onChange={push.setEnabled}
      />
      {/* Amore's notice under the switch while the phone refuses push for the app (2026-10-05). */}
      <NoticeCard01 llPath="notifications.tile4" {...pushRefused} visible={push.permission === "denied"} onPressAction={openPhoneSettings} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
