import { describe, it, expect } from "vitest";
import {
  shuffleQuizOptions,
  isQuizDifficulty,
  computeQuizStats,
} from "../../src/services/quizUtils";

describe("shuffleQuizOptions", () => {
  it("garde le texte de la bonne réponse à correctIndex", () => {
    const original = ["A", "B", "C", "D"];
    const result = shuffleQuizOptions(original, 0);
    expect(result.options[result.correctIndex]).toBe("A");
  });

  it("préserve toutes les options d'origine", () => {
    const result = shuffleQuizOptions(["A", "B", "C", "D"], 2);
    expect([...result.options].sort()).toEqual(["A", "B", "C", "D"]);
  });

  it("distribue la bonne réponse sur plusieurs positions", () => {
    const positions = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const result = shuffleQuizOptions(["A", "B", "C", "D"], 0);
      positions.add(result.correctIndex);
    }
    expect(positions.size).toBeGreaterThan(1);
  });
});

describe("isQuizDifficulty", () => {
  it("accepte facile, moyen et difficile", () => {
    expect(isQuizDifficulty("facile")).toBe(true);
    expect(isQuizDifficulty("moyen")).toBe(true);
    expect(isQuizDifficulty("difficile")).toBe(true);
  });

  it("refuse les valeurs inconnues", () => {
    expect(isQuizDifficulty("extreme")).toBe(false);
    expect(isQuizDifficulty("")).toBe(false);
  });
});

describe("computeQuizStats", () => {
  it("renvoie des zéros quand il n'y a aucune réponse", () => {
    expect(computeQuizStats([])).toEqual({ total: 0, correctCount: 0, successRate: 0 });
  });

  it("calcule et arrondit le taux de réussite", () => {
    expect(computeQuizStats([{ correct: true }, { correct: false }, { correct: true }])).toEqual({
      total: 3,
      correctCount: 2,
      successRate: 67,
    });
  });
});
