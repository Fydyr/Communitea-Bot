import { Discord, Slash, SlashGroup, SlashOption, SlashChoice, ButtonComponent } from "discordx";
import {
  CommandInteraction,
  ButtonInteraction,
  ChannelType,
  TextChannel,
  NewsChannel,
  Role,
  EmbedBuilder,
  ApplicationCommandOptionType,
} from "discord.js";
import { AnecdoteService } from "../services/AnecdoteService";
import { QuizService, MANUAL_QUIZ_DURATION_MS } from "../services/QuizService";
import { LoggerService } from "../services/LoggerService";
import { DEFAULT_LANGUAGE, GuildSettingsService } from "../services/GuildSettingsService";
import { getMissingChannelPermissions } from "../services/channelUtils";
import { DEFAULT_QUIZ_DIFFICULTY, isQuizDifficulty } from "../services/quizUtils";
import { t } from "../i18n";
import { prisma } from "../lib/prisma";
import { USER_APP, formatHours, hasAdminPermission, langOf } from "./controllerUtils";

@Discord()
@SlashGroup({
  name: "quiz",
  description: "Quiz tech interactifs et programmation",
  ...USER_APP,
})
export class QuizController {
  @Slash({
    name: "play",
    description: "Lance un quiz tech interactif",
  })
  @SlashGroup("quiz")
  async quiz(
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
      description: "Thème spécifique pour ce quiz (optionnel)",
      required: false,
      type: ApplicationCommandOptionType.String,
    })
    theme: string | null,
    @SlashChoice({ name: "Facile", value: "facile" })
    @SlashChoice({ name: "Moyen", value: "moyen" })
    @SlashChoice({ name: "Difficile", value: "difficile" })
    @SlashOption({
      name: "difficulte",
      description: "Niveau de difficulté (moyen par défaut)",
      required: false,
      type: ApplicationCommandOptionType.String,
    })
    difficulte: string | null,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply();
    const lang = await langOf(interaction.guildId);

    try {
      const selectedTheme = theme && GuildSettingsService.isValidTheme(theme) ? theme : undefined;
      const difficulty = difficulte && isQuizDifficulty(difficulte) ? difficulte : DEFAULT_QUIZ_DIFFICULTY;

      const generated = interaction.guildId
        ? await QuizService.generateForGuild(interaction.guildId, { theme: selectedTheme, difficulty })
        : await QuizService.generate(
            DEFAULT_LANGUAGE,
            selectedTheme ? AnecdoteService.buildThemesContext([selectedTheme]) : "",
            undefined,
            difficulty
          );

      if (!generated) {
        await interaction.editReply(t(lang, "quiz.failed"));
        return;
      }

      const { embeds, components } = QuizService.buildMessage(
        generated.quiz,
        generated.lang,
        MANUAL_QUIZ_DURATION_MS,
        difficulty
      );
      await interaction.editReply({ embeds, components });

      const message = await interaction.fetchReply();
      await QuizService.registerActiveQuiz({
        guildId: interaction.guildId,
        channelId: message.channelId ?? interaction.channelId,
        messageId: message.id,
        quiz: generated.quiz,
        lang: generated.lang,
        difficulty,
        durationMs: MANUAL_QUIZ_DURATION_MS,
      });

      if (interaction.guildId) {
        await QuizService.saveSentQuiz(interaction.guildId, generated.quiz.question);
      }
    } catch (error) {
      await LoggerService.error(`Erreur /quiz play: ${error}`);
      await interaction.editReply(t(lang, "quiz.failed"));
    }
  }

  @Slash({
    name: "setup",
    description: "Configure un channel dédié pour recevoir les quiz programmés",
  })
  @SlashGroup("quiz")
  async setupQuizChannel(
    @SlashOption({
      name: "channel",
      description: "Le channel où envoyer les quiz",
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

      const existing = await prisma.quizChannel.findUnique({
        where: { guildId_channelId: { guildId: interaction.guildId, channelId: channel.id } },
      });

      if (existing) {
        await prisma.quizChannel.update({
          where: { id: existing.id },
          data: { roleId: role?.id || null },
        });
        await interaction.editReply(t(lang, "quizSetup.updated", { channel: channel.id, roleSuffix }));
      } else {
        await prisma.quizChannel.create({
          data: { guildId: interaction.guildId, channelId: channel.id, roleId: role?.id || null },
        });
        await interaction.editReply(t(lang, "quizSetup.created", { channel: channel.id, roleSuffix }));
      }

      await LoggerService.success(`Salon de quiz configuré: ${channel.name} (${interaction.guildId})`);
    } catch (error) {
      await LoggerService.error(`Erreur lors de la configuration du salon de quiz: ${error}`);
      await interaction.editReply(t(lang, "quizSetup.error"));
    }
  }

  @Slash({
    name: "remove",
    description: "Retire un channel dédié de la configuration des quiz",
  })
  @SlashGroup("quiz")
  async removeQuizChannel(
    @SlashOption({
      name: "channel",
      description: "Le channel à retirer",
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
      const deleted = await prisma.quizChannel.deleteMany({
        where: { guildId: interaction.guildId, channelId: channel.id },
      });

      if (deleted.count > 0) {
        await interaction.editReply(t(lang, "quizRemove.success", { channel: channel.id }));
        await LoggerService.info(`Salon de quiz retiré: ${channel.name} (${interaction.guildId})`);
      } else {
        await interaction.editReply(t(lang, "quizRemove.notConfigured", { channel: channel.id }));
      }
    } catch (error) {
      await LoggerService.error(`Erreur lors de la suppression du salon de quiz: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "list",
    description: "Liste les channels dédiés configurés pour les quiz sur ce serveur",
  })
  @SlashGroup("quiz")
  async listQuizChannels(interaction: CommandInteraction): Promise<void> {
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
      const channels = await prisma.quizChannel.findMany({
        where: { guildId: interaction.guildId },
      });

      if (channels.length === 0) {
        await interaction.editReply(t(lang, "quizList.empty"));
        return;
      }

      const embed = new EmbedBuilder()
        .setTitle(t(lang, "quizList.title"))
        .setColor(0x5865F2)
        .setDescription(
          channels.map((c: { channelId: string; roleId: string | null }) =>
            `• <#${c.channelId}>${c.roleId ? ` → <@&${c.roleId}>` : ""}`
          ).join("\n")
        )
        .setFooter({ text: t(lang, "quizList.footer", { count: channels.length }) })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      await LoggerService.error(`Erreur lors du listage des salons de quiz: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "hour-add",
    description: "Ajoute une heure d'envoi automatique de quiz (0-23)",
  })
  @SlashGroup("quiz")
  async addQuizHour(
    @SlashOption({
      name: "hour",
      description: "L'heure (0-23) à laquelle envoyer un quiz",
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

    if (!interaction.guildId) {
      await interaction.editReply(t(lang, "common.notInGuild"));
      return;
    }
    if (!hasAdminPermission(interaction)) {
      await interaction.editReply(t(lang, "common.noPermission"));
      return;
    }

    try {
      const result = await GuildSettingsService.addQuizHour(interaction.guildId, hour);

      switch (result.status) {
        case "invalid":
          await interaction.editReply(t(lang, "hourAdd.invalid"));
          return;
        case "exists":
          await interaction.editReply(t(lang, "quizHour.exists", { hour }));
          return;
        case "added":
          await interaction.editReply(t(lang, "quizHour.added", { hour, hours: formatHours(result.hours, lang) }));
          await LoggerService.info(`Heure de quiz ajoutée (${hour}h) pour le serveur ${interaction.guildId}`);
          return;
      }
    } catch (error) {
      await LoggerService.error(`Erreur lors de l'ajout d'une heure de quiz: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "hour-remove",
    description: "Retire une heure d'envoi automatique de quiz (0-23)",
  })
  @SlashGroup("quiz")
  async removeQuizHour(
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

    if (!interaction.guildId) {
      await interaction.editReply(t(lang, "common.notInGuild"));
      return;
    }
    if (!hasAdminPermission(interaction)) {
      await interaction.editReply(t(lang, "common.noPermission"));
      return;
    }

    try {
      const result = await GuildSettingsService.removeQuizHour(interaction.guildId, hour);

      if (result.status === "not-present") {
        await interaction.editReply(t(lang, "quizHour.notPresent", { hour }));
        return;
      }

      if (result.emptied) {
        await interaction.editReply(t(lang, "quizHour.emptied", { hour }));
      } else {
        await interaction.editReply(t(lang, "quizHour.removed", { hour, hours: formatHours(result.hours, lang) }));
      }
      await LoggerService.info(`Heure de quiz retirée (${hour}h) pour le serveur ${interaction.guildId}`);
    } catch (error) {
      await LoggerService.error(`Erreur lors du retrait d'une heure de quiz: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @ButtonComponent({ id: /^quiz_[0-3]$/ })
  async quizAnswer(interaction: ButtonInteraction): Promise<void> {
    await QuizService.handleAnswer(interaction);
  }
}
