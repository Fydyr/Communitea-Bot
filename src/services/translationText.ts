export const MAX_TRANSLATABLE_LENGTH = 4000;

export interface TranslatableEmbedField {
  name?: string | null;
  value?: string | null;
}

export interface TranslatableEmbed {
  title?: string | null;
  description?: string | null;
  fields?: readonly TranslatableEmbedField[] | null;
}

export interface TranslatableMessage {
  content?: string | null;
  embeds?: readonly TranslatableEmbed[] | null;
}

function cleanZeroWidth(text: string | null | undefined): string {
  return (text ?? "").replace(/\u200b/g, "").trim();
}

/**
 * Extrait le texte traduisible d'un message Discord : le `content` s'il est
 * renseigné, sinon le titre, la description et les champs du premier embed
 * (en ignorant les noms de champ zero-width `\u200b`). Tronqué à 4000 chars.
 */
export function extractTranslatableText(message: TranslatableMessage): string | null {
  const content = message.content?.trim();
  if (content) {
    return content.slice(0, MAX_TRANSLATABLE_LENGTH);
  }

  const embed = message.embeds?.[0];
  if (!embed) {
    return null;
  }

  const parts: string[] = [];

  const title = embed.title?.trim();
  if (title) {
    parts.push(title);
  }

  const description = embed.description?.trim();
  if (description) {
    parts.push(description);
  }

  for (const field of embed.fields ?? []) {
    const name = cleanZeroWidth(field.name);
    const value = cleanZeroWidth(field.value);

    if (name && value) {
      parts.push(`${name}\n${value}`);
    } else if (value) {
      parts.push(value);
    } else if (name) {
      parts.push(name);
    }
  }

  if (parts.length === 0) {
    return null;
  }

  return parts.join("\n\n").slice(0, MAX_TRANSLATABLE_LENGTH);
}
