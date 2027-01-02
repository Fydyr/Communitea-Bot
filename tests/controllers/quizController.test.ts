import { describe, it, expect, vi, beforeEach } from "vitest";
import { PermissionFlagsBits, type ButtonInteraction } from "discord.js";
import { createMockInteraction } from "../helpers/mockInteraction";

vi.mock("../../src/services/LoggerService", () => ({
  LoggerService: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

vi.mock("../../src/services/GuildSettingsService", () => ({
  DEFAULT_LANGUAGE: "fr",
  GuildSettingsService: {
    getLanguage: vi.fn().mockResolvedValue("fr"),
    isValidTheme: vi.fn((value: string) =>
      ["langages", "entreprises", "personnalites", "jeux-video", "securite", "hardware", "web", "ia", "histoire"].includes(value)
    ),
    addQuizHour: vi.fn(),
    removeQuizHour: vi.fn(),
  },
}));

vi.mock("../../src/services/QuizService", () => ({
  MANUAL_QUIZ_DURATION_MS: 60_000,
  QuizService: {
    generateForGuild: vi.fn(),
    generate: vi.fn(),
    buildMessage: vi.fn(() => ({ embeds: ["embed"], components: ["row"] })),
    registerActiveQuiz: vi.fn().mockResolvedValue(undefined),
    saveSentQuiz: vi.fn().mockResolvedValue(undefined),
    handleAnswer: vi.fn().mockResolvedValue(undefined),
  },
}));

const { quizChannel } = vi.hoisted(() => ({
  quizChannel: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
    findMany: vi.fn(),
  },
}));

vi.mock("../../src/lib/prisma", () => ({ prisma: { quizChannel } }));

import { QuizController } from "../../src/controllers/QuizController";
import { QuizService } from "../../src/services/QuizService";

const FAKE_QUIZ = {
  quiz: { question: "Q?", options: ["A", "B", "C", "D"], correctIndex: 0, explanation: "e" },
  lang: "fr" as const,
  difficulty: "moyen" as const,
};

function mockTextChannel(id: string, name: string, perms?: bigint[]) {
  return {
    id,
    name,
    guild: perms ? { members: { me: { id: "bot-1" } } } : undefined,
    permissionsFor: perms ? () => ({ has: (perm: bigint) => perms.includes(perm) }) : undefined,
  } as any;
}

describe("QuizController", () => {
  let controller: QuizController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new QuizController();
  });

  it("/quiz play envoie le quiz, le persiste en base et mémorise la question en serveur", async () => {
    (QuizService.generateForGuild as ReturnType<typeof vi.fn>).mockResolvedValue(FAKE_QUIZ);
    const { interaction, editReply, fetchReply } = createMockInteraction({ guildId: "g1" });
    fetchReply.mockResolvedValue({ id: "msg-quiz", channelId: "c-quiz" });

    await controller.quiz("securite", "difficile", interaction);

    expect(QuizService.generateForGuild).toHaveBeenCalledWith("g1", {
      theme: "securite",
      difficulty: "difficile",
    });
    expect(editReply).toHaveBeenCalledWith({ embeds: ["embed"], components: ["row"] });
    expect(QuizService.registerActiveQuiz).toHaveBeenCalledWith({
      guildId: "g1",
      channelId: "c-quiz",
      messageId: "msg-quiz",
      quiz: FAKE_QUIZ.quiz,
      lang: "fr",
      difficulty: "difficile",
      durationMs: 60_000,
    });
    expect(QuizService.saveSentQuiz).toHaveBeenCalledWith("g1", "Q?");
  });

  it("/quiz play répond avec un message d'échec si la génération échoue", async () => {
    (QuizService.generateForGuild as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const { interaction, editReply } = createMockInteraction({ guildId: "g1" });

    await controller.quiz(null, null, interaction);

    expect(editReply).toHaveBeenCalledOnce();
    expect(QuizService.registerActiveQuiz).not.toHaveBeenCalled();
    expect(QuizService.saveSentQuiz).not.toHaveBeenCalled();
  });

  it("/quiz play hors serveur : génère et persiste sans mémoriser SentQuiz", async () => {
    (QuizService.generate as ReturnType<typeof vi.fn>).mockResolvedValue(FAKE_QUIZ);
    const { interaction, fetchReply } = createMockInteraction({ guildId: null });
    fetchReply.mockResolvedValue({ id: "dm-msg", channelId: "dm-chan" });

    await controller.quiz(null, "facile", interaction);

    expect(QuizService.generate).toHaveBeenCalledWith("fr", "", undefined, "facile");
    expect(QuizService.registerActiveQuiz).toHaveBeenCalled();
    expect(QuizService.saveSentQuiz).not.toHaveBeenCalled();
  });

  it("quizAnswer délègue au handler global QuizService.handleAnswer", async () => {
    const buttonInteraction = { customId: "quiz_1" } as ButtonInteraction;
    await controller.quizAnswer(buttonInteraction);
    expect(QuizService.handleAnswer).toHaveBeenCalledWith(buttonInteraction);
  });

  it("/quiz setup : refuse un non-administrateur", async () => {
    const { interaction, editReply } = createMockInteraction({ guildId: "g1", isAdmin: false });

    await controller.setupQuizChannel(mockTextChannel("cq1", "quiz"), null, interaction);

    expect(quizChannel.create).not.toHaveBeenCalled();
    expect(String(editReply.mock.calls[0][0])).toContain("administrateur");
  });

  it("/quiz setup : crée un salon dédié si les permissions sont présentes", async () => {
    quizChannel.findUnique.mockResolvedValue(null);
    const channel = mockTextChannel("cq1", "quiz", [
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.EmbedLinks,
    ]);
    const { interaction, editReply } = createMockInteraction({ guildId: "g1" });

    await controller.setupQuizChannel(channel, null, interaction);

    expect(quizChannel.create).toHaveBeenCalledWith({
      data: { guildId: "g1", channelId: "cq1", roleId: null },
    });
    expect(String(editReply.mock.calls[0][0])).toContain("<#cq1>");
  });

  it("/quiz setup : refuse un salon sans EmbedLinks ni SendMessages", async () => {
    const channel = mockTextChannel("cq1", "quiz", []);
    const { interaction, editReply } = createMockInteraction({ guildId: "g1" });

    await controller.setupQuizChannel(channel, null, interaction);

    expect(quizChannel.create).not.toHaveBeenCalled();
    expect(String(editReply.mock.calls[0][0])).toContain("SendMessages, EmbedLinks");
  });

  it("/quiz remove : signale un salon non configuré", async () => {
    quizChannel.deleteMany.mockResolvedValue({ count: 0 });
    const { interaction, editReply } = createMockInteraction({ guildId: "g1" });

    await controller.removeQuizChannel(mockTextChannel("cq1", "quiz"), interaction);

    expect(String(editReply.mock.calls[0][0])).toContain("n'était pas configuré");
  });

  it("/quiz list : indique /quiz setup quand aucun salon dédié n'existe", async () => {
    quizChannel.findMany.mockResolvedValue([]);
    const { interaction, editReply } = createMockInteraction({ guildId: "g1" });

    await controller.listQuizChannels(interaction);

    expect(String(editReply.mock.calls[0][0])).toContain("/quiz setup");
  });
});
