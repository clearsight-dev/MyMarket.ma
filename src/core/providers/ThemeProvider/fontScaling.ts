import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * The Accessibility screen's "Dynamic Font Size": whether text follows the phone's text size. Off by
 * default, as in production (decided 2026-10-04, Head of Engineering). Production's key and format
 * (`"true"` / `"false"`), so a shopper keeps their choice; the Apptile app never had the setting.
 */
const FONT_SCALING_KEY = "prefs.dynamicFontSize";

let stored: Promise<boolean> | null = null;

/** Read once per launch, from the first caller: a stored "true" lands before the first screens settle. */
export function readFontScaling(): Promise<boolean> {
  stored ??= AsyncStorage.getItem(FONT_SCALING_KEY)
    .then((value) => value === "true")
    .catch(() => false);
  return stored;
}

export function saveFontScaling(next: boolean): void {
  stored = Promise.resolve(next);
  AsyncStorage.setItem(FONT_SCALING_KEY, String(next)).catch(() => undefined);
}

// Started at import, as production did, so the value is usually there by the first render.
void readFontScaling();
