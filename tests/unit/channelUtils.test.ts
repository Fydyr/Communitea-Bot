import { describe, it, expect } from "vitest";
import { PermissionFlagsBits } from "discord.js";
import {
  DISCORD_UNKNOWN_CHANNEL_ERROR,
  getMissingChannelPermissions,
  isUnknownChannelError,
} from "../../src/services/channelUtils";

function mockChannel(granted: bigint[] | null, withBot = true) {
  return {
    guild: withBot ? { members: { me: { id: "bot-1" } } } : { members: {} },
    permissionsFor: () =>
      granted === null
        ? null
        : { has: (perm: bigint) => granted.includes(perm) },
  };
}

describe("getMissingChannelPermissions", () => {
  it("renvoie un tableau vide quand SendMessages et EmbedLinks sont présentes", () => {
    const channel = mockChannel([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]);
    expect(getMissingChannelPermissions(channel)).toEqual([]);
  });

  it("détecte SendMessages manquante", () => {
    const channel = mockChannel([PermissionFlagsBits.EmbedLinks]);
    expect(getMissingChannelPermissions(channel)).toEqual(["SendMessages"]);
  });

  it("détecte EmbedLinks manquante", () => {
    const channel = mockChannel([PermissionFlagsBits.SendMessages]);
    expect(getMissingChannelPermissions(channel)).toEqual(["EmbedLinks"]);
  });

  it("détecte les deux permissions manquantes", () => {
    expect(getMissingChannelPermissions(mockChannel([]))).toEqual(["SendMessages", "EmbedLinks"]);
    expect(getMissingChannelPermissions(mockChannel(null))).toEqual(["SendMessages", "EmbedLinks"]);
  });

  it("renvoie un tableau vide si botMember est absent (mock minimal)", () => {
    expect(getMissingChannelPermissions(mockChannel([], false))).toEqual([]);
  });
});

describe("isUnknownChannelError", () => {
  it("détecte le code Discord 10003 direct et imbriqué", () => {
    expect(isUnknownChannelError({ code: DISCORD_UNKNOWN_CHANNEL_ERROR })).toBe(true);
    expect(isUnknownChannelError({ rawError: { code: 10003 } })).toBe(true);
  });

  it("renvoie false pour les autres erreurs ou valeurs nulles", () => {
    expect(isUnknownChannelError({ code: 50001 })).toBe(false);
    expect(isUnknownChannelError(new Error("network"))).toBe(false);
    expect(isUnknownChannelError(null)).toBe(false);
    expect(isUnknownChannelError(undefined)).toBe(false);
  });
});
