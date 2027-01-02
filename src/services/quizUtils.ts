export const QUIZ_DIFFICULTIES = ["facile", "moyen", "difficile"] as const;
export type QuizDifficulty = (typeof QUIZ_DIFFICULTIES)[number];
export const DEFAULT_QUIZ_DIFFICULTY: QuizDifficulty = "moyen";

export function isQuizDifficulty(value: string): value is QuizDifficulty {
  return (QUIZ_DIFFICULTIES as readonly string[]).includes(value);
}

export interface QuizParticipationStats {
  total: number;
  correctCount: number;
  successRate: number;
}

/**
 * Calcule les statistiques de participation d'un quiz terminé.
 */
export function computeQuizStats(answers: readonly { correct: boolean }[]): QuizParticipationStats {
  const total = answers.length;
  const correctCount = answers.filter((a) => a.correct).length;
  const successRate = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  return { total, correctCount, successRate };
}

/**
 * Mélange les options d'un quiz (Fisher-Yates) et renvoie le nouvel index de
 * la bonne réponse. Gemini plaçant presque toujours la bonne réponse en A/B,
 * ce mélange la répartit sur les 4 positions.
 */
export function shuffleQuizOptions(
  options: string[],
  correctIndex: number
): { options: string[]; correctIndex: number } {
  const shuffled = [...options];
  const correctAnswer = shuffled[correctIndex];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return { options: shuffled, correctIndex: shuffled.indexOf(correctAnswer) };
}
