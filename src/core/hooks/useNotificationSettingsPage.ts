import { useState } from "react";
import { Alert, Linking } from "react-native";
import { onesignal } from "@tiledev/sdk-tile-notification";
import { usePushNotifications } from "@/core/notifications";
import { showToast } from "@/core/providers";

const COPY = {
  deniedTitle: "Notifications are off",
  deniedMessage: "Notifications are turned off for this app in your device settings. Turn them on there to receive updates.",
  openSettings: "Open Settings",
  cancel: "Cancel",
  turnOnFailed: "Couldn't turn on notifications. Try again later.",
};

/** How long OneSignal may take to register an opt-in before the switch says it didn't work. */
export const OPT_IN_SETTLE_MS = 1500;

/**
 * The Notifications screen's "General" switch, wired to push itself (sdk-tile-notification's
 * `usePushNotifications`; decided 2026-10-04, Head of Engineering): off opts this phone out of push,
 * on opts it back in, asking for the permission first if it was never asked. Production's switch only
 * saved a preference, so pushes kept coming when it was off (B1), and on never registered (B2).
 *
 * - **The switch shows** permission granted and opted in, and stays disabled until the first check
 *   (always on web, where there is no push).
 * - **Permission denied in Settings:** the switch can't turn it on, so the system alert offers Open
 *   Settings, as production's did. The hook checks again when the app comes back.
 * - **Turning off** asks first (the switch tile's confirmation); the confirm button spins until done.
 * - **Permission granted but the opt-in doesn't take** (no push token: a build without the Push
 *   capability, or OneSignal not registered yet): after a moment's grace the switch is read again and a
 *   message says it couldn't turn on, instead of the switch flipping back without a word (2026-10-05,
 *   Head of Engineering; seen on the side-by-side Amore test build).
 */
export function useNotificationSettingsPage() {
  const push = usePushNotifications();
  const [turningOff, setTurningOff] = useState(false);

  async function change(next: boolean) {
    if (next) {
      if ((await push.turnOn()) === "denied") {
        Alert.alert(COPY.deniedTitle, COPY.deniedMessage, [
          { text: COPY.cancel, style: "cancel" },
          { text: COPY.openSettings, onPress: () => void Linking.openSettings().catch(() => undefined) },
        ]);
        return;
      }
      if (await onesignal.isOptedIn()) return;
      // OneSignal can take a moment to register the opt-in: look again, then show the truth either way.
      await new Promise((resolve) => setTimeout(resolve, OPT_IN_SETTLE_MS));
      const optedIn = await onesignal.isOptedIn();
      await push.refresh();
      if (!optedIn) showToast(COPY.turnOnFailed, "error");
      return;
    }
    setTurningOff(true);
    try {
      await push.turnOff();
    } finally {
      setTurningOff(false);
    }
  }

  return {
    general: {
      value: push.enabled,
      disabled: push.permission === null,
      turningOff,
      onChange: (next: boolean) => void change(next),
    },
    // Amore's notice under the switch while the phone refuses push for the app (2026-10-05).
    pushRefused: {
      visible: push.permission === "denied",
      onPressAction: () => void Linking.openSettings().catch(() => undefined),
    },
  };
}
