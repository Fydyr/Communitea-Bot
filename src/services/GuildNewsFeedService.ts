import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { validateFeedUrl, type DnsLookupFn } from "./urlSafety";

export const MAX_CUSTOM_FEEDS_PER_GUILD = 10;

export interface CustomFeedEntry {
  id: string;
  guildId: string;
  url: string;
  name: string | null;
  createdAt: Date;
}

export type AddFeedResult =
  | { status: "added"; url: string; name: string | null }
  | { status: "exists" }
  | { status: "limit-reached"; max: number }
  | { status: "invalid-url"; reason: string };

export class GuildNewsFeedService {
  /** Liste les flux RSS personnalisés d'un serveur. */
  static async list(guildId: string): Promise<CustomFeedEntry[]> {
    return prisma.guildNewsFeed.findMany({
      where: { guildId },
      orderBy: { createdAt: "asc" },
    });
  }

  /**
   * Ajoute un flux RSS personnalisé après validation anti-SSRF, contrôle du
   * plafond par serveur et dédoublonnage.
   */
  static async add(
    guildId: string,
    rawUrl: string,
    name?: string | null,
    lookupFn?: DnsLookupFn
  ): Promise<AddFeedResult> {
    const validation = await validateFeedUrl(rawUrl, lookupFn);
    if (!validation.ok) {
      return { status: "invalid-url", reason: validation.reason };
    }

    const existing = await prisma.guildNewsFeed.findUnique({
      where: { guildId_url: { guildId, url: validation.url } },
    });
    if (existing) {
      return { status: "exists" };
    }

    const count = await prisma.guildNewsFeed.count({ where: { guildId } });
    if (count >= MAX_CUSTOM_FEEDS_PER_GUILD) {
      return { status: "limit-reached", max: MAX_CUSTOM_FEEDS_PER_GUILD };
    }

    const normalizedName = name?.trim() ? name.trim().slice(0, 64) : null;

    try {
      await prisma.guildNewsFeed.create({
        data: {
          guildId,
          url: validation.url,
          name: normalizedName,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return { status: "exists" };
      }
      throw error;
    }

    return { status: "added", url: validation.url, name: normalizedName };
  }

  /** Retire un flux RSS personnalisé par URL brute ou normalisée. */
  static async remove(guildId: string, rawUrl: string): Promise<boolean> {
    const trimmed = rawUrl.trim();
    const candidates = [trimmed];

    try {
      const normalized = new URL(trimmed).toString();
      if (normalized !== trimmed) {
        candidates.push(normalized);
      }
    } catch {
      // Laisser la suppression tenter uniquement la chaîne brute.
    }

    const result = await prisma.guildNewsFeed.deleteMany({
      where: {
        guildId,
        url: { in: candidates },
      },
    });

    return result.count > 0;
  }
}
