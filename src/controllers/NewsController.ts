import { Discord, Slash, SlashGroup, SlashOption } from "discordx";
import {
  CommandInteraction,
  PermissionFlagsBits,
  ChannelType,
  TextChannel,
  NewsChannel,
  Role,
  EmbedBuilder,
  ApplicationCommandOptionType,
} from "discord.js";
import { NewsService } from "../services/NewsService";
import { GuildNewsFeedService } from "../services/GuildNewsFeedService";
import { LoggerService } from "../services/LoggerService";
import { GuildSettingsService } from "../services/GuildSettingsService";
import { getMissingChannelPermissions } from "../services/channelUtils";
import { t } from "../i18n";
import { prisma } from "../lib/prisma";
import { formatHours, langOf } from "./controllerUtils";

@Discord()
@SlashGroup({
  name: "news",
  description: "Actualités tech quotidiennes et flux RSS",
  defaultMemberPermissions: PermissionFlagsBits.Administrator,
})
export class NewsController {
  @Slash({
    name: "setup",
    description: "Configure le salon qui recevra les news quotidiennes",
  })
  @SlashGroup("news")
  async setupNews(
    @SlashOption({
      name: "channel",
      description: "Le salon où envoyer les news",
      required: true,
      type: ApplicationCommandOptionType.Channel,
      channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
    })
    channel: TextChannel | NewsChannel,
    @SlashOption({
      name: "role",
      description: "Le rôle à mentionner lors de l'envoi (optionnel)",
      required: false,
      type: ApplicationCommandOptionType.Role,
    })
    role: Role | null,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const missing = getMissingChannelPermissions(channel, interaction.guild?.members?.me);
      if (missing.length > 0) {
        await interaction.editReply(
          t(lang, "channel.missingPermissions", { channel: channel.id, permissions: missing.join(", ") })
        );
        return;
      }

      const roleSuffix = role ? t(lang, "setup.roleSuffix", { role: role.id }) : "";

      const existing = await prisma.newsChannel.findUnique({
        where: { guildId_channelId: { guildId: interaction.guildId, channelId: channel.id } },
      });

      if (existing) {
        await prisma.newsChannel.update({
          where: { id: existing.id },
          data: { roleId: role?.id || null },
        });
        await interaction.editReply(t(lang, "newsSetup.updated", { channel: channel.id, roleSuffix }));
      } else {
        await prisma.newsChannel.create({
          data: { guildId: interaction.guildId, channelId: channel.id, roleId: role?.id || null },
        });
        await interaction.editReply(t(lang, "newsSetup.created", { channel: channel.id, roleSuffix }));
      }

      await LoggerService.success(`Salon de news configuré: ${channel.name} (${interaction.guildId})`);
    } catch (error) {
      await LoggerService.error(`Erreur lors de la configuration du salon de news: ${error}`);
      await interaction.editReply(t(lang, "newsSetup.error"));
    }
  }

  @Slash({
    name: "remove",
    description: "Retire un salon de la configuration des news",
  })
  @SlashGroup("news")
  async removeNews(
    @SlashOption({
      name: "channel",
      description: "Le salon à retirer",
      required: true,
      type: ApplicationCommandOptionType.Channel,
      channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
    })
    channel: TextChannel | NewsChannel,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const deleted = await prisma.newsChannel.deleteMany({
        where: { guildId: interaction.guildId, channelId: channel.id },
      });

      if (deleted.count > 0) {
        await interaction.editReply(t(lang, "newsRemove.success", { channel: channel.id }));
        await LoggerService.info(`Salon de news retiré: ${channel.name} (${interaction.guildId})`);
      } else {
        await interaction.editReply(t(lang, "newsRemove.notConfigured", { channel: channel.id }));
      }
    } catch (error) {
      await LoggerService.error(`Erreur lors de la suppression du salon de news: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "list",
    description: "Liste les salons configurés pour les news sur ce serveur",
  })
  @SlashGroup("news")
  async listNews(interaction: CommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const channels = await prisma.newsChannel.findMany({ where: { guildId: interaction.guildId } });

      if (channels.length === 0) {
        await interaction.editReply(t(lang, "newsList.empty"));
        return;
      }

      const embed = new EmbedBuilder()
        .setTitle(t(lang, "newsList.title"))
        .setColor(0x5865F2)
        .setDescription(
          channels
            .map((c) => (c.roleId ? `<#${c.channelId}> → <@&${c.roleId}>` : `<#${c.channelId}>`))
            .join("\n")
        )
        .setFooter({ text: t(lang, "newsList.footer", { count: channels.length }) })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      await LoggerService.error(`Erreur lors du listage des salons de news: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "hour-add",
    description: "Ajoute une heure d'envoi quotidien des news (0-23)",
  })
  @SlashGroup("news")
  async addNewsHour(
    @SlashOption({
      name: "hour",
      description: "L'heure (0-23) à ajouter",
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

      const result = await GuildSettingsService.addNewsHour(interaction.guildId, hour);

      if (result.status === "invalid") {
        await interaction.editReply(t(lang, "hourAdd.invalid"));
        return;
      }

      if (result.status === "exists") {
        await interaction.editReply(t(lang, "newsHour.exists", { hour }));
        return;
      }

      await interaction.editReply(
        t(lang, "newsHour.added", { hour, hours: formatHours(result.hours, lang) })
      );
      await LoggerService.info(`Heure de news ajoutée (${hour}h) pour le serveur ${interaction.guildId}`);
    } catch (error) {
      await LoggerService.error(`Erreur lors de l'ajout d'une heure de news: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "hour-remove",
    description: "Retire une heure d'envoi quotidien des news (0-23)",
  })
  @SlashGroup("news")
  async removeNewsHour(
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

      const result = await GuildSettingsService.removeNewsHour(interaction.guildId, hour);

      if (result.status === "not-present") {
        await interaction.editReply(t(lang, "newsHour.notPresent", { hour }));
        return;
      }

      if (result.emptied) {
        await interaction.editReply(t(lang, "newsHour.emptied", { hour }));
      } else {
        await interaction.editReply(
          t(lang, "newsHour.removed", { hour, hours: formatHours(result.hours, lang) })
        );
      }
      await LoggerService.info(`Heure de news retirée (${hour}h) pour le serveur ${interaction.guildId}`);
    } catch (error) {
      await LoggerService.error(`Erreur lors du retrait d'une heure de news: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "send",
    description: "Envoie immédiatement le digest de news dans les salons configurés",
  })
  @SlashGroup("news")
  async sendNews(interaction: CommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const configured = await prisma.newsChannel.count({ where: { guildId: interaction.guildId } });

      if (configured === 0) {
        await interaction.editReply(t(lang, "news.noChannel"));
        return;
      }

      const delivered = await NewsService.sendDigestToGuild(interaction.guildId);

      if (delivered.length === 0) {
        await interaction.editReply(t(lang, "news.failed"));
        return;
      }

      await interaction.editReply(
        t(lang, "news.success", { channels: delivered.map((id) => `<#${id}>`).join(", ") })
      );
    } catch (error) {
      await LoggerService.error(`Erreur lors de l'envoi manuel des news: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "feed-add",
    description: "Ajoute un flux RSS personnalisé pour ce serveur",
  })
  @SlashGroup("news")
  async addFeed(
    @SlashOption({
      name: "url",
      description: "URL publique http(s) du flux RSS ou Atom",
      required: true,
      type: ApplicationCommandOptionType.String,
    })
    url: string,
    @SlashOption({
      name: "name",
      description: "Nom d'affichage de la source (optionnel)",
      required: false,
      type: ApplicationCommandOptionType.String,
    })
    name: string | null,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const result = await GuildNewsFeedService.add(interaction.guildId, url, name);

      switch (result.status) {
        case "invalid-url":
          await interaction.editReply(t(lang, "newsFeed.invalidUrl"));
          return;
        case "exists":
          await interaction.editReply(t(lang, "newsFeed.exists"));
          return;
        case "limit-reached":
          await interaction.editReply(t(lang, "newsFeed.limitReached", { max: result.max }));
          return;
        case "added":
          await interaction.editReply(t(lang, "newsFeed.added", { url: result.url }));
          await LoggerService.info(`Flux RSS personnalisé ajouté (${result.url}) pour ${interaction.guildId}`);
          return;
      }
    } catch (error) {
      await LoggerService.error(`Erreur /news feed-add: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "feed-remove",
    description: "Retire un flux RSS personnalisé de ce serveur",
  })
  @SlashGroup("news")
  async removeFeed(
    @SlashOption({
      name: "url",
      description: "URL du flux RSS à retirer",
      required: true,
      type: ApplicationCommandOptionType.String,
    })
    url: string,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const removed = await GuildNewsFeedService.remove(interaction.guildId, url);
      if (removed) {
        await interaction.editReply(t(lang, "newsFeed.removed", { url: url.trim() }));
      } else {
        await interaction.editReply(t(lang, "newsFeed.notFound", { url: url.trim() }));
      }
    } catch (error) {
      await LoggerService.error(`Erreur /news feed-remove: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "feed-list",
    description: "Liste les flux RSS personnalisés configurés sur ce serveur",
  })
  @SlashGroup("news")
  async listFeeds(interaction: CommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const feeds = await GuildNewsFeedService.list(interaction.guildId);
      if (feeds.length === 0) {
        await interaction.editReply(t(lang, "newsFeed.listEmpty"));
        return;
      }

      const embed = new EmbedBuilder()
        .setTitle(t(lang, "newsFeed.listTitle"))
        .setColor(0x5865F2)
        .setDescription(
          feeds.map((f) => (f.name ? `• **${f.name}** — <${f.url}>` : `• <${f.url}>`)).join("\n")
        )
        .setFooter({ text: t(lang, "newsFeed.listFooter", { count: feeds.length }) })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      await LoggerService.error(`Erreur /news feed-list: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }
}
