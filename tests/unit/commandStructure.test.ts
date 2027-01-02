import "reflect-metadata";
import { describe, it, expect, beforeAll } from "vitest";
import { MetadataStorage } from "discordx";

beforeAll(async () => {
  await import("../../src/controllers/AnecdoteController");
  await import("../../src/controllers/QuizController");
  await import("../../src/controllers/NewsController");
  await import("../../src/controllers/LevelController");
  await import("../../src/controllers/ConfigController");
  await import("../../src/controllers/HelpController");
  await import("../../src/controllers/PingController");
  await MetadataStorage.instance.build();
});

describe("Structure des commandes discordx", () => {
  it("expose les groupes /anecdote, /quiz, /news, /config et les commandes top-level", () => {
    const slashNames = MetadataStorage.instance.applicationCommands
      .filter((cmd) => cmd.type === 1)
      .map((cmd) => cmd.name);

    expect(slashNames).toContain("anecdote");
    expect(slashNames).toContain("quiz");
    expect(slashNames).toContain("news");
    expect(slashNames).toContain("config");
    expect(slashNames).toContain("level");
    expect(slashNames).toContain("leaderboard");
    expect(slashNames).toContain("quiz-leaderboard");
    expect(slashNames).toContain("help");
    expect(slashNames).toContain("ping");

    // Les anciennes commandes plates ne doivent plus exister.
    expect(slashNames).not.toContain("setup");
    expect(slashNames).not.toContain("schedule");
    expect(slashNames).not.toContain("news-setup");
    expect(slashNames).not.toContain("quiz-setup");
    expect(slashNames).not.toContain("translation");
  });

  it("expose les sous-commandes attendues dans /config dont le sous-groupe level-role", () => {
    const configCmd = MetadataStorage.instance.applicationCommands.find(
      (cmd) => cmd.name === "config"
    );
    expect(configCmd).toBeDefined();

    const json = configCmd!.toJSON();
    const subNames = json.options.map((o) => o.name);
    expect(subNames).toEqual(
      expect.arrayContaining([
        "schedule",
        "hour-add",
        "hour-remove",
        "timezone",
        "language",
        "theme-add",
        "theme-remove",
        "translation",
        "level-role",
      ])
    );

    const levelRole = json.options.find((o) => o.name === "level-role") as any;
    expect(levelRole.options.map((o: any) => o.name)).toEqual(
      expect.arrayContaining(["add", "remove", "list"])
    );
  });

  it("expose le menu contextuel Traduire", () => {
    const contextMenus = MetadataStorage.instance.applicationCommands
      .filter((cmd) => cmd.type === 3)
      .map((cmd) => cmd.name);
    expect(contextMenus).toContain("Traduire");
  });
});
