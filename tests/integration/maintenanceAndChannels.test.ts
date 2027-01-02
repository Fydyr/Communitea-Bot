import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "../../src/lib/prisma";

const { mockChannelsFetch } = vi.hoisted(() => ({
  mockChannelsFetch: vi.fn(),
}));

vi.mock("../../src/index", () => ({
  bot: {
    user: null,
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

vi.mock("../../src/services/NewsSourceService", () => ({
  NewsSourceService: {
    buildDigest: vi.fn().mockResolvedValue({
      tier: "rss",
      degraded: false,
      items: [
        { title: "A1", url: "https://example.com/1", summary: "S1", source: "example.com" },
        { title: "A2", url: "https://example.com/2", summary: "S2", source: "example.com" },
        { title: "A3", url: "https://example.com/3", summary: "S3", source: "example.com" },
      ],
    }),
  },
}));

vi.mock("../../src/services/GeminiService", () => ({
  GeminiService: {
    generateTechAnecdote: vi.fn().mockResolvedValue({
      title: "Titre test",
      paragraphs: ["P1", "P2", "P3"],
      sources: [{ name: "Src", url: "https://example.com" }],
    }),
  },
}));

import { NewsService } from "../../src/services/NewsService";
import { AnecdoteService } from "../../src/services/AnecdoteService";

describe("Maintenance DB et nettoyage des salons 10003", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("NewsService.purgeOldRecords supprime SentNews > 7j et NewsRun terminés > 30j", async () => {
    const now = new Date("2027-02-01T03:00:00Z");
    const dayMs = 24 * 60 * 60 * 1000;

    await prisma.sentNews.createMany({
      data: [
        { guildId: "g1", url: "https://old.test", title: "Old", sentAt: new Date(now.getTime() - 8 * dayMs) },
        { guildId: "g1", url: "https://recent.test", title: "Recent", sentAt: new Date(now.getTime() - 2 * dayMs) },
      ],
    });

    await prisma.newsRun.create({
      data: { guildId: "g1", runDate: "2026-12-01", slotHour: 8, status: "sent" },
    });
    await prisma.newsRun.create({
      data: { guildId: "g1", runDate: "2026-12-02", slotHour: 8, status: "failed" },
    });
    await prisma.newsRun.create({
      data: { guildId: "g1", runDate: "2026-12-03", slotHour: 8, status: "pending" },
    });
    await prisma.newsRun.create({
      data: { guildId: "g1", runDate: "2027-01-25", slotHour: 8, status: "sent" },
    });

    const oldDate = new Date(now.getTime() - 35 * dayMs);
    const recentDate = new Date(now.getTime() - 5 * dayMs);
    await prisma.$executeRawUnsafe(
      `UPDATE "NewsRun" SET "updatedAt" = $1 WHERE "runDate" IN ('2026-12-01', '2026-12-02', '2026-12-03')`,
      oldDate
    );
    await prisma.$executeRawUnsafe(
      `UPDATE "NewsRun" SET "updatedAt" = $1 WHERE "runDate" = '2027-01-25'`,
      recentDate
    );

    const result = await NewsService.purgeOldRecords(now);

    expect(result).toEqual({ deletedSentNews: 1, deletedNewsRuns: 2 });
    const remainingNews = await prisma.sentNews.findMany();
    expect(remainingNews.map((n) => n.url)).toEqual(["https://recent.test"]);

    const remainingRuns = await prisma.newsRun.findMany({ orderBy: { runDate: "asc" } });
    expect(remainingRuns.map((r) => r.runDate)).toEqual(["2026-12-03", "2027-01-25"]);
  });

  it("NewsService.sendDigestToGuild supprime un salon renvoyant 10003", async () => {
    mockChannelsFetch.mockRejectedValue({ code: 10003 });
    await prisma.newsChannel.create({ data: { guildId: "g-news-del", channelId: "c-gone" } });

    const delivered = await NewsService.sendDigestToGuild("g-news-del");

    expect(delivered).toEqual([]);
    expect(await prisma.newsChannel.findMany({ where: { guildId: "g-news-del" } })).toHaveLength(0);
  });

  it("AnecdoteService.sendAnecdotesToGuild supprime un salon renvoyant 10003", async () => {
    mockChannelsFetch.mockRejectedValue({ rawError: { code: 10003 } });
    await prisma.anecdoteChannel.create({ data: { guildId: "g-anec-del", channelId: "c-gone" } });

    const delivered = await AnecdoteService.sendAnecdotesToGuild("g-anec-del");

    expect(delivered).toEqual([]);
    expect(await prisma.anecdoteChannel.findMany({ where: { guildId: "g-anec-del" } })).toHaveLength(0);
  });
});
