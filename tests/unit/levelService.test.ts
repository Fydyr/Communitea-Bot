import { describe, it, expect } from "vitest";
import { LevelService } from "../../src/services/LevelService";

describe("LevelService.xpForLevel", () => {
  it("vaut 0 pour le niveau 0", () => {
    expect(LevelService.xpForLevel(0)).toBe(0);
  });

  it("suit 100 * niveau²", () => {
    expect(LevelService.xpForLevel(1)).toBe(100);
    expect(LevelService.xpForLevel(3)).toBe(900);
  });
});

describe("LevelService.levelForXp", () => {
  it("vaut 0 pour 0 XP", () => {
    expect(LevelService.levelForXp(0)).toBe(0);
  });

  it("ramène une XP négative au niveau 0", () => {
    expect(LevelService.levelForXp(-50)).toBe(0);
  });

  it("atteint le niveau au seuil exact", () => {
    expect(LevelService.levelForXp(100)).toBe(1);
    expect(LevelService.levelForXp(900)).toBe(3);
  });

  it("reste au niveau inférieur juste sous le seuil", () => {
    expect(LevelService.levelForXp(99)).toBe(0);
    expect(LevelService.levelForXp(899)).toBe(2);
  });

  it("est réciproque de xpForLevel aux seuils", () => {
    for (let level = 0; level <= 5; level++) {
      expect(LevelService.levelForXp(LevelService.xpForLevel(level))).toBe(level);
    }
  });
});

describe("LevelService.quizXpAmount", () => {
  it("adapte l'XP à la difficulté et à la justesse de la réponse", () => {
    expect(LevelService.quizXpAmount(false, "facile")).toBe(5);
    expect(LevelService.quizXpAmount(true, "facile")).toBe(15);
    expect(LevelService.quizXpAmount(false, "moyen")).toBe(10);
    expect(LevelService.quizXpAmount(true, "moyen")).toBe(25);
    expect(LevelService.quizXpAmount(false, "difficile")).toBe(15);
    expect(LevelService.quizXpAmount(true, "difficile")).toBe(40);
  });
});

describe("LevelService.buildProgressBar", () => {
  it("calcule la barre à 0%, 50% et 100% pour les niveaux 0 et supérieurs", () => {
    expect(LevelService.buildProgressBar(0, 0)).toEqual({
      bar: "░░░░░░░░░░",
      currentInLevel: 0,
      neededInLevel: 100,
      percent: 0,
    });
    expect(LevelService.buildProgressBar(50, 0)).toEqual({
      bar: "█████░░░░░",
      currentInLevel: 50,
      neededInLevel: 100,
      percent: 50,
    });
    expect(LevelService.buildProgressBar(250, 1)).toEqual({
      bar: "█████░░░░░",
      currentInLevel: 150,
      neededInLevel: 300,
      percent: 50,
    });
    expect(LevelService.buildProgressBar(400, 1)).toEqual({
      bar: "██████████",
      currentInLevel: 300,
      neededInLevel: 300,
      percent: 100,
    });
  });
});
