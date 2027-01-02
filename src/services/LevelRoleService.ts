import type { Guild } from "discord.js";
import { prisma } from "../lib/prisma";
import { LoggerService } from "./LoggerService";

export const MIN_LEVEL_ROLE = 1;
export const MAX_LEVEL_ROLE = 100;

export interface LevelRoleEntry {
  id: string;
  guildId: string;
  level: number;
  roleId: string;
}

export class LevelRoleService {
  static isValidLevel(level: number): boolean {
    return Number.isInteger(level) && level >= MIN_LEVEL_ROLE && level <= MAX_LEVEL_ROLE;
  }

  /** Associe (ou met à jour) un rôle Discord à un niveau donné sur un serveur. */
  static async set(guildId: string, level: number, roleId: string): Promise<LevelRoleEntry> {
    return prisma.levelRole.upsert({
      where: { guildId_level: { guildId, level } },
      create: { guildId, level, roleId },
      update: { roleId },
    });
  }

  /** Supprime l'association de rôle pour un niveau. Renvoie true si une ligne existait. */
  static async remove(guildId: string, level: number): Promise<boolean> {
    const deleted = await prisma.levelRole.deleteMany({
      where: { guildId, level },
    });
    return deleted.count > 0;
  }

  /** Liste les rôles automatiques configurés, triés par niveau croissant. */
  static async list(guildId: string): Promise<LevelRoleEntry[]> {
    return prisma.levelRole.findMany({
      where: { guildId },
      orderBy: { level: "asc" },
    });
  }

  /** IDs des rôles débloqués pour un niveau atteint (`role.level <= level`). */
  static async getEligibleRoleIds(guildId: string, level: number): Promise<string[]> {
    const rows = await prisma.levelRole.findMany({
      where: { guildId, level: { lte: level } },
      orderBy: { level: "asc" },
      select: { roleId: true },
    });
    return [...new Set(rows.map((r) => r.roleId))];
  }

  /**
   * Attribue automatiquement à un membre tous les rôles de niveau auxquels il
   * est éligible et qu'il ne possède pas encore. Les erreurs Discord (hiérarchie
   * ou permissions manquantes) sont journalisées sans interrompre le flux.
   */
  static async syncMemberRoles(guild: Guild | null | undefined, userId: string, level: number): Promise<string[]> {
    if (!guild || level < MIN_LEVEL_ROLE) {
      return [];
    }

    const roleIds = await this.getEligibleRoleIds(guild.id, level);
    if (roleIds.length === 0) {
      return [];
    }

    let member: { roles: { cache: { has: (id: string) => boolean }; add: (id: string) => Promise<unknown> } };
    try {
      member = await guild.members.fetch(userId);
    } catch (error) {
      await LoggerService.warning(`Impossible de récupérer le membre ${userId} (${guild.id}) pour attribuer les rôles de niveau: ${error}`);
      return [];
    }

    const assigned: string[] = [];
    for (const roleId of roleIds) {
      if (member.roles.cache.has(roleId)) {
        continue;
      }
      try {
        await member.roles.add(roleId);
        assigned.push(roleId);
      } catch (error) {
        await LoggerService.warning(
          `Impossible d'attribuer le rôle ${roleId} à ${userId} (${guild.id}): ${error}`
        );
      }
    }

    return assigned;
  }
}
