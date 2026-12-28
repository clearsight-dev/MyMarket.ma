import { afterEach, describe, expect, test } from "@jest/globals";
import { tr, trDeep } from "./appText";
import ar from "./appText/ar.json";
import fr from "./appText/fr.json";
import { LANGUAGES, languageForLocales, setCurrentLanguage } from "./languages";

const byCode = (code: string) => LANGUAGES.find((language) => language.code === code) ?? LANGUAGES[0];
afterEach(() => setCurrentLanguage(byCode("EN")));

describe("the app's language", () => {
  test("the first of the phone's languages the app has, else English", () => {
    expect(languageForLocales(["ar-MA", "fr-FR"]).code).toBe("AR");
    expect(languageForLocales(["es-ES", "en_US"]).code).toBe("EN");
    expect(languageForLocales(["es-ES"]).code).toBe("EN");
    expect(languageForLocales([]).code).toBe("EN");
  });

  test("only Arabic runs right to left", () => {
    expect(LANGUAGES.filter(({ rtl }) => rtl).map(({ code }) => code)).toEqual(["AR"]);
  });

  test("the code's words in each language; a phrase without one stays English", () => {
    setCurrentLanguage(byCode("FR"));
    expect(tr("Your Cart")).toBe("Votre panier");
    expect(tr("No such phrase")).toBe("No such phrase");
    setCurrentLanguage(byCode("AR"));
    expect(trDeep({ title: "Your Cart", count: 2 })).toEqual({ title: "سلة التسوق", count: 2 });
  });

  test("French and Arabic cover the same phrases", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(fr).sort());
  });
});
