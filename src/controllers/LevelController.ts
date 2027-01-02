import { Discord, Slash, SlashOption } from "discordx";
import {
  ApplicationCommandOptionType,
  CommandInteraction,
  EmbedBuilder,
  User,
} from "discord.js";
import { LevelService } from "../services/LevelService";
import { LoggerService } from "../services/LoggerService";
import { t } from "../i18n";
import { langOf } from "./controllerUtils";

@Discord()
export class LevelController {
  @Slash({
    name: "level",
    description: "Affiche le niveau, l'XP, la progression, le rang et les séries d'un membre",
  })
  async level(
    @SlashOption({
      name: "membre",
      description: "Le membre à consulter (toi par défaut)",
      required: false,
      type: ApplicationCommandOptionType.User,
    })
    member: User | null,
    interaction: CommandInteraction
  ): Promise<void> {
    await interaction.deferReply();
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "level.notInGuild"));
        return;
      }

      const target = member ?? interaction.user;
      const [stats, rankInfo] = await Promise.all([
        LevelService.getStats(interaction.guildId, target.id),
        LevelService.getRank(interaction.guildId, target.id),
      ]);

      const nextLevelXp = LevelService.xpForLevel(stats.level + 1);
      const progress = LevelService.buildProgressBar(stats.xp, stats.level);
      const rankValue = rankInfo.rank !== null
        ? t(lang, "level.rankValue", { rank: rankInfo.rank, total: rankInfo.total })
        : t(lang, "level.unranked");

      const embed = new EmbedBuilder()
        .setTitle(t(lang, "level.title", { user: target.username }))
        .setColor(0x5865F2)
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: t(lang, "level.level"), value: `${stats.level}`, inline: true },
          { name: t(lang, "level.rank"), value: rankValue, inline: true },
          { name: t(lang, "level.xp"), value: `${stats.xp} / ${nextLevelXp}`, inline: true },
          {
            name: t(lang, "level.progress"),
            value: `\`[${progress.bar}]\` **${progress.percent}%** (${progress.currentInLevel} / ${progress.neededInLevel} XP)`,
            inline: false,
          },
          { name: t(lang, "level.quiz"), value: `${stats.quizCorrect} / ${stats.quizAnswered}`, inline: true },
          {
            name: t(lang, "level.streak"),
            value: t(lang, "level.streakValue", { current: stats.currentStreak, best: stats.bestStreak }),
            inline: true,
          }
        )
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      await LoggerService.error(`Erreur /level: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "leaderboard",
    description: "Classement XP du serveur",
  })
  async leaderboard(interaction: CommandInteraction): Promise<void> {
    await interaction.deferReply();
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "level.notInGuild"));
        return;
      }

      const entries = await LevelService.xpLeaderboard(interaction.guildId, 10);
      if (entries.length === 0) {
        await interaction.editReply(t(lang, "leaderboard.empty"));
        return;
      }

      const lines = entries.map((entry, index) =>
        t(lang, "leaderboard.xpLine", { rank: index + 1, user: entry.userId, level: entry.level, xp: entry.xp })
      );

      const embed = new EmbedBuilder()
        .setTitle(t(lang, "leaderboard.xpTitle"))
        .setColor(0x5865F2)
        .setDescription(lines.join("\n"))
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      await LoggerService.error(`Erreur /leaderboard: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }

  @Slash({
    name: "quiz-leaderboard",
    description: "Classement des bonnes réponses au quiz",
  })
  async quizLeaderboard(interaction: CommandInteraction): Promise<void> {
    await interaction.deferReply();
    const lang = await langOf(interaction.guildId);

    try {
      if (!interaction.guildId) {
        await interaction.editReply(t(lang, "level.notInGuild"));
        return;
      }

      const entries = await LevelService.quizLeaderboard(interaction.guildId, 10);
      if (entries.length === 0) {
        await interaction.editReply(t(lang, "leaderboard.quizEmpty"));
        return;
      }

      const lines = entries.map((entry, index) =>
        t(lang, "leaderboard.quizLine", {
          rank: index + 1,
          user: entry.userId,
          correct: entry.quizCorrect,
          answered: entry.quizAnswered,
        })
      );

      const embed = new EmbedBuilder()
        .setTitle(t(lang, "leaderboard.quizTitle"))
        .setColor(0x5865F2)
        .setDescription(lines.join("\n"))
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      await LoggerService.error(`Erreur /quiz-leaderboard: ${error}`);
      await interaction.editReply(t(lang, "common.error"));
    }
  }
}
