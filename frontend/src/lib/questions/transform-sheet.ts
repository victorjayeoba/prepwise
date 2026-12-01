import { parseCSV } from "./parse-csv";

interface RawQuestion {
  category: string;
  difficulty: string;
  competency: string;
  question: string;
  lookingFor: string;
  pointsToCover: string[];
  expectedKeywords: string[];
}

const categoryMap: Record<string, string> = {
  introduction: "introduction",
  behavioral: "behavioural",
  "product sense": "product",
  execution: "product",
  metrics: "technical",
  stakeholder: "behavioural",
};

const difficultyMap: Record<string, string> = {
  easy: "beginner",
  medium: "intermediate",
  hard: "advanced",
};

export async function transformSheet(sheetId: string): Promise<RawQuestion[]> {
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&sheet=PM_Q`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch sheet: ${response.status}`);
  }

  // Skip header row. Columns: Question ID, Category, Question, Difficulty, Competency, Expected Keywords, Source
  const rows = parseCSV(await response.text()).slice(1);
  const questions: RawQuestion[] = [];

  for (const cols of rows) {
    const [, rawCategory = "", questionText = "", rawDifficulty = "", competency = "", rawKeywords = ""] =
      cols.map((c) => c.trim());
    if (!questionText) continue;

    questions.push({
      category: categoryMap[rawCategory.toLowerCase()] || "product",
      difficulty: difficultyMap[rawDifficulty.toLowerCase()] || "intermediate",
      competency,
      question: questionText,
      lookingFor: "",
      pointsToCover: [],
      expectedKeywords: rawKeywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
    });
  }

  return questions;
}
