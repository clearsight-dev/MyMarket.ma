import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeModules, Platform } from "react-native";

/**
 * The app's languages. MyMarket.ma has one Shopify market (Morocco, MAD) in three languages, so a language is
 * what a shopper switches. (Leziter, which this follows, has a market per country.)
 */
export interface Language {
  /** Shopify's `@inContext(language:)`, and the saved choice. */
  code: "FR" | "EN" | "AR";
  /** Its Live Layer category. French is the base layer: nothing is published under `fr`, so it reads the base. */
  category: string;
  /** Its name in its own language. */
  name: string;
  rtl: boolean;
}

export const LANGUAGES: readonly Language[] = [
  { code: "FR", category: "fr", name: "Français", rtl: false },
  { code: "EN", category: "en", name: "English", rtl: false },
  { code: "AR", category: "ar", name: "العربية", rtl: true },
];

/** English, for a phone in none of the three (decided 2026-12-28; French, the store's main language, before). */
export const DEFAULT_LANGUAGE = LANGUAGES[1];

export const languageFor = (code: unknown): Language | undefined => {
  const wanted = typeof code === "string" ? code.trim().toUpperCase() : "";
  return LANGUAGES.find((language) => language.code === wanted);
};

/** The phone's languages, preferred first ("fr-MA", "ar", "en_US"). */
function deviceLocales(): string[] {
  try {
    if (Platform.OS === "ios") {
      const settings = NativeModules.SettingsManager?.settings;
      const preferred = [...(settings?.AppleLanguages ?? []), settings?.AppleLocale].filter(Boolean);
      if (preferred.length) return preferred;
    } else if (Platform.OS === "android") {
      const locale = NativeModules.I18nManager?.localeIdentifier;
      if (locale) return [locale];
    } else if (typeof navigator !== "undefined") {
      return [...((navigator as { languages?: readonly string[] }).languages ?? [])];
    }
    return [Intl.DateTimeFormat().resolvedOptions().locale];
  } catch {
    return [];
  }
}

/** The first of the phone's languages the app has, else English. */
export function languageForLocales(locales: readonly string[]): Language {
  for (const locale of locales) {
    const language = languageFor(String(locale).split(/[-_]/)[0]);
    if (language) return language;
  }
  return DEFAULT_LANGUAGE;
}

const STORAGE_KEY = "prefs.language";

let current: Language = DEFAULT_LANGUAGE;

/** The language the app is in, for code outside React. */
export const currentLanguage = (): Language => current;

export function setCurrentLanguage(language: Language): void {
  current = language;
}

/** At launch: the shopper's choice, else the phone's language. The app never asks on its own. */
export async function loadLanguage(): Promise<Language> {
  let saved: string | null = null;
  try {
    saved = await AsyncStorage.getItem(STORAGE_KEY);
  } catch {
    // Unreadable: the phone's language.
  }
  return languageFor(saved) ?? languageForLocales(deviceLocales());
}

export async function saveLanguage(language: Language): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, language.code);
  } catch {
    // Not kept: this session still runs in it.
  }
}
