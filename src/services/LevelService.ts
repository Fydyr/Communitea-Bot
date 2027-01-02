import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { DEFAULT_QUIZ_DIFFICULTY, type QuizDifficulty } from "./quizUtils";

export const XP_VOTE = 5;
export const XP_QUIZ = 10;
export const XP_QUIZ_CORRECT_BONUS = 15;

export const QUIZ_XP_BY_DIFFICULTY: Record<QuizDifficulty, { base: number; correctBonus: number }> = {
  facile: { base: 5, correctBonus: 10 },
  moyen: { base: XP_QUIZ, correctBonus: XP_QUIZ_CORRECT_BONUS },
  difficile: { base: 15, correctBonus: 25 },
};

export type XpSource = "vote" | "quiz";

export interface AwardResult {
  leveledUp: boolean;
  level: number;
  xp: number;
  currentStreak: number;
  bestStreak: number;
}

export interface StatsEntry {
  userId: string;
  xp: number;
  level: number;
  quizAnswered: number;
  quizCorrect: number;
  currentStreak: number;
  bestStreak: number;
}

export interface ProgressBarInfo {
  bar: string;
  currentInLevel: number;
  neededInLevel: number;
  percent: number;
}

export interface RankInfo {
  rank: number | null;
  total: number;
}

export class LevelService {
  /** Niveau atteint pour une quantité d'XP (seuil cumulatif : 100 * niveau²). */
  static levelForXp(xp: number): number {
    return Math.floor(Math.sqrt(Math.max(0, xp) / 100));
  }

  /** XP cumulée nécessaire pour atteindre un niveau donné. */
  static xpForLevel(level: number): number {
    return 100 * level * level;
  }

  /** Calcule l'XP attribuée pour une réponse au quiz selon la difficulté. */
  static quizXpAmount(correct: boolean, difficulty: QuizDifficulty = DEFAULT_QUIZ_DIFFICULTY): number {
    const tier = QUIZ_XP_BY_DIFFICULTY[difficulty] ?? QUIZ_XP_BY_DIFFICULTY[DEFAULT_QUIZ_DIFFICULTY];
    return tier.base + (correct ? tier.correctBonus : 0);
  }

  /** Construit une barre de progression visuelle vers le niveau suivant. */
  static buildProgressBar(xp: number, level: number, length = 10): ProgressBarInfo {
    const safeXp = Math.max(0, xp);
    const startXp = this.xpForLevel(level);
    const nextXp = this.xpForLevel(level + 1);
    const neededInLevel = Math.max(1, nextXp - startXp);
    const currentInLevel = Math.min(neededInLevel, Math.max(0, safeXp - startXp));
    const ratio = currentInLevel / neededInLevel;
    const filled = Math.min(length, Math.max(0, Math.round(ratio * length)));
    const bar = `${"█".repeat(filled)}${"░".repeat(Math.max(0, length - filled))}`;
    const percent = Math.min(100, Math.max(0, Math.round(ratio * 100)));

    return { bar, currentInLevel, neededInLevel, percent };
  }

