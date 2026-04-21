import { IQuestion } from "@/lib/models/question";

interface SelectionCriteria {
  categories: string[];
  difficulty: string;
  count: number;
}

function shuffle<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function selectQuestions(
  allQuestions: IQuestion[],
  criteria: SelectionCriteria
): IQuestion[] {
  const { categories, difficulty, count } = criteria;

  // Filter by difficulty
  const byDifficulty = allQuestions.filter((q) => q.difficulty === difficulty);

  // Group by selected categories
  const grouped: Record<string, IQuestion[]> = {};
  for (const cat of categories) {
    grouped[cat] = shuffle(byDifficulty.filter((q) => q.category === cat));
  }

  const selected: IQuestion[] = [];
  const perCategory = Math.floor(count / categories.length);
  let remainder = count - perCategory * categories.length;

  // Pick evenly from each category
  for (const cat of categories) {
    const pool = grouped[cat] || [];
    const take = Math.min(pool.length, perCategory + (remainder > 0 ? 1 : 0));
    if (take > perCategory) remainder--;
    selected.push(...pool.slice(0, take));
  }

  // If still short (some categories had fewer questions), fill from any category
  if (selected.length < count) {
    const selectedIds = new Set(selected.map((q) => q._id.toString()));
    const remaining = shuffle(
      byDifficulty.filter(
        (q) =>
          categories.includes(q.category) && !selectedIds.has(q._id.toString())
      )
    );
    selected.push(...remaining.slice(0, count - selected.length));
  }

  // Final shuffle so categories are interleaved
  return shuffle(selected).slice(0, count);
}
