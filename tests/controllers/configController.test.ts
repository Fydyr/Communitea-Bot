import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MessageContextMenuCommandInteraction, Role } from "discord.js";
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
  TranslationService: { translate: vi.fn() },
}));

vi.mock("../../src/services/LevelRoleService", () => ({
  MIN_LEVEL_ROLE: 1,
  MAX_LEVEL_ROLE: 100,
  LevelRoleService: {
    isValidLevel: vi.fn((lvl: number) => Number.isInteger(lvl) && lvl >= 1 && lvl <= 100),
    set: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn(),
    list: vi.fn(),
  },
}));

import { ConfigController, TranslationContextController } from "../../src/controllers/ConfigController";
import { GuildSettingsService } from "../../src/services/GuildSettingsService";
import { TranslationService } from "../../src/services/TranslationService";
import { LevelRoleService } from "../../src/services/LevelRoleService";

const getLanguage = GuildSettingsService.getLanguage as unknown as ReturnType<typeof vi.fn>;
const setTranslationEnabled = GuildSettingsService.setTranslationEnabled as unknown as ReturnType<typeof vi.fn>;
const getSettings = GuildSettingsService.get as unknown as ReturnType<typeof vi.fn>;
const translate = TranslationService.translate as unknown as ReturnType<typeof vi.fn>;
const setLevelRole = LevelRoleService.set as unknown as ReturnType<typeof vi.fn>;
const removeLevelRole = LevelRoleService.remove as unknown as ReturnType<typeof vi.fn>;
const listLevelRoles = LevelRoleService.list as unknown as ReturnType<typeof vi.fn>;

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

describe("ConfigController & TranslationContextController", () => {
  let configController: ConfigController;
  let contextController: TranslationContextController;

  beforeEach(() => {
    vi.clearAllMocks();
    getLanguage.mockResolvedValue("fr");
    configController = new ConfigController();
    contextController = new TranslationContextController();
  });

  it("/config translation active la traduction par drapeau sur le serveur", async () => {
    const { interaction, deferReply, editReply } = createMockInteraction({ guildId: "g1" });

    await configController.setTranslation(true, interaction);

    expect(deferReply).toHaveBeenCalledWith({ flags: 64 });
    expect(setTranslationEnabled).toHaveBeenCalledWith("g1", true);
    expect(String(editReply.mock.calls[0][0])).toContain("activée");
  });

  it("/config translation désactive la traduction et refuse hors serveur", async () => {
    const inGuild = createMockInteraction({ guildId: "g1" });
    await configController.setTranslation(false, inGuild.interaction);
    expect(setTranslationEnabled).toHaveBeenCalledWith("g1", false);

    vi.clearAllMocks();
    const dm = createMockInteraction({ guildId: null });
    await configController.setTranslation(false, dm.interaction);
    expect(setTranslationEnabled).not.toHaveBeenCalled();
    expect(String(dm.editReply.mock.calls[0][0])).toContain("serveur");
  });

  it("/config schedule affiche l'état de la traduction automatique", async () => {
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

    await configController.showSchedule(interaction);

    const fields = editReply.mock.calls[0][0].embeds[0].data.fields;
    const translationField = fields.find((f: { name: string; value: string }) => f.name.includes("Traduction"));
    expect(translationField?.value).toBe("Désactivée");
  });

  it("/config level-role add|remove|list gère les rôles par niveau", async () => {
    const add = createMockInteraction({ guildId: "g1" });
    await configController.addLevelRole(5, { id: "role-5" } as Role, add.interaction);
    expect(setLevelRole).toHaveBeenCalledWith("g1", 5, "role-5");
    expect(String(add.editReply.mock.calls[0][0])).toContain("<@&role-5>");

    removeLevelRole.mockResolvedValue(true);
    const rem = createMockInteraction({ guildId: "g1" });
    await configController.removeLevelRole(5, rem.interaction);
    expect(removeLevelRole).toHaveBeenCalledWith("g1", 5);

    listLevelRoles.mockResolvedValue([{ id: "lr1", guildId: "g1", level: 5, roleId: "role-5" }]);
    const list = createMockInteraction({ guildId: "g1" });
    await configController.listLevelRoles(list.interaction);
    expect(list.editReply.mock.calls[0][0].embeds[0].data.description).toContain("<@&role-5>");
  });

  it("Traduire (menu contextuel) : traduit un embed dans la langue du serveur en éphémère", async () => {
    translate.mockResolvedValue("Titre traduit\n\nContenu traduit");
    const { interaction, deferReply, editReply } = createMockContextMenuInteraction({
      guildId: "g1",
      embeds: [{ title: "Title", description: "Body" }],
    });

    await contextController.translateMessage(interaction);

    expect(deferReply).toHaveBeenCalledWith({ flags: 64 });
    expect(translate).toHaveBeenCalledWith("Title\n\nBody", { code: "fr", name: "français" });
    expect(editReply.mock.calls[0][0].embeds[0].data.description).toBe("Titre traduit\n\nContenu traduit");
  });

  it("Traduire (menu contextuel) : hors serveur utilise la locale utilisateur", async () => {
    translate.mockResolvedValue("Hello world");
    const { interaction, editReply } = createMockContextMenuInteraction({
      guildId: null,
      locale: "en-US",
      content: "Bonjour le monde",
    });

    await contextController.translateMessage(interaction);

    expect(translate).toHaveBeenCalledWith("Bonjour le monde", { code: "en", name: "anglais" });
    expect(editReply.mock.calls[0][0].embeds[0].data.title).toContain("Translation");
  });

  it("Traduire (menu contextuel) : gère message vide et échec de traduction", async () => {
    const empty = createMockContextMenuInteraction({ guildId: "g1", content: "   " });
    await contextController.translateMessage(empty.interaction);
    expect(translate).not.toHaveBeenCalled();
    expect(String(empty.editReply.mock.calls[0][0])).toContain("aucun texte traduisible");

    translate.mockResolvedValue(null);
    const failed = createMockContextMenuInteraction({ guildId: "g1", content: "Hello" });
    await contextController.translateMessage(failed.interaction);
    expect(String(failed.editReply.mock.calls[0][0])).toContain("Impossible de traduire");
  });
});