  /**
   * Attribue de l'XP une seule fois par (utilisateur, source, refId).
   * Met également à jour les séries (`currentStreak`, `bestStreak`) pour les quiz.
   * Renvoie null si l'XP a déjà été attribuée pour cette référence.
   */
  static async award(
    guildId: string,
    userId: string,
    source: XpSource,
    refId: string,
    options: { correct?: boolean; difficulty?: QuizDifficulty } = {}
  ): Promise<AwardResult | null> {
    const amount =
      source === "quiz"
        ? this.quizXpAmount(Boolean(options.correct), options.difficulty ?? DEFAULT_QUIZ_DIFFICULTY)
        : XP_VOTE;

    try {
      await prisma.xpEvent.create({ data: { guildId, userId, source, refId, amount } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return null; // déjà attribué
      }
      throw error;
    }

    const previous = await prisma.userStats.findUnique({
      where: { guildId_userId: { guildId, userId } },
    });

    const isQuiz = source === "quiz";
    const isCorrect = isQuiz && Boolean(options.correct);

    let nextCurrentStreak = previous?.currentStreak ?? 0;
    let nextBestStreak = previous?.bestStreak ?? 0;
    if (isQuiz) {
      if (isCorrect) {
        nextCurrentStreak += 1;
        nextBestStreak = Math.max(nextBestStreak, nextCurrentStreak);
      } else {
        nextCurrentStreak = 0;
      }
    }

    const newXp = (previous?.xp ?? 0) + amount;
    const prevLevel = previous?.level ?? 0;
    const newLevel = this.levelForXp(newXp);
    const leveledUp = newLevel > prevLevel;

    const stats = await prisma.userStats.upsert({
      where: { guildId_userId: { guildId, userId } },
      create: {
        guildId,
        userId,
        xp: amount,
        level: newLevel,
        quizAnswered: isQuiz ? 1 : 0,
        quizCorrect: isCorrect ? 1 : 0,
        currentStreak: nextCurrentStreak,
        bestStreak: nextBestStreak,
      },
      update: {
        xp: { increment: amount },
        level: newLevel,
        quizAnswered: isQuiz ? { increment: 1 } : undefined,
        quizCorrect: isCorrect ? { increment: 1 } : undefined,
        currentStreak: nextCurrentStreak,
        bestStreak: nextBestStreak,
      },
    });

    return {
      leveledUp,
      level: stats.level,
      xp: stats.xp,
      currentStreak: stats.currentStreak,
      bestStreak: stats.bestStreak,
    };
  }

  static async getStats(guildId: string, userId: string): Promise<StatsEntry> {
    const row = await prisma.userStats.findUnique({ where: { guildId_userId: { guildId, userId } } });
    if (!row) {
      return { userId, xp: 0, level: 0, quizAnswered: 0, quizCorrect: 0, currentStreak: 0, bestStreak: 0 };
    }
    return {
      userId: row.userId,
      xp: row.xp,
      level: row.level,
      quizAnswered: row.quizAnswered,
      quizCorrect: row.quizCorrect,
      currentStreak: row.currentStreak,
      bestStreak: row.bestStreak,
    };
  }

  /** Rang XP d'un membre sur le serveur (`#1` pour la meilleure XP). */
  static async getRank(guildId: string, userId: string): Promise<RankInfo> {
    const [total, row] = await Promise.all([
      prisma.userStats.count({ where: { guildId } }),
      prisma.userStats.findUnique({ where: { guildId_userId: { guildId, userId } }, select: { xp: true } }),
    ]);

    if (!row || total === 0) {
      return { rank: null, total };
    }

    const ahead = await prisma.userStats.count({
      where: { guildId, xp: { gt: row.xp } },
    });

    return { rank: ahead + 1, total };
  }

  static async xpLeaderboard(guildId: string, limit = 10): Promise<StatsEntry[]> {
    const rows = await prisma.userStats.findMany({
      where: { guildId },
      orderBy: { xp: "desc" },
      take: limit,
    });
    return rows.map((r) => ({
      userId: r.userId,
      xp: r.xp,
      level: r.level,
      quizAnswered: r.quizAnswered,
      quizCorrect: r.quizCorrect,
      currentStreak: r.currentStreak,
      bestStreak: r.bestStreak,
    }));
  }

  static async quizLeaderboard(guildId: string, limit = 10): Promise<StatsEntry[]> {
    const rows = await prisma.userStats.findMany({
      where: { guildId, quizCorrect: { gt: 0 } },
      orderBy: [{ quizCorrect: "desc" }, { quizAnswered: "asc" }],
      take: limit,
    });
    return rows.map((r) => ({
      userId: r.userId,
      xp: r.xp,
      level: r.level,
      quizAnswered: r.quizAnswered,
      quizCorrect: r.quizCorrect,
      currentStreak: r.currentStreak,
      bestStreak: r.bestStreak,
    }));
  }
}
