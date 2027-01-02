import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ButtonInteraction } from "discord.js";
import { prisma } from "../../src/lib/prisma";

const { mockChannelsFetch } = vi.hoisted(() => ({
  mockChannelsFetch: vi.fn(),
}));

vi.mock("../../src/index", () => ({
  bot: {
    channels: { fetch: mockChannelsFetch },
  },
}));

vi.mock("../../src/services/LoggerService", () => ({
  LoggerService: {
    info: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("../../src/services/GeminiService", () => ({
  GeminiService: {
    generateQuiz: vi.fn().mockResolvedValue({
      question: "Quel port utilise HTTPS ?",
      options: ["80", "443", "22", "25"],
      correctIndex: 1,
      explanation: "HTTPS utilise par défaut le port 443.",
    }),
  },
}));

import { QuizService } from "../../src/services/QuizService";
import { GuildSettingsService } from "../../src/services/GuildSettingsService";

const SAMPLE_QUIZ = {
  question: "Quel port utilise HTTPS ?",
  options: ["80", "443", "22", "25"],
  correctIndex: 1,
  explanation: "HTTPS utilise par défaut le port 443.",
};

function createButtonInteraction(overrides: {
  customId: string;
  messageId: string;
  userId: string;
  guildId?: string | null;
}) {
  const reply = vi.fn().mockResolvedValue(undefined);
  const deferUpdate = vi.fn().mockResolvedValue(undefined);
  const send = vi.fn().mockResolvedValue(undefined);

  const interaction = {
    customId: overrides.customId,
    guildId: overrides.guildId !== undefined ? overrides.guildId : "guild-1",
    user: { id: overrides.userId },
    message: { id: overrides.messageId },
    channel: { send, isDMBased: () => false },
    reply,
    deferUpdate,
  } as unknown as ButtonInteraction;

  return { interaction, reply, deferUpdate, send };
}

describe("QuizService.saveSentQuiz", () => {
  it("persiste la question du quiz pour le serveur", async () => {
    await QuizService.saveSentQuiz("guild-1", "  Quelle est la capacité d'un octet ?  ");

    const rows = await prisma.sentQuiz.findMany({ where: { guildId: "guild-1" } });
    expect(rows).toHaveLength(1);
    expect(rows[0].question).toBe("Quelle est la capacité d'un octet ?");
  });

  it("isole les questions par serveur", async () => {
    await QuizService.saveSentQuiz("guild-1", "Q1");
    await QuizService.saveSentQuiz("guild-2", "Q2");

    const g1 = await prisma.sentQuiz.findMany({ where: { guildId: "guild-1" } });
    expect(g1).toHaveLength(1);
    expect(g1[0].question).toBe("Q1");
  });
});

describe("QuizService — persistance active & réponses", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enregistre une réponse correcte, attribue l'XP de la difficulté et bloque une seconde réponse", async () => {
    await QuizService.registerActiveQuiz({
      guildId: "g-persist",
      channelId: "c1",
      messageId: "m-diff",
      quiz: SAMPLE_QUIZ,
      lang: "fr",
      difficulty: "difficile",
      durationMs: 60_000,
    });

    const first = createButtonInteraction({ customId: "quiz_1", messageId: "m-diff", userId: "u1", guildId: "g-persist" });
    await QuizService.handleAnswer(first.interaction);
    expect(String(first.reply.mock.calls[0][0].content)).toContain("Bonne réponse");

    const stats = await prisma.userStats.findUnique({
      where: { guildId_userId: { guildId: "g-persist", userId: "u1" } },
    });
    expect(stats?.xp).toBe(40);
    expect(stats?.quizCorrect).toBe(1);
    expect(stats?.quizAnswered).toBe(1);

    // Seconde tentative bloquée
    const second = createButtonInteraction({ customId: "quiz_0", messageId: "m-diff", userId: "u1", guildId: "g-persist" });
    await QuizService.handleAnswer(second.interaction);
    expect(String(second.reply.mock.calls[0][0].content)).toContain("déjà répondu");

    const statsAfter = await prisma.userStats.findUnique({
      where: { guildId_userId: { guildId: "g-persist", userId: "u1" } },
    });
    expect(statsAfter?.xp).toBe(40);
    expect(statsAfter?.quizAnswered).toBe(1);
  });

  it("refuse une réponse sur un quiz expiré", async () => {
    const past = new Date(Date.now() - 120_000);
    await QuizService.registerActiveQuiz({
      guildId: "g-exp",
      channelId: "c1",
      messageId: "m-exp",
      quiz: SAMPLE_QUIZ,
      lang: "fr",
      durationMs: 60_000,
      now: past,
    });

    const { interaction, reply } = createButtonInteraction({
      customId: "quiz_1",
      messageId: "m-exp",
      userId: "u1",
      guildId: "g-exp",
    });
    await QuizService.handleAnswer(interaction);

    expect(String(reply.mock.calls[0][0].content)).toContain("terminé");
    expect(await prisma.quizAnswer.count()).toBe(0);
  });

  it("closeExpiredQuizzes révèle la réponse, affiche les stats et désactive les boutons", async () => {
    const messageEdit = vi.fn().mockResolvedValue(undefined);
    mockChannelsFetch.mockResolvedValue({
      messages: {
        fetch: vi.fn().mockResolvedValue({ embeds: [], edit: messageEdit }),
      },
    });

    const start = new Date("2027-01-02T10:00:00Z");
    await QuizService.registerActiveQuiz({
      guildId: "g-close",
      channelId: "c-close",
      messageId: "m-close",
      quiz: SAMPLE_QUIZ,
      lang: "fr",
      durationMs: 60_000,
      now: start,
    });

    const quizRow = await prisma.activeQuiz.findUniqueOrThrow({ where: { messageId: "m-close" } });
    await prisma.quizAnswer.createMany({
      data: [
        { quizId: quizRow.id, userId: "u1", choice: 1, correct: true },
        { quizId: quizRow.id, userId: "u2", choice: 0, correct: false },
      ],
    });

    const future = new Date("2027-01-02T10:02:00Z");
    const closed = await QuizService.closeExpiredQuizzes(future);
    expect(closed).toBe(1);

    const updated = await prisma.activeQuiz.findUniqueOrThrow({ where: { messageId: "m-close" } });
    expect(updated.closed).toBe(true);

    expect(messageEdit).toHaveBeenCalledOnce();
    const editPayload = messageEdit.mock.calls[0][0];
    const fieldValue = editPayload.embeds[0].data.fields[0].value;
    expect(fieldValue).toContain("443");
    expect(fieldValue).toContain("2 participant(s)");
    expect(fieldValue).toContain("1 bonne(s) réponse(s)");
    expect(fieldValue).toContain("50%");
    expect(editPayload.components[0].components.every((b: any) => b.data.disabled)).toBe(true);

    // Un second appel ne retraite pas un quiz déjà clôturé
    expect(await QuizService.closeExpiredQuizzes(future)).toBe(0);
  });
});

describe("QuizService.sendScheduledQuizzes — QuizChannel et erreur 10003", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("priorise QuizChannel quand configuré et retombe sur AnecdoteChannel sinon", async () => {
    const sendMock = vi.fn().mockResolvedValue({ id: "sent-q", channelId: "c-dedicated" });
    mockChannelsFetch.mockResolvedValue({ id: "c-dedicated", send: sendMock });

    const currentHour = Number(
      new Intl.DateTimeFormat("en-US", { timeZone: "UTC", hour: "numeric", hour12: false }).format(new Date())
    ) % 24;

    await GuildSettingsService.setTimezone("g-qchan", "UTC");
    await GuildSettingsService.addQuizHour("g-qchan", currentHour);
    await prisma.anecdoteChannel.create({ data: { guildId: "g-qchan", channelId: "c-anecdote" } });
    await prisma.quizChannel.create({ data: { guildId: "g-qchan", channelId: "c-dedicated", roleId: "r1" } });

    await QuizService.sendScheduledQuizzes();

    expect(mockChannelsFetch).toHaveBeenCalledWith("c-dedicated");
    expect(mockChannelsFetch).not.toHaveBeenCalledWith("c-anecdote");
    expect(sendMock).toHaveBeenCalledOnce();
    expect(sendMock.mock.calls[0][0].content).toBe("<@&r1>");
  });

  it("supprime un QuizChannel renvoyant l'erreur Discord 10003", async () => {
    mockChannelsFetch.mockRejectedValue({ code: 10003 });

    const currentHour = Number(
      new Intl.DateTimeFormat("en-US", { timeZone: "UTC", hour: "numeric", hour12: false }).format(new Date())
    ) % 24;

    await GuildSettingsService.setTimezone("g-10003", "UTC");
    await GuildSettingsService.addQuizHour("g-10003", currentHour);
    await prisma.quizChannel.create({ data: { guildId: "g-10003", channelId: "c-deleted" } });

    await QuizService.sendScheduledQuizzes();

    expect(await prisma.quizChannel.findMany({ where: { guildId: "g-10003" } })).toHaveLength(0);
  });
});
