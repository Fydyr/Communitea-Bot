import { describe, it, expect, vi, beforeEach } from "vitest";

const requestedModels: string[] = [];
const generateContent = vi.fn();

vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel({ model }: { model: string }) {
      requestedModels.push(model);
      return { generateContent };
    }
  },
}));

vi.mock("../../src/config", () => ({
  config: { geminiApiKey: "test-key" },
}));

vi.mock("../../src/services/LoggerService", () => ({
  LoggerService: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

const { sentAnecdote, sentQuiz } = vi.hoisted(() => ({
  sentAnecdote: { findMany: vi.fn().mockResolvedValue([]) },
  sentQuiz: { findMany: vi.fn().mockResolvedValue([]) },
}));

vi.mock("../../src/lib/prisma", () => ({
  prisma: { sentAnecdote, sentQuiz },
}));

import { GeminiService, MAX_PROMPT_HISTORY } from "../../src/services/GeminiService";

describe("GeminiService — plafond d'historique et modèles", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requestedModels.length = 0;
  });

  it("exporte MAX_PROMPT_HISTORY = 150", () => {
    expect(MAX_PROMPT_HISTORY).toBe(150);
  });

  it("limite les titres d'anecdotes déjà envoyées aux 150 plus récents", async () => {
    generateContent.mockResolvedValue({
      response: {
        text: () =>
          JSON.stringify({
            title: "Titre",
            paragraphs: ["P1", "P2", "P3"],
            sources: [{ name: "Src", url: "https://example.com" }],
          }),
      },
    });

    await GeminiService.generateTechAnecdote("g-1", "fr");

    expect(sentAnecdote.findMany).toHaveBeenCalledWith({
      where: { guildId: "g-1" },
      select: { title: true },
      orderBy: { sentAt: "desc" },
      take: MAX_PROMPT_HISTORY,
    });
  });

  it("limite les questions de quiz déjà envoyées aux 150 plus récentes", async () => {
    generateContent.mockResolvedValue({
      response: {
        text: () =>
          JSON.stringify({
            question: "Q?",
            options: ["A", "B", "C", "D"],
            correctIndex: 0,
            explanation: "E",
          }),
      },
    });

    await GeminiService.generateQuiz("fr", "", "g-1");

    expect(sentQuiz.findMany).toHaveBeenCalledWith({
      where: { guildId: "g-1" },
      select: { question: true },
      orderBy: { sentAt: "desc" },
      take: MAX_PROMPT_HISTORY,
    });
  });

  it("ne tente plus d'appeler le modèle obsolète gemini-1.5-flash", async () => {
    generateContent.mockRejectedValue(new Error("503 overloaded"));

    const result = await GeminiService.translate("Hello", "français");

    expect(result).toBeNull();
    expect(requestedModels.length).toBeGreaterThan(0);
    expect(requestedModels).not.toContain("gemini-1.5-flash");
  });
});
