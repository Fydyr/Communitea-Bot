import {
  TextChannel,
  NewsChannel,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ButtonInteraction,
} from "discord.js";
import { Prisma } from "@prisma/client";
import { bot } from "../index";
import { prisma } from "../lib/prisma";
import { DEFAULT_LANGUAGE, GuildSettingsService, type Language, type Theme } from "./GuildSettingsService";
import { AnecdoteService } from "./AnecdoteService";
import { GeminiService, type QuizData } from "./GeminiService";
import { LevelService } from "./LevelService";
import { LevelRoleService } from "./LevelRoleService";
import { LoggerService } from "./LoggerService";
import {
  DEFAULT_QUIZ_DIFFICULTY,
  computeQuizStats,
  isQuizDifficulty,
  type QuizDifficulty,
} from "./quizUtils";
import { isUnknownChannelError } from "./channelUtils";
import { t, type MessageKey } from "../i18n";

export const MANUAL_QUIZ_DURATION_MS = 60_000;
/** Durée de réponse pour les quiz automatiques (programmés) : 5 minutes. */
export const AUTO_QUIZ_DURATION_MS = 5 * 60_000;
/** Conservation des quiz clôturés avant purge automatique : 30 jours. */
export const ACTIVE_QUIZ_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

const OPTION_LETTERS = ["A", "B", "C", "D"];

function normalizeLanguage(value: string): Language {
  return GuildSettingsService.isValidLanguage(value) ? value : DEFAULT_LANGUAGE;
}

function normalizeDifficulty(value: string): QuizDifficulty {
  return isQuizDifficulty(value) ? value : DEFAULT_QUIZ_DIFFICULTY;
}

export interface RegisterActiveQuizParams {
  guildId: string | null;
  channelId: string;
  messageId: string;
  quiz: QuizData;
  lang: Language;
  difficulty?: QuizDifficulty;
  durationMs?: number;
  now?: Date;
}

export class QuizService {
  /** Génère un quiz dans une langue donnée (thèmes et difficulté optionnels). */
  public static async generate(
    language: Language,
    themesContext = "",
    guildId?: string,
    difficulty: QuizDifficulty = DEFAULT_QUIZ_DIFFICULTY
  ): Promise<{ quiz: QuizData; lang: Language; difficulty: QuizDifficulty } | null> {
    const quiz = await GeminiService.generateQuiz(language, themesContext, guildId, difficulty);
    if (!quiz) {
      return null;
    }
    return { quiz, lang: language, difficulty };
  }

  /** Génère un quiz pour un serveur (langue + thèmes + mémoire + difficulté). */
  public static async generateForGuild(
    guildId: string,
    options: { theme?: Theme; difficulty?: QuizDifficulty } = {}
  ): Promise<{ quiz: QuizData; lang: Language; difficulty: QuizDifficulty } | null> {
    const settings = await GuildSettingsService.get(guildId);
    const themes = options.theme ? [options.theme] : settings.themes;
    const difficulty = options.difficulty ?? DEFAULT_QUIZ_DIFFICULTY;
    return this.generate(settings.language, AnecdoteService.buildThemesContext(themes), guildId, difficulty);
  }

  /**
   * Mémorise la question d'un quiz envoyée sur un serveur, pour éviter de la
   * répéter lors des prochaines générations (filtré côté Gemini).
   */
  public static async saveSentQuiz(guildId: string, question: string): Promise<void> {
    try {
      await prisma.sentQuiz.create({ data: { guildId, question: question.trim() } });
    } catch (error) {
      await LoggerService.error(`Erreur lors de la sauvegarde du quiz pour le serveur ${guildId}: ${error}`);
    }
  }

  /** Embed + boutons (actifs) pour un quiz. */
  public static buildMessage(
    quiz: QuizData,
    lang: Language,
    durationMs: number = MANUAL_QUIZ_DURATION_MS,
    difficulty: QuizDifficulty = DEFAULT_QUIZ_DIFFICULTY
  ): {
    embeds: EmbedBuilder[];
    components: ActionRowBuilder<ButtonBuilder>[];
  } {
    const optionsText = quiz.options
      .map((option, index) => `**${OPTION_LETTERS[index]}.** ${option}`)
      .join("\n");

    const minutes = Math.round(durationMs / 60_000);
    const difficultyLabel = t(lang, `quiz.difficulty.${difficulty}` as MessageKey);

    const embed = new EmbedBuilder()
      .setTitle(`${t(lang, "quiz.title")} · ${difficultyLabel}`)
      .setColor(0x5865F2)
      .setDescription(`${quiz.question}\n\n${optionsText}`)
      .setFooter({ text: t(lang, "quiz.footer", { minutes }) })
      .setTimestamp();

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      quiz.options.map((_option, index) =>
        new ButtonBuilder()
          .setCustomId(`quiz_${index}`)
          .setLabel(OPTION_LETTERS[index])
          .setStyle(ButtonStyle.Primary)
      )
    );

