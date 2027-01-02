/**
 * Correspondance emoji-drapeau → langue cible pour la traduction par réaction.
 * `code` sert au fallback ; `name` (en français) est utilisé dans la directive
 * de traduction Gemini et l'affichage.
 */
export interface FlagLanguage {
  code: string;
  name: string;
}

export const FLAG_TO_LANGUAGE: Record<string, FlagLanguage> = {
  "🇫🇷": { code: "fr", name: "français" },
  "🇬🇧": { code: "en", name: "anglais" },
  "🇺🇸": { code: "en", name: "anglais" },
  "🇩🇪": { code: "de", name: "allemand" },
  "🇪🇸": { code: "es", name: "espagnol" },
  "🇮🇹": { code: "it", name: "italien" },
  "🇵🇹": { code: "pt", name: "portugais" },
  "🇧🇷": { code: "pt", name: "portugais (brésilien)" },
  "🇳🇱": { code: "nl", name: "néerlandais" },
  "🇵🇱": { code: "pl", name: "polonais" },
  "🇷🇺": { code: "ru", name: "russe" },
  "🇯🇵": { code: "ja", name: "japonais" },
  "🇨🇳": { code: "zh", name: "chinois" },
  "🇰🇷": { code: "ko", name: "coréen" },
  "🇸🇦": { code: "ar", name: "arabe" },
  "🇹🇷": { code: "tr", name: "turc" },
  "🇸🇪": { code: "sv", name: "suédois" },
  "🇬🇷": { code: "el", name: "grec" },
};

/**
 * Résout une locale (ex. `"en-US"`, `"pt-BR"`, `"fr"`) vers la langue cible
 * correspondante dans `FLAG_TO_LANGUAGE`, ou `null` si inconnue.
 */
export function resolveTargetLanguage(locale: string): FlagLanguage | null {
  const normalized = locale.trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  if (normalized === "pt-br") {
    return FLAG_TO_LANGUAGE["🇧🇷"];
  }

  const base = normalized.split("-")[0];
  if (!base) {
    return null;
  }

  return Object.values(FLAG_TO_LANGUAGE).find((lang) => lang.code === base) ?? null;
}
