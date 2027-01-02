import { Discord, Slash, SlashGroup, SlashOption, SlashChoice, ContextMenu } from "discordx";
import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  AutocompleteInteraction,
  CommandInteraction,
  EmbedBuilder,
  MessageContextMenuCommandInteraction,
  PermissionFlagsBits,
  Role,
} from "discord.js";
import {
  DEFAULT_LANGUAGE,
  GuildSettingsService,
  type Language,
  type Theme,
} from "../services/GuildSettingsService";
import { LevelRoleService, MAX_LEVEL_ROLE, MIN_LEVEL_ROLE } from "../services/LevelRoleService";
import { LoggerService } from "../services/LoggerService";
import { TranslationService } from "../services/TranslationService";
import { extractTranslatableText } from "../services/translationText";
import { FLAG_TO_LANGUAGE, resolveTargetLanguage } from "../services/flagLanguages";
import { filterTimezones } from "../services/timezoneUtils";
import { LANGUAGE_LABELS, t, themeLabel } from "../i18n";
import { USER_APP, formatHours, formatThemes, langOf } from "./controllerUtils";

@Discord()
@SlashGroup({
  name: "config",
  description: "Configuration du serveur",
  defaultMemberPermissions: PermissionFlagsBits.Administrator,
})
@SlashGroup({
  name: "level-role",
  description: "Rôles automatiques attribués par niveau",
  root: "config",
})
export class ConfigController {
  @Slash({
    name: "schedule",
    description: "Affiche la configuration complète du serveur",
  })
  @SlashGroup("config")
  async showSchedule(interaction: CommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const settings = await GuildSettingsService.get(interaction.guildId);

      const embed = new EmbedBuilder()
        .setTitle(t(lang, "schedule.title"))
        .setColor(0x5865F2)
        .addFields(
          { name: t(lang, "schedule.hours"), value: formatHours(settings.hours, settings.language), inline: true },
          { name: t(lang, "schedule.timezone"), value: `\`${settings.timezone}\``, inline: true },
          { name: t(lang, "schedule.language"), value: LANGUAGE_LABELS[settings.language], inline: true },
          { name: t(lang, "schedule.themes"), value: formatThemes(settings.themes, settings.language), inline: true },
          { name: t(lang, "schedule.quizHours"), value: formatHours(settings.quizHours, settings.language, "-"), inline: true },
          { name: t(lang, "schedule.newsHours"), value: formatHours(settings.newsHours, settings.language, "-"), inline: true },
          {
            name: t(lang, "schedule.translation"),
            value: t(lang, settings.translationEnabled ? "schedule.enabled" : "schedule.disabled"),
            inline: true,
          }
        )
        .setTimestamp();

      if (settings.isDefault) {
        embed.setDescription(t(lang, "schedule.defaultNote"));
      }

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      await LoggerService.error(`Erreur lors de l'affichage de l'horaire: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "hour-add",
    description: "Ajoute une heure d'envoi quotidien des anecdotes (0-23)",
  })
  @SlashGroup("config")
  async addHour(
    @SlashOption({
      name: "hour",
      description: "L'heure (0-23) à laquelle envoyer les anecdotes",
      required: true,
      type: ApplicationCommandOptionType.Integer,
      minValue: 0,
      maxValue: 23,
    })
    hour: number,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const result = await GuildSettingsService.addHour(interaction.guildId, hour);

      switch (result.status) {
        case "invalid":
          await interaction.editReply(t(lang, "hourAdd.invalid"));
          return;
        case "exists":
          await interaction.editReply(t(lang, "hourAdd.exists", { hour }));
          return;
        case "added":
          await interaction.editReply(t(lang, "hourAdd.added", { hour, hours: formatHours(result.hours, lang) }));
          await LoggerService.info(`Heure d'envoi ajoutée (${hour}h) pour le serveur ${interaction.guildId}`);
          return;
      }
    } catch (error) {
      await LoggerService.error(`Erreur lors de l'ajout d'une heure d'envoi: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "hour-remove",
    description: "Retire une heure d'envoi quotidien des anecdotes (0-23)",
  })
  @SlashGroup("config")
  async removeHour(
    @SlashOption({
      name: "hour",
      description: "L'heure (0-23) à retirer",
      required: true,
      type: ApplicationCommandOptionType.Integer,
      minValue: 0,
      maxValue: 23,
    })
    hour: number,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const result = await GuildSettingsService.removeHour(interaction.guildId, hour);

      if (result.status === "not-present") {
        await interaction.editReply(t(lang, "hourRemove.notPresent", { hour }));
        return;
      }

      if (result.emptied) {
        await interaction.editReply(t(lang, "hourRemove.emptied", { hour }));
      } else {
        await interaction.editReply(t(lang, "hourRemove.removed", { hour, hours: formatHours(result.hours, lang) }));
      }
      await LoggerService.info(`Heure d'envoi retirée (${hour}h) pour le serveur ${interaction.guildId}`);
    } catch (error) {
      await LoggerService.error(`Erreur lors du retrait d'une heure d'envoi: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "timezone",
    description: "Définit le fuseau horaire utilisé pour les heures d'envoi",
  })
  @SlashGroup("config")
  async setTimezone(
    @SlashOption({
      name: "timezone",
      description: "Identifiant de fuseau IANA, ex: Europe/Paris, America/New_York",
      required: true,
      type: ApplicationCommandOptionType.String,
      autocomplete: async (interaction: AutocompleteInteraction) => {
        const focused = interaction.options.getFocused();
        const choices = filterTimezones(focused).map((tz) => ({ name: tz, value: tz }));
        await interaction.respond(choices);
      },
    })
    timezone: string,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      if (!GuildSettingsService.isValidTimezone(timezone)) {
        await interaction.editReply(t(lang, "timezone.invalid"));
        return;
      }

      await GuildSettingsService.setTimezone(interaction.guildId, timezone);
      await interaction.editReply(t(lang, "timezone.success", { timezone }));
      await LoggerService.info(`Fuseau horaire défini (${timezone}) pour le serveur ${interaction.guildId}`);
    } catch (error) {
      await LoggerService.error(`Erreur lors de la définition du fuseau horaire: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "language",
    description: "Définit la langue des contenus et des messages du bot pour ce serveur",
  })
  @SlashGroup("config")
  async setLanguage(
    @SlashChoice({ name: "Français", value: "fr" })
    @SlashChoice({ name: "English", value: "en" })
    @SlashChoice({ name: "Español", value: "es" })
    @SlashChoice({ name: "Deutsch", value: "de" })
    @SlashChoice({ name: "Italiano", value: "it" })
    @SlashOption({
      name: "code",
      description: "La langue à utiliser",
      required: true,
      type: ApplicationCommandOptionType.String,
    })
    code: string,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(await langOf(null), "common.notInGuild"));
        return;
      }

