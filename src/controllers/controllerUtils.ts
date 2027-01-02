import {
  ApplicationIntegrationType,
  InteractionContextType,
  PermissionFlagsBits,
  type CommandInteraction,
} from "discord.js";
import {
  DEFAULT_LANGUAGE,
  GuildSettingsService,
  type Language,
  type Theme,
} from "../services/GuildSettingsService";
import { t, themeLabel } from "../i18n";

/**
 * Options rendant une commande utilisable en tant qu'application installée sur
 * un compte utilisateur (MP et n'importe quel serveur), en plus de l'install serveur.
 */
export const USER_APP = {
  integrationTypes: [ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall],
  contexts: [InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel],
};

/** Récupère la langue d'un serveur (ou le français par défaut hors serveur). */
export async function langOf(guildId: string | null): Promise<Language> {
  return guildId ? GuildSettingsService.getLanguage(guildId) : DEFAULT_LANGUAGE;
}

/** Formate une liste d'heures pour l'affichage selon la langue. */
export function formatHours(hours: number[], lang: Language, emptyLabel?: string): string {
  if (hours.length === 0) {
    return emptyLabel ?? t(lang, "schedule.noHours");
  }
  const fmt = lang === "fr" ? (h: number) => `${h}h` : (h: number) => `${h}:00`;
  return hours.map(fmt).join(", ");
}

/** Formate la liste des thèmes pour l'affichage (ou "Tous" si vide). */
export function formatThemes(themes: Theme[], lang: Language): string {
  if (themes.length === 0) {
    return t(lang, "schedule.allThemes");
  }
  return themes.map((theme) => themeLabel(lang, theme)).join(", ");
}

/**
 * Vérifie la permission Administrateur pour les sous-commandes admin placées
 * dans un groupe hybride public/admin (`/anecdote`, `/quiz`).
 */
export function hasAdminPermission(interaction: CommandInteraction): boolean {
  return Boolean(interaction.memberPermissions?.has(PermissionFlagsBits.Administrator));
}
