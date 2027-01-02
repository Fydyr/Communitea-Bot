import { describe, it, expect, vi } from "vitest";
import { prisma } from "../../src/lib/prisma";
import { LevelService, XP_QUIZ, XP_QUIZ_CORRECT_BONUS } from "../../src/services/LevelService";

vi.mock("../../src/services/LoggerService", () => ({
  LoggerService: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

describe("LevelService.award", () => {
  it("crée un XpEvent et met à jour les stats", async () => {
    const result = await LevelService.award("g1", "u1", "quiz", "msg-1", { correct: true });

    expect(result).not.toBeNull();
    expect(result!.xp).toBe(XP_QUIZ + XP_QUIZ_CORRECT_BONUS);

    const stats = await prisma.userStats.findUnique({
      where: { guildId_userId: { guildId: "g1", userId: "u1" } },
    });
    expect(stats!.xp).toBe(XP_QUIZ + XP_QUIZ_CORRECT_BONUS);
    expect(stats!.quizCorrect).toBe(1);
  });

  it("est idempotent pour un même refId", async () => {
    const first = await LevelService.award("g1", "u1", "quiz", "msg-1", { correct: false });
    const second = await LevelService.award("g1", "u1", "quiz", "msg-1", { correct: false });

    expect(first).not.toBeNull();
    expect(second).toBeNull();

    const events = await prisma.xpEvent.findMany({ where: { userId: "u1" } });
    expect(events).toHaveLength(1);
  });

  it("signale un passage de niveau", async () => {
    let last: Awaited<ReturnType<typeof LevelService.award>> = null;
    for (let i = 0; i < 4; i++) {
      last = await LevelService.award("g1", "u1", "quiz", `msg-${i}`, { correct: true });
    }
    expect(last!.xp).toBe(100);
    expect(last!.level).toBe(1);
    expect(last!.leveledUp).toBe(true);
  });

  it("adapte l'XP attribuée à la difficulté du quiz", async () => {
    const easy = await LevelService.award("g-diff", "u-easy", "quiz", "m-e", { correct: true, difficulty: "facile" });
    const hard = await LevelService.award("g-diff", "u-hard", "quiz", "m-h", { correct: true, difficulty: "difficile" });

    expect(easy!.xp).toBe(15);
    expect(hard!.xp).toBe(40);
  });
});

describe("LevelService leaderboards", () => {
  it("classe par XP décroissante et respecte la limite", async () => {
    await LevelService.award("g1", "low", "quiz", "m1", { correct: false });
    await LevelService.award("g1", "high", "quiz", "m2", { correct: true });

    const board = await LevelService.xpLeaderboard("g1", 10);
    expect(board.map((e) => e.userId)).toEqual(["high", "low"]);
  });

  it("quizLeaderboard ne garde que les joueurs ayant au moins une bonne réponse", async () => {
    await LevelService.award("g1", "correct", "quiz", "m1", { correct: true });
    await LevelService.award("g1", "wrong", "quiz", "m2", { correct: false });

    const board = await LevelService.quizLeaderboard("g1", 10);
    expect(board.map((e) => e.userId)).toEqual(["correct"]);
  });

  it("calcule le rang XP sur le serveur", async () => {
    await LevelService.award("g-rank", "u1", "quiz", "m1", { correct: true });
    await LevelService.award("g-rank", "u2", "quiz", "m2", { correct: true });
    await LevelService.award("g-rank", "u2", "quiz", "m3", { correct: true });

    expect(await LevelService.getRank("g-rank", "u2")).toEqual({ rank: 1, total: 2 });
    expect(await LevelService.getRank("g-rank", "u1")).toEqual({ rank: 2, total: 2 });
    expect(await LevelService.getRank("g-rank", "absent")).toEqual({ rank: null, total: 2 });
  });
});

describe("LevelService — streaks quiz", () => {
  it("incrémente la série, réinitialise currentStreak sur erreur et préserve bestStreak et les votes", async () => {
    await LevelService.award("g-streak", "u1", "quiz", "q1", { correct: true });
    const s2 = await LevelService.award("g-streak", "u1", "quiz", "q2", { correct: true });
    expect(s2?.currentStreak).toBe(2);
    expect(s2?.bestStreak).toBe(2);

    // Un vote ne doit pas casser la série.
    const afterVote = await LevelService.award("g-streak", "u1", "vote", "v1");
    expect(afterVote?.currentStreak).toBe(2);
    expect(afterVote?.bestStreak).toBe(2);

    // Une mauvaise réponse remet currentStreak à 0 mais conserve bestStreak.
    const afterWrong = await LevelService.award("g-streak", "u1", "quiz", "q3", { correct: false });
    expect(afterWrong?.currentStreak).toBe(0);
    expect(afterWrong?.bestStreak).toBe(2);

    const stats = await LevelService.getStats("g-streak", "u1");
    expect(stats.currentStreak).toBe(0);
    expect(stats.bestStreak).toBe(2);
  });
});
