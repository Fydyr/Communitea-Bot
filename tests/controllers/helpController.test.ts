import { describe, it, expect, vi, beforeEach } from "vitest";
import type { StringSelectMenuInteraction } from "discord.js";
import { createMockInteraction } from "../helpers/mockInteraction";

vi.mock("../../src/services/GuildSettingsService", () => ({
  DEFAULT_LANGUAGE: "fr",
  GuildSettingsService: {
    getLanguage: vi.fn().mockResolvedValue("fr"),
    isValidLanguage: vi.fn((code: string) => ["fr", "en", "es", "de", "it"].includes(code)),
  },
}));

import { HELP_CATEGORIES, HelpController } from "../../src/controllers/HelpController";
import { GuildSettingsService } from "../../src/services/GuildSettingsService";

const getLanguage = GuildSettingsService.getLanguage as unknown as ReturnType<typeof vi.fn>;

describe("HelpController", () => {
  let controller: HelpController;

  beforeEach(() => {
    vi.clearAllMocks();
    getLanguage.mockResolvedValue("fr");
    controller = new HelpController();
  });

  it("/help répond en éphémère avec un menu contenant les 6 catégories", async () => {
    const { interaction, reply } = createMockInteraction({ guildId: "g1" });

    await controller.help(interaction);

    const payload = reply.mock.calls[0][0];
    expect(payload.flags).toBe(64);
    expect(payload.embeds[0].data.title).toContain("Aide");
    const options = payload.components[0].components[0].options;
    expect(options).toHaveLength(HELP_CATEGORIES.length);
  });

  it("selectCategory met à jour l'embed et utilise la langue du serveur", async () => {
    getLanguage.mockResolvedValue("en");
    const update = vi.fn().mockResolvedValue(undefined);
    const interaction = {
      guildId: "g1",
      locale: "fr",
      values: ["quiz"],
      update,
    } as unknown as StringSelectMenuInteraction;

    await controller.selectCategory(interaction);

    const payload = update.mock.calls[0][0];
    expect(payload.embeds[0].data.title).toContain("Quiz");
    expect(payload.embeds[0].data.description).toContain("/quiz play");
  });

  it("hors serveur : /help s'adapte à la locale utilisateur", async () => {
    const { interaction, reply } = createMockInteraction({ guildId: null, locale: "es-ES" });

    await controller.help(interaction);

    expect(reply.mock.calls[0][0].embeds[0].data.title).toContain("Ayuda");
  });
});