    return { embeds: [embed], components: [row] };
  }

  /** Boutons désactivés, la bonne réponse mise en vert (fin de quiz). */
  private static disabledComponents(quiz: { options: string[]; correctIndex: number }): ActionRowBuilder<ButtonBuilder>[] {
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      quiz.options.map((_option, index) =>
        new ButtonBuilder()
          .setCustomId(`quiz_${index}`)
          .setLabel(OPTION_LETTERS[index])
          .setStyle(index === quiz.correctIndex ? ButtonStyle.Success : ButtonStyle.Secondary)
          .setDisabled(true)
      )
    );
    return [row];
  }

  /**
   * Persiste un quiz actif en base afin que les réponses et l'expiration
   * survivent aux redémarrages du bot.
   */
  public static async registerActiveQuiz(params: RegisterActiveQuizParams): Promise<void> {
    const durationMs = params.durationMs ?? MANUAL_QUIZ_DURATION_MS;
    const now = params.now ?? new Date();
    const expiresAt = new Date(now.getTime() + durationMs);

    await prisma.activeQuiz.create({
      data: {
        guildId: params.guildId,
        channelId: params.channelId,
        messageId: params.messageId,
        question: params.quiz.question,
        options: params.quiz.options,
        correctIndex: params.quiz.correctIndex,
        explanation: params.quiz.explanation,
        language: params.lang,
        difficulty: params.difficulty ?? DEFAULT_QUIZ_DIFFICULTY,
        expiresAt,
      },
    });
  }

  /**
   * Traite un clic sur un bouton de quiz (`quiz_0` .. `quiz_3`), bloque les
   * réponses multiples via la contrainte unique `(quizId, userId)` et attribue
   * l'XP adaptée à la difficulté.
   */
  public static async handleAnswer(interaction: ButtonInteraction): Promise<void> {
    try {
      const choice = parseInt(interaction.customId.split("_")[1] ?? "-1", 10);
      if (Number.isNaN(choice) || choice < 0 || choice > 3) {
        await interaction.deferUpdate();
        return;
      }

      const active = await prisma.activeQuiz.findUnique({
        where: { messageId: interaction.message.id },
      });

      const fallbackLang = interaction.guildId
        ? await GuildSettingsService.getLanguage(interaction.guildId)
        : DEFAULT_LANGUAGE;
      const lang = active ? normalizeLanguage(active.language) : fallbackLang;

      if (!active || active.closed || active.expiresAt.getTime() <= Date.now()) {
        await interaction.reply({ content: t(lang, "quiz.expired"), flags: 64 });
        return;
      }

      const correct = choice === active.correctIndex;

      try {
        await prisma.quizAnswer.create({
          data: {
            quizId: active.id,
            userId: interaction.user.id,
            choice,
            correct,
          },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          await interaction.reply({ content: t(lang, "quiz.alreadyAnswered"), flags: 64 });
          return;
        }
        throw error;
      }

      const answer = active.options[active.correctIndex] ?? "";
      if (correct) {
        await interaction.reply({
          content: t(lang, "quiz.correct", { explanation: active.explanation }),
          flags: 64,
        });
      } else {
        await interaction.reply({
          content: t(lang, "quiz.incorrect", { answer, explanation: active.explanation }),
          flags: 64,
        });
      }

      const guildId = interaction.guildId ?? active.guildId;
      if (guildId) {
        const difficulty = normalizeDifficulty(active.difficulty);
        const award = await LevelService.award(guildId, interaction.user.id, "quiz", active.messageId, {
          correct,
          difficulty,
        });
        if (award?.leveledUp) {
          await LevelRoleService.syncMemberRoles(interaction.guild, interaction.user.id, award.level);
          if (
            interaction.channel &&
            typeof (interaction.channel as { send?: unknown }).send === "function" &&
            !interaction.channel.isDMBased()
          ) {
            await (interaction.channel as TextChannel | NewsChannel).send(
              t(lang, "level.up", { user: interaction.user.id, level: award.level })
            );
          }
        }
      }
    } catch (error) {
      await LoggerService.error(`Erreur lors d'une réponse au quiz: ${error}`);
    }
  }

  /**
   * Clôture les quiz expirés : révèle la bonne réponse, affiche les
   * statistiques de participation et désactive les boutons. Appelé par le cron.
   */
  public static async closeExpiredQuizzes(now: Date = new Date()): Promise<number> {
    const expired = await prisma.activeQuiz.findMany({
      where: { closed: false, expiresAt: { lte: now } },
      include: { answers: true },
      orderBy: { expiresAt: "asc" },
      take: 50,
    });

    let closedCount = 0;

    for (const quiz of expired) {
      const claimed = await prisma.activeQuiz.updateMany({
        where: { id: quiz.id, closed: false },
        data: { closed: true },
      });

      if (claimed.count === 0) {
        continue;
      }

      closedCount += 1;

      const lang = normalizeLanguage(quiz.language);
      const stats = computeQuizStats(quiz.answers);
      const answer = quiz.options[quiz.correctIndex] ?? "";
      const revealText = `${t(lang, "quiz.reveal", { answer })}\n${quiz.explanation}`;
      const statsText =
        stats.total === 0
          ? t(lang, "quiz.statsEmpty")
          : t(lang, "quiz.stats", {
              participants: stats.total,
              correct: stats.correctCount,
              rate: stats.successRate,
            });

      try {
        const channel = await bot.channels.fetch(quiz.channelId);
        if (!channel || !("messages" in channel)) {
          continue;
        }

        const message = await (channel as TextChannel | NewsChannel).messages.fetch(quiz.messageId);
        const base = message.embeds?.[0]
          ? EmbedBuilder.from(message.embeds[0])
          : new EmbedBuilder().setTitle(t(lang, "quiz.title"));
        base.addFields({ name: "\u200b", value: `${revealText}\n\n${statsText}`.slice(0, 1024) });

        await message.edit({ embeds: [base], components: this.disabledComponents(quiz) });
      } catch (error) {
        await LoggerService.warning(`Impossible d'éditer le quiz expiré ${quiz.messageId}: ${error}`);
      }
    }

    return closedCount;
  }

  /** Purge les quiz clôturés depuis plus de 30 jours (cascade sur QuizAnswer). */
  public static async purgeOldQuizzes(now: Date = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - ACTIVE_QUIZ_RETENTION_MS);
    const result = await prisma.activeQuiz.deleteMany({
      where: { closed: true, expiresAt: { lt: cutoff } },
    });

    if (result.count > 0) {
      await LoggerService.info(`Purge quiz : ${result.count} quiz expiré(s) supprimé(s)`);
    }

    return result.count;
  }

  /** Envoie un quiz dans un salon donné et l'enregistre en base. */
  public static async sendToChannel(
    channel: TextChannel | NewsChannel,
    guildId: string,
    roleId?: string | null
  ): Promise<boolean> {
    const generated = await this.generateForGuild(guildId);
    if (!generated) {
      return false;
    }

    const { embeds, components } = this.buildMessage(
      generated.quiz,
      generated.lang,
      AUTO_QUIZ_DURATION_MS,
      generated.difficulty
    );
    const content = roleId ? `<@&${roleId}>` : undefined;
    const message = await channel.send({ content, embeds, components });

    await this.registerActiveQuiz({
      guildId,
      channelId: message.channelId ?? channel.id,
      messageId: message.id,
      quiz: generated.quiz,
      lang: generated.lang,
      difficulty: generated.difficulty,
      durationMs: AUTO_QUIZ_DURATION_MS,
    });
    await this.saveSentQuiz(guildId, generated.quiz.question);
    return true;
  }

  /**
   * Évalue les quiz programmés : utilise en priorité les salons dédiés
   * (`QuizChannel`), avec fallback sur `AnecdoteChannel` si aucun salon dédié
   * n'est configuré. Supprime automatiquement les salons supprimés (`10003`).
   */
  public static async sendScheduledQuizzes(): Promise<void> {
    try {
      const [quizGuilds, anecdoteGuilds] = await Promise.all([
        prisma.quizChannel.findMany({ distinct: ["guildId"], select: { guildId: true } }),
        prisma.anecdoteChannel.findMany({ distinct: ["guildId"], select: { guildId: true } }),
      ]);

      const guildIds = [...new Set([...quizGuilds.map((g) => g.guildId), ...anecdoteGuilds.map((g) => g.guildId)])];

      for (const guildId of guildIds) {
        try {
          const settings = await GuildSettingsService.get(guildId);
          if (settings.quizHours.length === 0) {
            continue;
          }

          const currentHour = AnecdoteService.getCurrentHourInTimezone(settings.timezone);
          if (!settings.quizHours.includes(currentHour)) {
            continue;
          }

          const dedicatedChannels = await prisma.quizChannel.findMany({ where: { guildId } });
          const useDedicated = dedicatedChannels.length > 0;
          const channels = useDedicated
            ? dedicatedChannels
            : await prisma.anecdoteChannel.findMany({ where: { guildId } });

          for (const channelConfig of channels) {
            try {
              const channel = await bot.channels.fetch(channelConfig.channelId);
              if (channel && typeof (channel as { send?: unknown }).send === "function") {
                await this.sendToChannel(channel as TextChannel | NewsChannel, guildId, channelConfig.roleId);
              }
            } catch (error) {
              if (isUnknownChannelError(error)) {
                if (useDedicated) {
                  await prisma.quizChannel.deleteMany({
                    where: { guildId, channelId: channelConfig.channelId },
                  });
                } else {
                  await prisma.anecdoteChannel.deleteMany({
                    where: { guildId, channelId: channelConfig.channelId },
                  });
                }
                await LoggerService.warning(
                  `Salon quiz supprimé (10003) nettoyé : ${channelConfig.channelId} (${guildId})`
                );
              } else {
                await LoggerService.error(`Erreur envoi quiz au salon ${channelConfig.channelId}: ${error}`);
              }
            }
          }
          await LoggerService.success(`Quiz programmé envoyé au serveur ${guildId} (${currentHour}h)`);
        } catch (error) {
          await LoggerService.error(`Erreur lors du quiz programmé du serveur ${guildId}: ${error}`);
        }
      }
    } catch (error) {
      await LoggerService.error(`Erreur lors de l'évaluation des quiz programmés: ${error}`);
    }
  }
}
