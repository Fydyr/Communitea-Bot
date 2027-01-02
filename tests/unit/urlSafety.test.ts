import { describe, it, expect } from "vitest";
import { isPrivateOrReservedIp, validateFeedUrl } from "../../src/services/urlSafety";

describe("isPrivateOrReservedIp", () => {
  it("bloque les plages IPv4 loopback, privées, link-local, metadata et réservées", () => {
    const blocked = [
      "0.0.0.0",
      "10.0.0.1",
      "100.64.0.1",
      "100.100.100.200",
      "127.0.0.1",
      "127.255.255.254",
      "169.254.169.254",
      "172.16.0.1",
      "172.31.255.254",
      "192.0.0.1",
      "192.0.2.1",
      "192.168.1.1",
      "198.18.0.1",
      "198.51.100.1",
      "203.0.113.1",
      "224.0.0.1",
      "255.255.255.255",
    ];
    for (const ip of blocked) {
      expect(isPrivateOrReservedIp(ip), ip).toBe(true);
    }
  });

  it("bloque les plages IPv6 locales, loopback, ULA, IPv4-mapped privées et documentation", () => {
    const blocked = [
      "::",
      "::1",
      "fc00::1",
      "fd12:3456::1",
      "fe80::1",
      "fec0::1",
      "ff02::1",
      "::ffff:127.0.0.1",
      "::ffff:169.254.169.254",
      "::ffff:7f00:1",
      "::ffff:a9fe:a9fe",
      "2001:db8::1",
      "2002:7f00:0001::",
    ];
    for (const ip of blocked) {
      expect(isPrivateOrReservedIp(ip), ip).toBe(true);
    }
  });

  it("autorise les IPv4 et IPv6 publiques", () => {
    const allowed = [
      "93.184.216.34",
      "1.1.1.1",
      "8.8.8.8",
      "172.15.255.255",
      "172.32.0.1",
      "2606:2800:220:1:248:1893:25c8:1946",
      "::ffff:93.184.216.34",
    ];
    for (const ip of allowed) {
      expect(isPrivateOrReservedIp(ip), ip).toBe(false);
    }
  });

  it("échoue de façon fermée sur une chaîne invalide", () => {
    expect(isPrivateOrReservedIp("not-an-ip")).toBe(true);
    expect(isPrivateOrReservedIp("")).toBe(true);
  });
});

describe("validateFeedUrl", () => {
  const publicDns = async () => [{ address: "93.184.216.34", family: 4 }];

  it("refuse les protocoles autres que http/https et les identifiants", async () => {
    expect((await validateFeedUrl("file:///etc/passwd", publicDns)).ok).toBe(false);
    expect((await validateFeedUrl("ftp://example.com/feed.xml", publicDns)).ok).toBe(false);
    expect((await validateFeedUrl("javascript:alert(1)", publicDns)).ok).toBe(false);
    expect((await validateFeedUrl("https://user:pass@example.com/feed.xml", publicDns)).ok).toBe(false);
  });

  it("refuse localhost et les hostnames internes/metadata", async () => {
    for (const url of [
      "http://localhost/feed",
      "http://sub.localhost/feed",
      "http://service.local/feed",
      "http://api.internal/feed",
      "http://metadata.google.internal/computeMetadata/v1/",
      "http://127.0.0.1/feed",
      "http://169.254.169.254/latest/meta-data/",
      "http://[::1]/feed",
    ]) {
      expect((await validateFeedUrl(url, publicDns)).ok, url).toBe(false);
    }
  });

  it("refuse si le DNS renvoie au moins une IP privée ou échoue", async () => {
    const mixedDns = async () => [
      { address: "93.184.216.34", family: 4 },
      { address: "10.0.0.5", family: 4 },
    ];
    const failingDns = async () => {
      throw new Error("ENOTFOUND");
    };
    const emptyDns = async () => [];

    expect((await validateFeedUrl("https://example.com/feed.xml", mixedDns)).ok).toBe(false);
    expect((await validateFeedUrl("https://example.com/feed.xml", failingDns)).ok).toBe(false);
    expect((await validateFeedUrl("https://example.com/feed.xml", emptyDns)).ok).toBe(false);
  });

  it("accepte une URL publique valide", async () => {
    const result = await validateFeedUrl("https://example.com/feed.xml", publicDns);
    expect(result).toEqual({ ok: true, url: "https://example.com/feed.xml" });
  });
});
