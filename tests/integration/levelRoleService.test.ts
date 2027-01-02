import { describe, it, expect, vi } from "vitest";
import type { Guild } from "discord.js";
import { LevelRoleService } from "../../src/services/LevelRoleService";

vi.mock("../../src/services/LoggerService", () => ({
  LoggerService: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

describe("LevelRoleService", () => {
  it("gère le CRUD et le tri par niveau croissant", async () => {
    await LevelRoleService.set("g-lr", 10, "r-10");
    await LevelRoleService.set("g-lr", 2, "r-2");
    await LevelRoleService.set("g-lr", 2, "r-2-new");

    const list = await LevelRoleService.list("g-lr");
    expect(list.map((r) => [r.level, r.roleId])).toEqual([
      [2, "r-2-new"],
      [10, "r-10"],
    ]);

    expect(await LevelRoleService.getEligibleRoleIds("g-lr", 5)).toEqual(["r-2-new"]);
    expect(await LevelRoleService.getEligibleRoleIds("g-lr", 10)).toEqual(["r-2-new", "r-10"]);

    expect(await LevelRoleService.remove("g-lr", 2)).toBe(true);
    expect(await LevelRoleService.remove("g-lr", 99)).toBe(false);
  });

  it("attribue les rôles éligibles manquants et tolère une erreur Discord", async () => {
    await LevelRoleService.set("g-sync", 1, "r-already");
    await LevelRoleService.set("g-sync", 2, "r-add");
    await LevelRoleService.set("g-sync", 3, "r-fail");

    const add = vi.fn(async (roleId: string) => {
      if (roleId === "r-fail") throw new Error("Missing Permissions");
    });

    const guild = {
      id: "g-sync",
      members: {
        fetch: vi.fn().mockResolvedValue({
          roles: {
            cache: { has: (id: string) => id === "r-already" },
            add,
          },
        }),
      },
    } as unknown as Guild;

    const assigned = await LevelRoleService.syncMemberRoles(guild, "u1", 5);

    expect(add).toHaveBeenCalledWith("r-add");
    expect(add).toHaveBeenCalledWith("r-fail");
    expect(add).not.toHaveBeenCalledWith("r-already");
    expect(assigned).toEqual(["r-add"]);
  });
});
