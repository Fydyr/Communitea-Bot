import { describe, it, expect } from "vitest";
import {
  MAX_TRANSLATABLE_LENGTH,
  extractTranslatableText,
} from "../../src/services/translationText";

describe("extractTranslatableText", () => {
  it("préfère content s'il est non vide, même avec des embeds", () => {
    const text = extractTranslatableText({
      content: "  Bonjour le monde  ",
      embeds: [{ title: "Titre ignoré", description: "Description ignorée" }],
    });

    expect(text).toBe("Bonjour le monde");
  });

  it("extrait title, description et fields du premier embed quand content est vide", () => {
    const text = extractTranslatableText({
      content: "   ",
      embeds: [
        {
          title: "Titre",
          description: "Corps de l'embed",
          fields: [
            { name: "Champ 1", value: "Valeur 1" },
            { name: "Champ 2", value: "Valeur 2" },
          ],
        },
        {
          title: "Deuxième embed ignoré",
        },
      ],
    });

    expect(text).toBe("Titre\n\nCorps de l'embed\n\nChamp 1\nValeur 1\n\nChamp 2\nValeur 2");
  });

  it("ignore les noms de champ zero-width tout en conservant la valeur", () => {
    const text = extractTranslatableText({
      embeds: [
        {
          title: "Actu tech",
          fields: [
            { name: "\u200b", value: "Note importante" },
            { name: "\u200b", value: "\u200b" },
            { name: "Source", value: "" },
          ],
        },
      ],
    });

    expect(text).toBe("Actu tech\n\nNote importante\n\nSource");
  });

  it("renvoie null s'il n'y a aucun texte traduisible", () => {
    expect(extractTranslatableText({})).toBeNull();
    expect(extractTranslatableText({ content: "  " })).toBeNull();
    expect(extractTranslatableText({ embeds: [] })).toBeNull();
    expect(extractTranslatableText({ embeds: [{ fields: [{ name: "\u200b", value: "   " }] }] })).toBeNull();
  });

  it("tronque le content et les embeds à MAX_TRANSLATABLE_LENGTH", () => {
    const longText = "a".repeat(MAX_TRANSLATABLE_LENGTH + 500);

    expect(extractTranslatableText({ content: longText })).toHaveLength(MAX_TRANSLATABLE_LENGTH);
    expect(
      extractTranslatableText({ embeds: [{ title: "Titre", description: longText }] })
    ).toHaveLength(MAX_TRANSLATABLE_LENGTH);
  });
});
