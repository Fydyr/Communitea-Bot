import { vi, type Mock } from "vitest";
import { PermissionFlagsBits, type CommandInteraction } from "discord.js";

export interface MockInteraction {
  interaction: CommandInteraction;
  reply: Mock;
  deferReply: Mock;
  editReply: Mock;
  fetchReply: Mock;
  update: Mock;
}

/**
 * Fabrique une CommandInteraction mockée pour tester une méthode de contrôleur
 * sans passer par le routage discordx.
 */
export function createMockInteraction(
  overrides: Partial<{
    guildId: string | null;
    userId: string;
    isAdmin: boolean;
    locale: string;
    channelId: string;
    guild: unknown;
  }> = {}
): MockInteraction {
  const reply = vi.fn().mockResolvedValue(undefined);
  const deferReply = vi.fn().mockResolvedValue(undefined);
  const editReply = vi.fn().mockResolvedValue(undefined);
  const fetchReply = vi.fn().mockResolvedValue({ id: "reply-message", channelId: overrides.channelId ?? "channel-1" });
  const update = vi.fn().mockResolvedValue(undefined);

  const isAdmin = overrides.isAdmin !== undefined ? overrides.isAdmin : true;

  const interaction = {
    guildId: overrides.guildId !== undefined ? overrides.guildId : "guild-1",
    user: { id: overrides.userId ?? "user-1", username: "Tester", displayAvatarURL: () => "https://example.com/avatar.png" },
    locale: overrides.locale ?? "fr",
    channelId: overrides.channelId ?? "channel-1",
    guild: overrides.guild,
    memberPermissions: {
      has: (perm: bigint) => (perm === PermissionFlagsBits.Administrator ? isAdmin : true),
    },
    reply,
    deferReply,
    editReply,
    fetchReply,
    update,
  } as unknown as CommandInteraction;

  return { interaction, reply, deferReply, editReply, fetchReply, update };
}