      if (!GuildSettingsService.isValidLanguage(code)) {
        await interaction.editReply(t(await langOf(interaction.guildId), "common.error"));
        return;
      }

      await GuildSettingsService.setLanguage(interaction.guildId, code);
      await interaction.editReply(t(code, "language.success", { language: LANGUAGE_LABELS[code] }));
      await LoggerService.info(`Langue définie (${code}) pour le serveur ${interaction.guildId}`);
    } catch (error) {
      await LoggerService.error(`Erreur lors de la définition de la langue: ${error}`);
      await interaction.editReply(t(DEFAULT_LANGUAGE, "common.error"));
    }
  }

  @Slash({
    name: "theme-add",
    description: "Ajoute un thème aux contenus générés sur ce serveur",
  })
  @SlashGroup("config")
  async addTheme(
    @SlashChoice({ name: "Langages de programmation", value: "langages" })
    @SlashChoice({ name: "Entreprises tech", value: "entreprises" })
    @SlashChoice({ name: "Personnalités tech", value: "personnalites" })
    @SlashChoice({ name: "Jeux vidéo", value: "jeux-video" })
    @SlashChoice({ name: "Cybersécurité", value: "securite" })
    @SlashChoice({ name: "Matériel informatique", value: "hardware" })
    @SlashChoice({ name: "Web et internet", value: "web" })
    @SlashChoice({ name: "Intelligence artificielle", value: "ia" })
    @SlashChoice({ name: "Histoire de l'informatique", value: "histoire" })
    @SlashOption({
      name: "theme",
      description: "Le thème à ajouter",
      required: true,
      type: ApplicationCommandOptionType.String,
    })
    theme: string,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const result = await GuildSettingsService.addTheme(interaction.guildId, theme);

      switch (result.status) {
        case "invalid":
          await interaction.editReply(t(lang, "themeAdd.invalid"));
          return;
        case "exists":
          await interaction.editReply(t(lang, "themeAdd.exists", { theme: themeLabel(lang, theme as Theme) }));
          return;
        case "added":
          await interaction.editReply(t(lang, "themeAdd.added", {
            theme: themeLabel(lang, theme as Theme),
            themes: formatThemes(result.themes, lang),
          }));
          await LoggerService.info(`Thème ajouté (${theme}) pour le serveur ${interaction.guildId}`);
          return;
      }
    } catch (error) {
      await LoggerService.error(`Erreur lors de l'ajout d'un thème: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "theme-remove",
    description: "Retire un thème des contenus générés sur ce serveur",
  })
  @SlashGroup("config")
  async removeTheme(
    @SlashChoice({ name: "Langages de programmation", value: "langages" })
    @SlashChoice({ name: "Entreprises tech", value: "entreprises" })
    @SlashChoice({ name: "Personnalités tech", value: "personnalites" })
    @SlashChoice({ name: "Jeux vidéo", value: "jeux-video" })
    @SlashChoice({ name: "Cybersécurité", value: "securite" })
    @SlashChoice({ name: "Matériel informatique", value: "hardware" })
    @SlashChoice({ name: "Web et internet", value: "web" })
    @SlashChoice({ name: "Intelligence artificielle", value: "ia" })
    @SlashChoice({ name: "Histoire de l'informatique", value: "histoire" })
    @SlashOption({
      name: "theme",
      description: "Le thème à retirer",
      required: true,
      type: ApplicationCommandOptionType.String,
    })
    theme: string,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const result = await GuildSettingsService.removeTheme(interaction.guildId, theme);

      if (result.status === "not-present") {
        await interaction.editReply(t(lang, "themeRemove.notPresent", { theme: themeLabel(lang, theme as Theme) }));
        return;
      }

      await interaction.editReply(t(lang, "themeRemove.removed", {
        theme: themeLabel(lang, theme as Theme),
        themes: formatThemes(result.themes, lang),
      }));
      await LoggerService.info(`Thème retiré (${theme}) pour le serveur ${interaction.guildId}`);
    } catch (error) {
      await LoggerService.error(`Erreur lors du retrait d'un thème: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "translation",
    description: "Active ou désactive la traduction automatique par réaction drapeau",
  })
  @SlashGroup("config")
  async setTranslation(
    @SlashOption({
      name: "enabled",
      description: "Activer ou désactiver la traduction par drapeau",
      required: true,
      type: ApplicationCommandOptionType.Boolean,
    })
    enabled: boolean,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      await GuildSettingsService.setTranslationEnabled(interaction.guildId, enabled);
      await interaction.editReply(t(lang, enabled ? "translation.enabled" : "translation.disabled"));
      await LoggerService.info(`Traduction par drapeau ${enabled ? "activée" : "désactivée"} pour le serveur ${interaction.guildId}`);
    } catch (error) {
      await LoggerService.error(`Erreur lors de la mise à jour de la traduction: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "add",
    description: "Associe un rôle Discord automatique à un niveau",
  })
  @SlashGroup("level-role", "config")
  async addLevelRole(
    @SlashOption({
      name: "level",
      description: "Niveau requis (1-100)",
      required: true,
      type: ApplicationCommandOptionType.Integer,
      minValue: MIN_LEVEL_ROLE,
      maxValue: MAX_LEVEL_ROLE,
    })
    level: number,
    @SlashOption({
      name: "role",
      description: "Le rôle à attribuer automatiquement",
      required: true,
      type: ApplicationCommandOptionType.Role,
    })
    role: Role,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      if (!LevelRoleService.isValidLevel(level)) {
        await interaction.editReply(t(lang, "levelRole.invalidLevel"));
        return;
      }

      await LevelRoleService.set(interaction.guildId, level, role.id);
      await interaction.editReply(t(lang, "levelRole.added", { level, role: role.id }));
      await LoggerService.info(`Rôle de niveau configuré (niv. ${level} → ${role.id}) pour ${interaction.guildId}`);
    } catch (error) {
      await LoggerService.error(`Erreur /config level-role add: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "remove",
    description: "Supprime le rôle automatique d'un niveau",
  })
  @SlashGroup("level-role", "config")
  async removeLevelRole(
    @SlashOption({
      name: "level",
      description: "Niveau à retirer (1-100)",
      required: true,
      type: ApplicationCommandOptionType.Integer,
      minValue: MIN_LEVEL_ROLE,
      maxValue: MAX_LEVEL_ROLE,
    })
    level: number,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const removed = await LevelRoleService.remove(interaction.guildId, level);
      if (removed) {
        await interaction.editReply(t(lang, "levelRole.removed", { level }));
      } else {
        await interaction.editReply(t(lang, "levelRole.notFound", { level }));
      }
    } catch (error) {
      await LoggerService.error(`Erreur /config level-role remove: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "list",
    description: "Liste les rôles automatiques par niveau configurés",
  })
  @SlashGroup("level-role", "config")
  async listLevelRoles(interaction: CommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const roles = await LevelRoleService.list(interaction.guildId);
      if (roles.length === 0) {
        await interaction.editReply(t(lang, "levelRole.listEmpty"));
        return;
      }

      const lines = roles.map((r) => t(lang, "levelRole.listLine", { level: r.level, role: r.roleId }));
      const embed = new EmbedBuilder()
        .setTitle(t(lang, "levelRole.listTitle"))
        .setColor(0x5865F2)
        .setDescription(lines.join("\n"))
        .setFooter({ text: t(lang, "levelRole.listFooter", { count: roles.length }) })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      await LoggerService.error(`Erreur /config level-role list: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }
}

