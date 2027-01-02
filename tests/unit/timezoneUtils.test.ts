import { describe, it, expect } from "vitest";
import {
  COMMON_TIMEZONES,
  MAX_AUTOCOMPLETE_CHOICES,
  filterTimezones,
} from "../../src/services/timezoneUtils";

describe("timezoneUtils", () => {
  it("renvoie les fuseaux courants en priorité quand la saisie est vide", () => {
    const results = filterTimezones("");

    expect(results.length).toBeLessThanOrEqual(MAX_AUTOCOMPLETE_CHOICES);
    expect(results.length).toBe(MAX_AUTOCOMPLETE_CHOICES);
    expect(results[0]).toBe(COMMON_TIMEZONES[0]);
    expect(results).toContain("Europe/Paris");
    expect(results).toContain("Europe/London");
    expect(results).toContain("America/New_York");
    expect(results).toContain("America/Montreal");
    expect(results).toContain("UTC");
  });

  it("traite les espaces seuls comme une saisie vide", () => {
    expect(filterTimezones("   ")).toEqual(filterTimezones(""));
  });

  it("filtre insensiblement à la casse et gère les espaces", () => {
    expect(filterTimezones("paris")[0]).toBe("Europe/Paris");
    expect(filterTimezones("PARIS")[0]).toBe("Europe/Paris");
    expect(filterTimezones("new york")[0]).toBe("America/New_York");
    expect(filterTimezones("montreal")[0]).toBe("America/Montreal");
    expect(filterTimezones("utc")[0]).toBe("UTC");
  });

  it("priorise les correspondances exactes puis par préfixe et ville", () => {
    const europeResults = filterTimezones("Europe/");
    expect(europeResults.length).toBe(MAX_AUTOCOMPLETE_CHOICES);
    expect(europeResults.every((tz) => tz.startsWith("Europe/"))).toBe(true);
    expect(europeResults[0]).toBe("Europe/Paris");
  });

  it("respecte une limite personnalisée et le plafond de 25", () => {
    expect(filterTimezones("", 5)).toHaveLength(5);
    expect(filterTimezones("", 100)).toHaveLength(MAX_AUTOCOMPLETE_CHOICES);
    expect(filterTimezones("", 0)).toEqual([]);
  });

  it("renvoie une liste vide si rien ne correspond", () => {
    expect(filterTimezones("zzz_fuseau_inexistant_123")).toEqual([]);
  });

  it("ne renvoie que des fuseaux reconnus par Intl.DateTimeFormat", () => {
    for (const tz of filterTimezones("")) {
      expect(() => new Intl.DateTimeFormat(undefined, { timeZone: tz })).not.toThrow();
    }
  });
});
