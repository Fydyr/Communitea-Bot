import { describe, it, expect } from "vitest";
import { GuildSettingsService } from "../../src/services/GuildSettingsService";

describe("GuildSettingsService — translationEnabled", () => {
  it("est activé par défaut sur un serveur sans configuration", async () => {
    expect(await GuildSettingsService.isTranslationEnabled("g-tr-1")).toBe(true);
    const settings = await GuildSettingsService.get("g-tr-1");
    expect(settings.translationEnabled).toBe(true);
    expect(settings.isDefault).toBe(true);
  });

  it("persiste la désactivation sans écraser les heures par défaut", async () => {
    await GuildSettingsService.setTranslationEnabled("g-tr-2", false);

    expect(await GuildSettingsService.isTranslationEnabled("g-tr-2")).toBe(false);
    const settings = await GuildSettingsService.get("g-tr-2");
    expect(settings.translationEnabled).toBe(false);
    expect(settings.hours).toEqual([8, 20]);
    expect(settings.isDefault).toBe(false);
  });

  it("réactive sans écraser les autres réglages du serveur", async () => {
    await GuildSettingsService.setTimezone("g-tr-3", "America/Montreal");
    await GuildSettingsService.setLanguage("g-tr-3", "en");
    await GuildSettingsService.addHour("g-tr-3", 9);
    await GuildSettingsService.setTranslationEnabled("g-tr-3", false);
    await GuildSettingsService.setTranslationEnabled("g-tr-3", true);

    const settings = await GuildSettingsService.get("g-tr-3");
    expect(settings.translationEnabled).toBe(true);
    expect(settings.timezone).toBe("America/Montreal");
    expect(settings.language).toBe("en");
    expect(settings.hours).toEqual([8, 9, 20]);
  });
});
