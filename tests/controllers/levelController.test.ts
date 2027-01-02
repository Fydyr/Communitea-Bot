import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockInteraction } from "../helpers/mockInteraction";

vi.mock("../../src/services/LoggerService", () => ({
  LoggerService: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));
vi.mock("../../src/services/GuildSettingsService", () => ({
  DEFAULT_LANGUAGE: "fr",
  GuildSettingsService: { getLanguage: vi.fn().mockResolvedValue("fr") },
}));
vi.mock("../../src/services/LevelService", () => ({
  LevelService: {
    getStats: vi.fn(),
    getRank: vi.fn(),
    xpForLevel: vi.fn((lvl: number) => 100 * lvl * lvl),
    buildProgressBar: vi.fn(() => ({ bar: "█████░░░░░", currentInLevel: 150, neededInLevel: 300, percent: 50 })),
    xpLeaderboard: vi.fn(),
    quizLeaderboard: vi.fn(),
  },
}));

import { LevelController } from "../../src/controllers/LevelController";
import { LevelService } from "../../src/services/LevelService";

describe("LevelController", () => {
  let controller: LevelController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new LevelController();
  });

  it("/level affiche la barre de progression, le rang et les streaks", async () => {
    (LevelService.getStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      userId: "u1",
      xp: 250,
      level: 1,
      quizAnswered: 5,
      quizCorrect: 4,
      currentStreak: 3,
      bestStreak: 4,
    });
    (LevelService.getRank as ReturnType<typeof vi.fn>).mockResolvedValue({ rank: 2, total: 10 });

    const { interaction, editReply } = createMockInteraction({ guildId: "g1" });
    await controller.level(null, interaction);

    const fields = editReply.mock.calls[0][0].embeds[0].data.fields;
    const progress = fields.find((f: any) => f.name.includes("Progression"));
    const rank = fields.find((f: any) => f.name.includes("Rang"));
    const streak = fields.find((f: any) => f.name.includes("Série"));

    expect(progress.value).toContain("█████░░░░░");
    expect(progress.value).toContain("50%");
    expect(rank.value).toBe("#2 / 10");
    expect(streak.value).toContain("3");
    expect(streak.value).toContain("4");
  });

  it("/leaderboard répond avec un embed classant les joueurs", async () => {
    (LevelService.xpLeaderboard as ReturnType<typeof vi.fn>).mockResolvedValue([
      { userId: "u1", xp: 250, level: 1, quizAnswered: 10, quizCorrect: 8, currentStreak: 2, bestStreak: 5 },
    ]);
    const { interaction, deferReply, editReply } = createMockInteraction();

    await controller.leaderboard(interaction);

    expect(deferReply).toHaveBeenCalledOnce();
    expect(editReply.mock.calls[0][0].embeds[0].data.description).toContain("<@u1>");
  });

  it("/leaderboard affiche un message vide et refuse hors serveur", async () => {
    (LevelService.xpLeaderboard as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    const empty = createMockInteraction();
    await controller.leaderboard(empty.interaction);
    expect(empty.editReply).toHaveBeenCalledWith("Personne n'a encore gagné d'XP sur ce serveur.");

    vi.clearAllMocks();
    const dm = createMockInteraction({ guildId: null });
    await controller.leaderboard(dm.interaction);
    expect(LevelService.xpLeaderboard).not.toHaveBeenCalled();
  });

  it("/quiz-leaderboard affiche le classement des bonnes réponses", async () => {
    (LevelService.quizLeaderboard as ReturnType<typeof vi.fn>).mockResolvedValue([
      { userId: "u2", xp: 200, level: 1, quizAnswered: 5, quizCorrect: 5, currentStreak: 5, bestStreak: 5 },
    ]);
    const { interaction, editReply } = createMockInteraction({ guildId: "g1" });

    await controller.quizLeaderboard(interaction);

    expect(editReply.mock.calls[0][0].embeds[0].data.description).toContain("<@u2>");
  });
});
