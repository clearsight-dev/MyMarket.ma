import AsyncStorage from "@react-native-async-storage/async-storage";
import { TileUpdater } from "@tiledev/tile-updater";
import { I18nManager, Platform } from "react-native";
import type { Language } from "./languages";

const RESTARTED_FOR_KEY = "prefs.directionRestart";

/**
 * Android writes the direction to its settings about 100 ms after it is given (`SharedPreferences.apply`), and in a
 * release build the restart ends the app's process: without this wait the direction was lost, and Arabic opened
 * unmirrored until the next launch (seen in a release build, 2026-12-28).
 */
const DIRECTION_SAVED_MS = 400;

/**
 * Lays the app out in the language's direction. React Native reads the direction once, as the JavaScript starts,
 * so a change needs a restart: true means one has begun and the caller should draw nothing more.
 *
 * It restarts once per direction. If the phone comes back still in the old one, the app opens as it is rather
 * than restart for ever.
 */
export async function applyDirection(language: Language): Promise<boolean> {
  if (Platform.OS === "web") {
    if (typeof document !== "undefined") {
      document.documentElement.dir = language.rtl ? "rtl" : "ltr";
      document.documentElement.lang = language.code.toLowerCase();
    }
    return false;
  }
  // Off for French and English, or a phone set to Arabic would mirror them.
  I18nManager.allowRTL(language.rtl);
  I18nManager.forceRTL(language.rtl);
  const wanted = language.rtl ? "rtl" : "ltr";
  try {
    if (I18nManager.isRTL === language.rtl) {
      await AsyncStorage.removeItem(RESTARTED_FOR_KEY);
      return false;
    }
    if ((await AsyncStorage.getItem(RESTARTED_FOR_KEY)) === wanted) return false;
    await AsyncStorage.setItem(RESTARTED_FOR_KEY, wanted);
    if (Platform.OS === "android") await new Promise((resolve) => setTimeout(resolve, DIRECTION_SAVED_MS));
    await TileUpdater.reload();
    return true;
  } catch {
    return false;
  }
}
