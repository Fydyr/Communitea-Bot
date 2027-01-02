import dns from "node:dns";
import net from "node:net";

export const MAX_FEED_BYTES = 2 * 1024 * 1024;
export const FEED_TIMEOUT_MS = 8_000;
export const MAX_REDIRECTS = 3;

export type DnsLookupFn = (hostname: string) => Promise<readonly { address: string; family: number }[]>;

export type UrlValidationResult =
  | { ok: true; url: string }
  | { ok: false; reason: string };

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata",
]);

const defaultLookup: DnsLookupFn = async (hostname: string) => {
  return dns.promises.lookup(hostname, { all: true, verbatim: true });
};

function parseIpv4(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) {
    return null;
  }
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return null;
    }
    const n = Number(part);
    if (n < 0 || n > 255) {
      return null;
    }
    nums.push(n);
  }
  return nums;
}

function isPrivateOrReservedIpv4(octets: number[]): boolean {
  const [a, b, c] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT / Alibaba metadata)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true; // multicast & reserved (224.0.0.0/4, 240.0.0.0/4)
  return false;
}

function expandIpv6(ip: string): number[] | null {
  let working = ip;
  let embeddedIpv4: number[] | null = null;

  const lastColon = working.lastIndexOf(":");
  if (lastColon !== -1 && working.includes(".")) {
    const ipv4Part = working.slice(lastColon + 1);
    embeddedIpv4 = parseIpv4(ipv4Part);
    if (!embeddedIpv4) {
      return null;
    }
    const g1 = ((embeddedIpv4[0] << 8) | embeddedIpv4[1]).toString(16);
    const g2 = ((embeddedIpv4[2] << 8) | embeddedIpv4[3]).toString(16);
    working = `${working.slice(0, lastColon + 1)}${g1}:${g2}`;
  }

  const halves = working.split("::");
  if (halves.length > 2) {
    return null;
  }

  const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":").filter(Boolean) : [];

  let groupsStr: string[];
  if (halves.length === 2) {
    const missing = 8 - (left.length + right.length);
    if (missing < 1) {
      return null;
    }
    groupsStr = [...left, ...Array<string>(missing).fill("0"), ...right];
  } else {
    if (left.length !== 8) {
      return null;
    }
    groupsStr = left;
  }

  const groups: number[] = [];
  for (const g of groupsStr) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(g)) {
      return null;
    }
    groups.push(parseInt(g, 16));
  }
  return groups;
}

/**
 * Retourne `true` si l'adresse IP est loopback, privée, link-local, metadata
 * cloud, réservée ou invalide (fail closed).
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.trim().replace(/^\[|\]$/g, "").split("%")[0];
  const version = net.isIP(cleaned);

  if (version === 4) {
    const octets = parseIpv4(cleaned);
    return octets ? isPrivateOrReservedIpv4(octets) : true;
  }

  if (version === 6) {
    const groups = expandIpv6(cleaned);
    if (!groups) {
      return true;
    }

    // IPv4-mapped IPv6 ::ffff:0:0/96
    const isIpv4Mapped =
      groups[0] === 0 &&
      groups[1] === 0 &&
      groups[2] === 0 &&
      groups[3] === 0 &&
      groups[4] === 0 &&
      groups[5] === 0xffff;

    if (isIpv4Mapped) {
      const octets = [
        (groups[6] >> 8) & 0xff,
        groups[6] & 0xff,
        (groups[7] >> 8) & 0xff,
        groups[7] & 0xff,
      ];
      return isPrivateOrReservedIpv4(octets);
    }

    // Seule la plage global unicast 2000::/3 est autorisée.
    if ((groups[0] & 0xe000) !== 0x2000) {
      return true;
    }

    // Documentation 2001:db8::/32
    if (groups[0] === 0x2001 && groups[1] === 0x0db8) {
      return true;
    }

    // Benchmarking 2001:2::/48
    if (groups[0] === 0x2001 && groups[1] === 0x0002 && groups[2] === 0) {
      return true;
    }

    // ORCHID 2001:10::/28
    if (groups[0] === 0x2001 && (groups[1] & 0xfff0) === 0x0010) {
      return true;
    }

    // 6to4 2002::/16 (peut encapsuler une IPv4 privée)
    if (groups[0] === 0x2002) {
      return true;
    }

    return false;
  }

  return true;
}

/**
 * Valide une URL de flux RSS avant tout ajout ou fetch (protection anti-SSRF) :
 * - schéma http/https uniquement, sans identifiants embarqués
 * - hostnames locaux/internes interdits
 * - résolution DNS et blocage de toute IP loopback, privée, link-local ou réservée
 */
export async function validateFeedUrl(
  rawUrl: string,
  lookupFn: DnsLookupFn = defaultLookup
): Promise<UrlValidationResult> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, reason: "empty url" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "invalid url" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, reason: "unsupported protocol" };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: "credentials not allowed" };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (!hostname) {
    return { ok: false, reason: "missing hostname" };
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    return { ok: false, reason: "blocked hostname" };
  }

  if (net.isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      return { ok: false, reason: "private or reserved ip" };
    }
    return { ok: true, url: parsed.toString() };
  }

  let records: readonly { address: string; family: number }[];
  try {
    records = await lookupFn(hostname);
  } catch {
    return { ok: false, reason: "dns lookup failed" };
  }

  if (!records || records.length === 0) {
    return { ok: false, reason: "dns returned no addresses" };
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      return { ok: false, reason: "resolved to private or reserved ip" };
    }
  }

  return { ok: true, url: parsed.toString() };
}
