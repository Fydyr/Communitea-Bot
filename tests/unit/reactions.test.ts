import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventEmitter } from "node:events";

vi.mock("../../src/services/LoggerService", () => ({
  LoggerService: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

vi.mock("../../src/services/GuildSettingsService", () => ({
  DEFAULT_LANGUAGE: "fr",
  GuildSettingsService: {
    getLanguage: vi.fn().mockResolvedValue("fr"),
    isTranslationEnabled: vi.fn().mockResolvedValue(true),
  },
}));

vi.mock("../../src/services/TranslationService", () => ({
  TranslationService: {
    translate: vi.fn(),
  },
}));

import { registerReactionListeners } from "../../src/listeners/reactions";
import { GuildSettingsService } from "../../src/services/GuildSettingsService";
import { TranslationService } from "../../src/services/TranslationService";

const isTranslationEnabled = GuildSettingsService.isTranslationEnabled as unknown as ReturnType<typeof vi.fn>;
const translate = TranslationService.translate as unknown as ReturnType<typeof vi.fn>;

function createReaction(overrides: {
  messageId: string;
  guildId?: string | null;
  emoji?: string;
  content?: string;
  embeds?: { title?: string; description?: string; fields?: { name: string; value: string }[] }[];
}) {
  const reply = vi.fn().mockResolvedValue(undefined);
  const reaction = {
    partial: false,
    emoji: { name: overrides.emoji ?? "🇬🇧" },
    message: {
      id: overrides.messageId,
      partial: false,
      guildId: overrides.guildId !== undefined ? overrides.guildId : "guild-1",
      content: overrides.content ?? "",
      embeds: overrides.embeds ?? [],
      reply,
    },
  };
  return { reaction, reply };
}

describe("listeners/reactions", () => {
  let emitter: EventEmitter;

  beforeEach(() => {
    vi.clearAllMocks();
    isTranslationEnabled.mockResolvedValue(true);
    emitter = new EventEmitter();
    registerReactionListeners(emitter as any);
  });

  async function emitReaction(reaction: unknown) {
    emitter.emit("messageReactionAdd", reaction, { bot: false });
    await new Promise((resolve) => setImmediate(resolve));
  }

  it("n'effectue aucune traduction si le serveur a désactivé la fonctionnalité", async () => {
    isTranslationEnabled.mockResolvedValue(false);
    const { reaction, reply } = createReaction({ messageId: "m-disabled", content: "Bonjour" });

    await emitReaction(reaction);

    expect(isTranslationEnabled).toHaveBeenCalledWith("guild-1");
    expect(translate).not.toHaveBeenCalled();
    expect(reply).not.toHaveBeenCalled();
  });

  it("traduit le contenu d'un embed quand le message n'a pas de texte brut", async () => {
    translate.mockResolvedValue("Title\n\nBody");
    const { reaction, reply } = createReaction({
      messageId: "m-embed",
      embeds: [{ title: "Titre", description: "Corps" }],
    });

    await emitReaction(reaction);

    expect(translate).toHaveBeenCalledWith("Titre\n\nCorps", { code: "en", name: "anglais" });
    expect(reply).toHaveBeenCalledOnce();
    expect(reply.mock.calls[0][0].embeds[0].data.description).toBe("Title\n\nBody");
  });

  it("retire la clé du cache si TranslationService.translate renvoie null pour permettre un retry", async () => {
    translate.mockResolvedValueOnce(null).mockResolvedValueOnce("Hello");
    const { reaction, reply } = createReaction({ messageId: "m-retry", content: "Bonjour" });

    await emitReaction(reaction);
    expect(reply).not.toHaveBeenCalled();

    await emitReaction(reaction);
    expect(translate).toHaveBeenCalledTimes(2);
    expect(reply).toHaveBeenCalledOnce();
  });
});
