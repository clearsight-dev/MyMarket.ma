import AsyncStorage from "@react-native-async-storage/async-storage";
import { createInstallIdentity } from "@tiledev/sdk-analytics-apptile";
import * as Application from "expo-application";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";

/**
 * This install's analytics identity (sdk-analytics-apptile's `createInstallIdentity`, SDK move 7): the
 * install id and the last app version under the production app's keys, so upgrading devices keep their
 * identity, and the device id the Apptile adapter sends (IDFV on iOS, ANDROID_ID on Android, none on
 * web).
 */
export const installIdentity = createInstallIdentity({
  storage: AsyncStorage,
  createId: () => Crypto.randomUUID(),
  appVersion: Application.nativeApplicationVersion ?? null,
  readDeviceId: async () => {
    if (Platform.OS === "ios") return (await Application.getIosIdForVendorAsync()) || null;
    if (Platform.OS === "android") return Application.getAndroidId() || null;
    return null;
  },
});
