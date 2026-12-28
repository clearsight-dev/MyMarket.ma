import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform, View, type ViewProps } from "react-native";
import { useLLCats, useLLEdited, type Cats } from "@/core/providers/LiveLayerProvider";
import { applyDirection } from "./direction";
import { currentLanguage, languageFor, loadLanguage, saveLanguage, setCurrentLanguage, type Language } from "./languages";

interface LanguageContextValue {
  language: Language;
  /** Keeps the choice and moves the whole app to it. */
  setLanguage: (language: Language) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const liveLayerCatsFor = (language: Language): Cats => [language.category, "default"];

/**
 * The language, known before anything under it draws: the Live Layer starts on that language's content, so a cold
 * start (offline too) never opens in another. It waits only for one read of the phone's storage, under the splash.
 */
export function LanguageProvider({ children }: { children: (language: Language) => ReactNode }) {
  const [launch, setLaunch] = useState<Language | null>(null);
  const [language, setLanguageState] = useState<Language | null>(null);

  useEffect(() => {
    let mounted = true;
    void loadLanguage().then(async (loaded) => {
      if (await applyDirection(loaded)) return;
      if (!mounted) return;
      setLaunch(loaded);
      setLanguageState(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const setLanguage = useCallback((next: Language) => {
    void (async () => {
      await saveLanguage(next);
      if (await applyDirection(next)) return;
      setLanguageState(next);
    })();
  }, []);

  // Before anything under it renders and asks Shopify.
  if (language) setCurrentLanguage(language);
  const value = useMemo(() => (language ? { language, setLanguage } : null), [language, setLanguage]);
  if (!value || !launch) return null;
  return <LanguageContext.Provider value={value}>{children(launch)}</LanguageContext.Provider>;
}

/**
 * The browser mirrors rows from the page's own direction, but React Native Web reads the start and end of a margin,
 * padding or border from its own context, set by `dir` on a view. A phone does both itself.
 */
function WebDirection({ rtl, children }: { rtl: boolean; children: ReactNode }) {
  if (Platform.OS !== "web") return children;
  const direction = { dir: rtl ? "rtl" : "ltr" } as ViewProps;
  return <View {...direction} style={{ flex: 1 }}>{children}</View>;
}

/**
 * Under the Live Layer: moves its content to the language. In the dashboard's editor the language is the one being
 * edited (each language's layer names itself in `app.language.code`), so the code's own words match; never saved.
 */
export function LanguageContent({ children }: { children: ReactNode }) {
  const context = useLanguage();
  const [, setCats] = useLLCats();
  const edited = languageFor(useLLEdited<string>(["app", "language", "code"]));
  const language = edited ?? context.language;
  setCurrentLanguage(language);

  useEffect(() => {
    setCats(liveLayerCatsFor(language));
    if (edited) void applyDirection(edited);
  }, [language, edited, setCats]);

  const value = useMemo(() => ({ language, setLanguage: context.setLanguage }), [language, context.setLanguage]);
  return (
    <LanguageContext.Provider value={value}>
      <WebDirection rtl={language.rtl}>{children}</WebDirection>
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  // Outside the provider (a tile's own tests): the current language, unchangeable.
  return useContext(LanguageContext) ?? { language: currentLanguage(), setLanguage: () => undefined };
}
