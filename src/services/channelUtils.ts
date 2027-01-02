import { PermissionFlagsBits } from "discord.js";

export const DISCORD_UNKNOWN_CHANNEL_ERROR = 10003;

export type RequiredChannelPermission = "SendMessages" | "EmbedLinks";

interface ChannelWithPermissions {
  guild?: { members?: { me?: unknown } };
  permissionsFor?: (member: any) => { has: (perm: bigint) => boolean } | null;
}

/**
 * Vérifie que le bot dispose de `SendMessages` et `EmbedLinks` sur un salon.
 * Si le membre bot ou `permissionsFor` est indisponible (ex. mocks minimaux),
 * renvoie une liste vide pour ne pas bloquer à tort.
 */
export function getMissingChannelPermissions(
  channel: ChannelWithPermissions,
  botMember?: unknown
): RequiredChannelPermission[] {
  const me = botMember ?? channel.guild?.members?.me;
  if (!me || typeof channel.permissionsFor !== "function") {
    return [];
  }

  const perms = channel.permissionsFor(me);
  if (!perms) {
    return ["SendMessages", "EmbedLinks"];
  }

  const missing: RequiredChannelPermission[] = [];
  if (!perms.has(PermissionFlagsBits.SendMessages)) {
    missing.push("SendMessages");
  }
  if (!perms.has(PermissionFlagsBits.EmbedLinks)) {
    missing.push("EmbedLinks");
  }

  return missing;
}

/**
 * Détecte l'erreur Discord `10003` (Unknown Channel) retournée lorsqu'un salon
 * configuré a été supprimé.
 */
export function isUnknownChannelError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as { code?: unknown; rawError?: { code?: unknown } };
  return (
    candidate.code === DISCORD_UNKNOWN_CHANNEL_ERROR ||
    candidate.rawError?.code === DISCORD_UNKNOWN_CHANNEL_ERROR
  );
}
