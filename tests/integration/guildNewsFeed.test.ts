import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "../../src/lib/prisma";

const { mockBuildDigest, mockChannelsFetch } = vi.hoisted(() => ({
  mockBuildDigest: vi.fn(),
  mockChannelsFetch: vi.fn(),
}));

vi.mock("../../src/index", () => ({
  bot: {
    user: null,
    channels: { fetch: mockChannelsFetch },
  },
}));

vi.mock("../../src/services/LoggerService", () => ({
  LoggerService: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

vi.mock("../../src/services/NewsSourceService", () => ({
  NewsSourceService: {
    buildDigest: (...args: unknown[]) => mockBuildDigest(...args),
  },
}));

import {
  GuildNewsFeedService,
  MAX_CUSTOM_FEEDS_PER_GUILD,
} from "../../src/services/GuildNewsFeedService";
import { NewsService } from "../../src/services/NewsService";

const publicDns = async () => [{ address: "93.184.216.34", family: 4 }];

describe("GuildNewsFeedService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("valide anti-SSRF, ajoute, refuse les doublons et supprime", async () => {
    const blocked = await GuildNewsFeedService.add("g-feed", "http://127.0.0.1/feed", "Local", publicDns);
    expect(blocked.status).toBe("invalid-url");

    const added = await GuildNewsFeedService.add("g-feed", "https://example.com/rss.xml", "Example", publicDns);
    expect(added).toEqual({ status: "added", url: "https://example.com/rss.xml", name: "Example" });

    const duplicate = await GuildNewsFeedService.add("g-feed", "https://example.com/rss.xml", "Dup", publicDns);
    expect(duplicate.status).toBe("exists");

    const listed = await GuildNewsFeedService.list("g-feed");
    expect(listed).toHaveLength(1);
    expect(listed[0].name).toBe("Example");

    expect(await GuildNewsFeedService.remove("g-feed", "https://example.com/rss.xml")).toBe(true);
    expect(await GuildNewsFeedService.remove("g-feed", "https://example.com/rss.xml")).toBe(false);
  });

  it("applique le plafond MAX_CUSTOM_FEEDS_PER_GUILD", async () => {
    for (let i = 0; i < MAX_CUSTOM_FEEDS_PER_GUILD; i++) {
      const res = await GuildNewsFeedService.add("g-limit", `https://feed${i}.example.com/rss.xml`, null, publicDns);
      expect(res.status).toBe("added");
    }

    const overflow = await GuildNewsFeedService.add("g-limit", "https://overflow.example.com/rss.xml", null, publicDns);
    expect(overflow).toEqual({ status: "limit-reached", max: MAX_CUSTOM_FEEDS_PER_GUILD });
  });

  it("NewsService.sendDigestToGuild transmet les flux personnalisés à NewsSourceService.buildDigest", async () => {
    await prisma.newsChannel.create({ data: { guildId: "g-news-custom", channelId: "c1" } });
    await prisma.guildNewsFeed.create({
      data: { guildId: "g-news-custom", url: "https://custom.example.com/feed.xml", name: "Custom" },
    });

    mockBuildDigest.mockResolvedValue({
      tier: "rss",
      degraded: false,
      items: [
        { title: "A1", url: "https://custom.example.com/1", summary: "S1", source: "Custom" },
        { title: "A2", url: "https://custom.example.com/2", summary: "S2", source: "Custom" },
        { title: "A3", url: "https://custom.example.com/3", summary: "S3", source: "Custom" },
      ],
    });
    mockChannelsFetch.mockResolvedValue({ send: vi.fn().mockResolvedValue(undefined) });

    await NewsService.sendDigestToGuild("g-news-custom");

    expect(mockBuildDigest).toHaveBeenCalledOnce();
    expect(mockBuildDigest.mock.calls[0][4]).toEqual([
      { url: "https://custom.example.com/feed.xml", name: "Custom" },
    ]);
  });
});
