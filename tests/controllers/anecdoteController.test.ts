import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ButtonInteraction } from "discord.js";
import { createMockInteraction } from "../helpers/mockInteraction";

vi.mock("../../src/services/LoggerService", () => ({
  LoggerService: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));
vi.mock("../../src/services/GuildSettingsService", () => ({
  DEFAULT_LANGUAGE: "fr",
  GuildSettingsService: { getLanguage: vi.fn().mockResolvedValue("fr") },
}));
vi.mock("../../src/services/AnecdoteService", () => ({
  AnecdoteService: {
    applyVote: vi.fn(),
    voteComponents: vi.fn(() => ["vote-row"]),
    getHistoryPage: vi.fn(),
    buildAboutEmbed: vi.fn(),
    trackSentMessage: vi.fn(),
    sendAnecdotesToGuild: vi.fn(),
    getSentAnecdotesCount: vi.fn(),
  },
}));
vi.mock("../../src/services/LevelService", () => ({
  LevelService: { award: vi.fn() },
}));
vi.mock("../../src/services/LevelRoleService", () => ({
  LevelRoleService: { syncMemberRoles: vi.fn().mockResolvedValue([]) },
}));

const { anecdoteChannel } = vi.hoisted(() => ({
  anecdoteChannel: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
}));
vi.mock("../../src/lib/prisma", () => ({ prisma: { anecdoteChannel } }));

import { AnecdoteController } from "../../src/controllers/AnecdoteController";
import { AnecdoteService } from "../../src/services/AnecdoteService";
import { LevelService } from "../../src/services/LevelService";
import { LevelRoleService } from "../../src/services/LevelRoleService";

describe("AnecdoteController", () => {
  let controller: AnecdoteController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new AnecdoteController();
  });

  it("setup : refuse un membre non-administrateur", async () => {
    const { interaction, editReply } = createMockInteraction({ guildId: "g1", isAdmin: false });

    await controller.setupAnecdote({ id: "c1", name: "anecdotes" } as any, null, interaction);

    expect(anecdoteChannel.create).not.toHaveBeenCalled();
    expect(String(editReply.mock.calls[0][0])).toContain("administrateur");
  });

  it("list : annonce l'absence de configuration avec /anecdote setup", async () => {
    anecdoteChannel.findMany.mockResolvedValue([]);
    const { interaction, editReply } = createMockInteraction({ guildId: "g1" });

    await controller.listAnecdotes(interaction);

    expect(String(editReply.mock.calls[0][0])).toContain("/anecdote setup");
  });

  it("voteUp : synchronise les rôles de niveau lors d'un passage de niveau", async () => {
    (AnecdoteService.applyVote as ReturnType<typeof vi.fn>).mockResolvedValue({ upvotes: 1, downvotes: 0 });
    (LevelService.award as ReturnType<typeof vi.fn>).mockResolvedValue({ leveledUp: true, level: 2, xp: 400 });

    const update = vi.fn().mockResolvedValue(undefined);
    const followUp = vi.fn().mockResolvedValue(undefined);
    const guild = { id: "g1" };
    const button = {
      guildId: "g1",
      guild,
      user: { id: "u1" },
      message: { id: "m1" },
      update,
      followUp,
    } as unknown as ButtonInteraction;

    await controller.voteUp(button);

    expect(LevelRoleService.syncMemberRoles).toHaveBeenCalledWith(guild, "u1", 2);
    expect(followUp).toHaveBeenCalledOnce();
  });
});
