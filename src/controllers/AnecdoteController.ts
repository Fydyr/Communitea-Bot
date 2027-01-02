import { Discord, Slash, SlashGroup, SlashOption, ButtonComponent } from "discordx";
import {
  CommandInteraction,
  ButtonInteraction,
  ChannelType,
  TextChannel,
  NewsChannel,
  Role,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ApplicationCommandOptionType,
} from "discord.js";
import { AnecdoteService } from "../services/AnecdoteService";
import { LevelService } from "../services/LevelService";
import { LevelRoleService } from "../services/LevelRoleService";
import { LoggerService } from "../services/LoggerService";
import { type Language } from "../services/GuildSettingsService";
import { getMissingChannelPermissions } from "../services/channelUtils";
import { t } from "../i18n";
import { prisma } from "../lib/prisma";
import { config } from "../config";
import { USER_APP, hasAdminPermission, langOf } from "./controllerUtils";

interface HistoryPage {
  items: { title: string; sentAt: Date; upvotes: number; downvotes: number }[];
  total: number;
  pages: number;
  page: number;
}

/** Construit l'embed + boutons de pagination de l'historique. */
function buildHistoryView(data: HistoryPage, lang: Language): {
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder>[];
} {
  const embed = new EmbedBuilder()
    .setTitle(t(lang, "history.title"))
    .setColor(0x5865F2)
    .setTimestamp();

  if (data.total === 0) {
    embed.setDescription(t(lang, "history.empty"));
    return { embeds: [embed], components: [] };
  }

  const lines = data.items.map((item) => {
    const ts = Math.floor(item.sentAt.getTime() / 1000);
    return `**${item.title}**\n<t:${ts}:f> · 👍 ${item.upvotes} · 👎 ${item.downvotes}`;
  });
  embed
    .setDescription(lines.join("\n\n"))
    .setFooter({ text: t(lang, "history.footer", { page: data.page + 1, pages: data.pages, total: data.total }) });

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`hist:prev:${data.page - 1}`)
      .setLabel("◀")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(data.page <= 0),
    new ButtonBuilder()
      .setCustomId(`hist:next:${data.page + 1}`)
      .setLabel("▶")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(data.page >= data.pages - 1)
  );

  return { embeds: [embed], components: [row] };
}

