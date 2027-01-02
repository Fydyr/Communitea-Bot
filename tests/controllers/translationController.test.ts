import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MessageContextMenuCommandInteraction } from "discord.js";
import { createMockInteraction } from "../helpers/mockInteraction";

vi.mock("../../src/services/LoggerService", () => ({
  LoggerService: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

vi.mock("../../src/services/GuildSettingsService", () => ({
  DEFAULT_LANGUAGE: "fr",
  GuildSettingsService: {
    getLanguage: vi.fn().mockResolvedValue("fr"),
    isValidLanguage: vi.fn((code: string) => ["fr", "en", "es", "de", "it"].includes(code)),
    setTranslationEnabled: vi.fn().mockResolvedValue(undefined),
    get: vi.fn(),
  },
}));

vi.mock("../../src/services/TranslationService", () => ({
  TranslationService: {
    translate: vi.fn(),
  },
}));

import { AnecdoteController } from "../../src/controllers/AnecdoteController";
import { GuildSettingsService } from "../../src/services/GuildSettingsService";
import { TranslationService } from "../../src/services/TranslationService";

const getLanguage = GuildSettingsService.getLanguage as unknown as ReturnType<typeof vi.fn>;
const setTranslationEnabled = GuildSettingsService.setTranslationEnabled as unknown as ReturnType<typeof vi.fn>;
const getSettings = GuildSettingsService.get as unknown as ReturnType<typeof vi.fn>;
const translate = TranslationService.translate as unknown as ReturnType<typeof vi.fn>;

function createMockContextMenuInteraction(overrides: {
  guildId?: string | null;
  locale?: string;
  content?: string;
  embeds?: { title?: string; description?: string; fields?: { name: string; value: string }[] }[];
}) {
  const deferReply = vi.fn().mockResolvedValue(undefined);
  const editReply = vi.fn().mockResolvedValue(undefined);

  const interaction = {
    guildId: overrides.guildId !== undefined ? overrides.guildId : "g1",
    locale: overrides.locale ?? "fr",
    targetMessage: {
      content: overrides.content ?? "",
      embeds: overrides.embeds ?? [],
    },
    deferReply,
    editReply,
  } as unknown as MessageContextMenuCommandInteraction;

  return { interaction, deferReply, editReply };
}

describe("AnecdoteController — traduction", () => {
  let controller: AnecdoteController;

  beforeEach(() => {
    vi.clearAllMocks();
    getLanguage.mockResolvedValue("fr");
    controller = new AnecdoteController();
  });

  it("/translation active la traduction par drapeau sur le serveur", async () => {
    const { interaction, deferReply, editReply } = createMockInteraction({ guildId: "g1" });

    await controller.setTranslation(true, interaction);

    expect(deferReply).toHaveBeenCalledWith({ flags: 64 });
    expect(setTranslationEnabled).toHaveBeenCalledWith("g1", true);
    expect(String(editReply.mock.calls[0][0])).toContain("activée");
  });

  it("/translation désactive la traduction par drapeau sur le serveur", async () => {
    const { interaction, editReply } = createMockInteraction({ guildId: "g1" });

    await controller.setTranslation(false, interaction);

    expect(setTranslationEnabled).toHaveBeenCalledWith("g1", false);
    expect(String(editReply.mock.calls[0][0])).toContain("désactivée");
  });

  it("/translation refuse hors serveur", async () => {
    const { interaction, editReply } = createMockInteraction({ guildId: null });

    await controller.setTranslation(false, interaction);

    expect(setTranslationEnabled).not.toHaveBeenCalled();
    expect(String(editReply.mock.calls[0][0])).toContain("serveur");
  });

  it("/schedule affiche l'état de la traduction automatique", async () => {
    getSettings.mockResolvedValue({
      hours: [8, 20],
      timezone: "Europe/Paris",
      language: "fr",
      themes: [],
      quizHours: [],
      newsHours: [],
      translationEnabled: false,
      isDefault: false,
    });
    const { interaction, editReply } = createMockInteraction({ guildId: "g1" });

    await controller.showSchedule(interaction);

    const fields = editReply.mock.calls[0][0].embeds[0].data.fields;
    const translationField = fields.find((f: { name: string; value: string }) => f.name.includes("Traduction"));
    expect(translationField).toBeDefined();
    expect(translationField.value).toBe("Désactivée");
  });

  it("Traduire (menu contextuel) : traduit un embed dans la langue du serveur en éphémère", async () => {
    getLanguage.mockResolvedValue("fr");
    translate.mockResolvedValue("Titre traduit\n\nContenu traduit");
    const { interaction, deferReply, editReply } = createMockContextMenuInteraction({
      guildId: "g1",
      embeds: [{ title: "Title", description: "Body" }],
    });

    await controller.translateMessage(interaction);

    expect(deferReply).toHaveBeenCalledWith({ flags: 64 });
    expect(translate).toHaveBeenCalledWith("Title\n\nBody", { code: "fr", name: "français" });
    expect(editReply.mock.calls[0][0].embeds[0].data.description).toBe("Titre traduit\n\nContenu traduit");
  });

  it("Traduire (menu contextuel) : hors serveur utilise la locale utilisateur", async () => {
    translate.mockResolvedValue("Hello world");
    const { interaction, deferReply, editReply } = createMockContextMenuInteraction({
      guildId: null,
      locale: "en-US",
      content: "Bonjour le monde",
    });

    await controller.translateMessage(interaction);

    expect(deferReply).toHaveBeenCalledWith({ flags: 64 });
    expect(translate).toHaveBeenCalledWith("Bonjour le monde", { code: "en", name: "anglais" });
    expect(editReply.mock.calls[0][0].embeds[0].data.title).toContain("Translation");
  });

  it("Traduire (menu contextuel) : hors serveur retombe sur fr si la locale est inconnue", async () => {
    translate.mockResolvedValue("Bonjour");
    const { interaction } = createMockContextMenuInteraction({
      guildId: null,
      locale: "xx-YY",
      content: "Hello",
    });

    await controller.translateMessage(interaction);

    expect(translate).toHaveBeenCalledWith("Hello", { code: "fr", name: "français" });
  });

  it("Traduire (menu contextuel) : signale un message sans texte traduisible", async () => {
    const { interaction, editReply } = createMockContextMenuInteraction({
      guildId: "g1",
      content: "   ",
      embeds: [],
    });

    await controller.translateMessage(interaction);

    expect(translate).not.toHaveBeenCalled();
    expect(String(editReply.mock.calls[0][0])).toContain("aucun texte traduisible");
  });

  it("Traduire (menu contextuel) : signale un échec de traduction", async () => {
    translate.mockResolvedValue(null);
    const { interaction, editReply } = createMockContextMenuInteraction({
      guildId: "g1",
      content: "Hello",
    });

    await controller.translateMessage(interaction);

    expect(String(editReply.mock.calls[0][0])).toContain("Impossible de traduire");
  });
});
