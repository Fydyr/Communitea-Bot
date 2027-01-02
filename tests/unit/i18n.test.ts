import { describe, it, expect } from "vitest";
import { fr } from "../../src/i18n/locales/fr";
import { en } from "../../src/i18n/locales/en";
import { es } from "../../src/i18n/locales/es";
import { de } from "../../src/i18n/locales/de";
import { it as itLocale } from "../../src/i18n/locales/it";
import { SUPPORTED_LANGUAGES } from "../../src/services/GuildSettingsService";

const LOCALES = { fr, en, es, de, it: itLocale };
const FR_KEYS = Object.keys(fr).sort() as (keyof typeof fr)[];

function extractPlaceholders(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

describe("i18n — parité complète sur les 5 locales", () => {
  it("contient exactement le même ensemble de clés dans toutes les locales", () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(Object.keys(LOCALES[lang]).sort(), `${lang} keys`).toEqual(FR_KEYS);
    }
  });

  it("n'a aucune valeur vide dans aucune locale", () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      for (const key of FR_KEYS) {
        expect(LOCALES[lang][key]?.trim(), `${lang}.${key}`).toBeTruthy();
      }
    }
  });

  it("conserve exactement les mêmes placeholders {…} dans les 5 locales", () => {
    for (const key of FR_KEYS) {
      const expected = extractPlaceholders(fr[key]);
      for (const lang of SUPPORTED_LANGUAGES) {
        expect(extractPlaceholders(LOCALES[lang][key]), `${lang}.${key}`).toEqual(expected);
      }
    }
  });
});