@Discord()
export class TranslationContextController {
  @ContextMenu({
    name: "Traduire",
    type: ApplicationCommandType.Message,
    ...USER_APP,
  })
  async translateMessage(interaction: MessageContextMenuCommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: 64 });

    let uiLang: Language = DEFAULT_LANGUAGE;
    try {
      let target = FLAG_TO_LANGUAGE["🇫🇷"];

      if (interaction.guildId) {
        uiLang = await GuildSettingsService.getLanguage(interaction.guildId);
        target = resolveTargetLanguage(uiLang) ?? FLAG_TO_LANGUAGE["🇫🇷"];
      } else {
        const locale = interaction.locale ?? "";
        const base = locale.split("-")[0]?.toLowerCase() ?? "";
        uiLang = GuildSettingsService.isValidLanguage(base) ? base : DEFAULT_LANGUAGE;
        target = resolveTargetLanguage(locale) ?? resolveTargetLanguage(uiLang) ?? FLAG_TO_LANGUAGE["🇫🇷"];
      }

      const text = extractTranslatableText(interaction.targetMessage);
      if (!text) {
        await interaction.editReply(t(uiLang, "translate.empty"));
        return;
      }

      const translated = await TranslationService.translate(text, target);
      if (!translated) {
        await interaction.editReply(t(uiLang, "translate.failed"));
        return;
      }

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(t(uiLang, "translate.title", { language: target.name }))
        .setDescription(translated.slice(0, 4096))
        .setFooter({ text: t(uiLang, "translate.footer") })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      await LoggerService.error(`Erreur menu contextuel Traduire: ${error}`);
      await interaction.editReply(t(uiLang, "translate.failed"));
    }
  }
}