@Discord()
@SlashGroup({
  name: "anecdote",
  description: "Anecdotes informatiques quotidiennes et à la demande",
  ...USER_APP,
})
export class AnecdoteController {
  @Slash({
    name: "setup",
    description: "Configure le channel pour recevoir les anecdotes quotidiennes",
  })
  @SlashGroup("anecdote")
  async setupAnecdote(
    @SlashOption({
      name: "channel",
      description: "Le channel où envoyer les anecdotes",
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

    if (!interaction.guildId) {
      await interaction.editReply(t(lang, "common.notInGuild"));
      return;
    }
    if (!hasAdminPermission(interaction)) {
      await interaction.editReply(t(lang, "common.noPermission"));
      return;
    }

    try {
      const missing = getMissingChannelPermissions(channel, interaction.guild?.members?.me);
      if (missing.length > 0) {
        await interaction.editReply(
          t(lang, "channel.missingPermissions", { channel: channel.id, permissions: missing.join(", ") })
        );
        return;
      }

      const roleSuffix = role ? t(lang, "setup.roleSuffix", { role: role.id }) : "";

      const existing = await prisma.anecdoteChannel.findUnique({
        where: {
          guildId_channelId: {
            guildId: interaction.guildId,
            channelId: channel.id,
          },
        },
      });

      if (existing) {
        await prisma.anecdoteChannel.update({
          where: { id: existing.id },
          data: { roleId: role?.id || null },
        });
        await interaction.editReply(t(lang, "setup.updated", { channel: channel.id, roleSuffix }));
      } else {
        await prisma.anecdoteChannel.create({
          data: {
            guildId: interaction.guildId,
            channelId: channel.id,
            roleId: role?.id || null,
          },
        });
        await interaction.editReply(t(lang, "setup.created", { channel: channel.id, roleSuffix }));
      }

      await LoggerService.success(`Anecdote channel configuré: ${channel.name} (${interaction.guildId})`);
    } catch (error) {
      await LoggerService.error(`Erreur lors de la configuration du channel d'anecdotes: ${error}`);
      await interaction.editReply(t(lang, "setup.error"));
    }
  }

  @Slash({
    name: "remove",
    description: "Retire la configuration d'anecdotes pour un channel",
  })
  @SlashGroup("anecdote")
  async removeAnecdote(
    @SlashOption({
      name: "channel",
      description: "Le channel à retirer de la configuration",
      required: true,
      type: ApplicationCommandOptionType.Channel,
      channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
    })
    channel: TextChannel | NewsChannel,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    if (!interaction.guildId) {
      await interaction.editReply(t(lang, "common.notInGuild"));
      return;
    }
    if (!hasAdminPermission(interaction)) {
      await interaction.editReply(t(lang, "common.noPermission"));
      return;
    }

    try {
      const deleted = await prisma.anecdoteChannel.deleteMany({
        where: {
          guildId: interaction.guildId,
          channelId: channel.id,
        },
      });

      if (deleted.count > 0) {
        await interaction.editReply(t(lang, "remove.success", { channel: channel.id }));
        await LoggerService.info(`Anecdote channel retiré: ${channel.name} (${interaction.guildId})`);
      } else {
        await interaction.editReply(t(lang, "remove.notConfigured", { channel: channel.id }));
      }
    } catch (error) {
      await LoggerService.error(`Erreur lors de la suppression du channel d'anecdotes: ${error}`);
      await interaction.editReply(t(lang, "remove.error"));
    }
  }

  @Slash({
    name: "list",
    description: "Liste les channels configurés pour les anecdotes sur ce serveur",
  })
  @SlashGroup("anecdote")
  async listAnecdotes(interaction: CommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    if (!interaction.guildId) {
      await interaction.editReply(t(lang, "common.notInGuild"));
      return;
    }
    if (!hasAdminPermission(interaction)) {
      await interaction.editReply(t(lang, "common.noPermission"));
      return;
    }

    try {
      const channels = await prisma.anecdoteChannel.findMany({
        where: { guildId: interaction.guildId },
      });

      if (channels.length === 0) {
        await interaction.editReply(t(lang, "list.empty"));
        return;
      }

      const embed = new EmbedBuilder()
        .setTitle(t(lang, "list.title"))
        .setColor(0x5865F2)
        .setDescription(
          channels.map((c: { channelId: string; roleId: string | null }) =>
            `• <#${c.channelId}>${c.roleId ? ` → <@&${c.roleId}>` : ""}`
          ).join("\n")
        )
        .setFooter({ text: t(lang, "list.footer", { count: channels.length }) })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      await LoggerService.error(`Erreur lors de la liste des channels d'anecdotes: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "send",
    description: "Envoie immédiatement une anecdote dans les channels configurés du serveur",
  })
  @SlashGroup("anecdote")
  async sendAnecdote(interaction: CommandInteraction): Promise<void> {
    const lang = await langOf(interaction.guildId);

    if (interaction.user.id !== config.ownerId) {
      await interaction.reply({ content: t(lang, "send.noPermission"), flags: 64 });
      return;
    }

    await interaction.deferReply({ flags: 64 });

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "common.notInGuild"));
        return;
      }

      const sentChannelIds = await AnecdoteService.sendAnecdotesToGuild(interaction.guildId);

      if (sentChannelIds.length === 0) {
        await interaction.editReply(t(lang, "send.noChannel"));
        return;
      }

      const channelMentions = sentChannelIds.map((id) => `<#${id}>`).join(", ");
      await interaction.editReply(t(lang, "send.success", { channels: channelMentions }));
    } catch (error) {
      await LoggerService.error(`Erreur lors de l'envoi manuel de l'anecdote: ${error}`);
      await interaction.editReply(t(lang, "send.error"));
    }
  }

  @Slash({
    name: "stats",
    description: "Affiche les statistiques des anecdotes",
  })
  @SlashGroup("anecdote")
  async anecdoteStats(interaction: CommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    if (interaction.guildId && !hasAdminPermission(interaction)) {
      await interaction.editReply(t(lang, "common.noPermission"));
      return;
    }

    try {
      const totalChannels = await prisma.anecdoteChannel.count();
      const guildChannels = interaction.guildId
        ? await prisma.anecdoteChannel.count({ where: { guildId: interaction.guildId } })
        : 0;
      const totalAnecdotes = await AnecdoteService.getSentAnecdotesCount();

      const embed = new EmbedBuilder()
        .setTitle(t(lang, "stats.title"))
        .setColor(0x5865F2)
        .addFields(
          { name: t(lang, "stats.sent"), value: `${totalAnecdotes}`, inline: true },
          { name: t(lang, "stats.channelsGlobal"), value: `${totalChannels}`, inline: true },
          { name: t(lang, "stats.channelsGuild"), value: `${guildChannels}`, inline: true }
        )
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      await LoggerService.error(`Erreur lors de l'affichage des stats: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "about",
    description: "Génère une anecdote sur un sujet précis",
  })
  @SlashGroup("anecdote")
  async anecdoteAbout(
    @SlashOption({
      name: "sujet",
      description: "Le sujet de l'anecdote (ex: Linux, Ada Lovelace, le bug de l'an 2000)",
      required: true,
      type: ApplicationCommandOptionType.String,
    })
    topic: string,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply();
    const lang = await langOf(interaction.guildId);

    try {
      const result = await AnecdoteService.buildAboutEmbed(topic, lang);
      if (!result) {
        await interaction.editReply(t(lang, "about.failed"));
        return;
      }

      const components = interaction.guildId ? AnecdoteService.voteComponents() : [];
      await interaction.editReply({ embeds: [result.embed], components });

      if (interaction.guildId) {
        const message = await interaction.fetchReply();
        await AnecdoteService.trackSentMessage(message, interaction.guildId, result.title, lang);
      }
    } catch (error) {
      await LoggerService.error(`Erreur /anecdote about: ${error}`);
      await interaction.editReply(t(lang, "about.failed"));
    }
  }

  @Slash({
    name: "history",
    description: "Affiche l'historique des anecdotes envoyées sur ce serveur",
  })
  @SlashGroup("anecdote")
  async anecdoteHistory(interaction: CommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: 64 });
    const lang = await langOf(interaction.guildId);

    if (!interaction.guildId) {
      await interaction.editReply(t(lang, "common.notInGuild"));
      return;
    }
    if (!hasAdminPermission(interaction)) {
      await interaction.editReply(t(lang, "common.noPermission"));
      return;
    }

    try {
      const data = await AnecdoteService.getHistoryPage(interaction.guildId, 0);
      await interaction.editReply(buildHistoryView(data, lang));
    } catch (error) {
      await LoggerService.error(`Erreur /anecdote history: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @ButtonComponent({ id: "vote:up" })
  async voteUp(interaction: ButtonInteraction): Promise<void> {
    await this.handleVote(interaction, 1);
  }

  @ButtonComponent({ id: "vote:down" })
  async voteDown(interaction: ButtonInteraction): Promise<void> {
    await this.handleVote(interaction, -1);
  }

  private async handleVote(interaction: ButtonInteraction, value: 1 | -1): Promise<void> {
    try {
      const result = await AnecdoteService.applyVote(interaction.message.id, interaction.user.id, value);
      if (!result) {
        await interaction.deferUpdate();
        return;
      }
      await interaction.update({ components: AnecdoteService.voteComponents(result.upvotes, result.downvotes) });

      if (interaction.guildId) {
        const award = await LevelService.award(interaction.guildId, interaction.user.id, "vote", interaction.message.id);
        if (award?.leveledUp) {
          await LevelRoleService.syncMemberRoles(interaction.guild, interaction.user.id, award.level);
          const lang = await langOf(interaction.guildId);
          await interaction.followUp({ content: t(lang, "level.up", { user: interaction.user.id, level: award.level }) });
        }
      }
    } catch (error) {
      await LoggerService.error(`Erreur lors d'un vote: ${error}`);
      try {
        await interaction.deferUpdate();
      } catch {
        // interaction déjà traitée
      }
    }
  }

  @ButtonComponent({ id: /^hist:(prev|next):\d+$/ })
  async historyPage(interaction: ButtonInteraction): Promise<void> {
    try {
      if (!interaction.guildId) {
        return;
      }

      const lang = await langOf(interaction.guildId);
      const page = parseInt(interaction.customId.split(":")[2] ?? "0", 10) || 0;
      const data = await AnecdoteService.getHistoryPage(interaction.guildId, page);
      await interaction.update(buildHistoryView(data, lang));
    } catch (error) {
      await LoggerService.error(`Erreur pagination historique: ${error}`);
    }
  }
}
