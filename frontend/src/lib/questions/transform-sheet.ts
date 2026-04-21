const SHEET_ID = "1j132huxYZse9qHrZvE12uZSATu_wyG-hRp5_1zAUpdY";
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=PM_Q`;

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

function parseCSVLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      fields.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  fields.push(current.trim());
  return fields;
}

export async function transformSheet(): Promise<RawQuestion[]> {
  const response = await fetch(CSV_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch sheet: ${response.status}`);
  }

  const csv = await response.text();
  const lines = csv.split("\n").filter((line) => line.trim());

  if (lines.length < 2) return [];

  // Skip header row
  const dataLines = lines.slice(1);

  const questions: RawQuestion[] = [];

  for (const line of dataLines) {
    const cols = parseCSVLine(line);

    // Columns: Question ID, Category, Question, Difficulty, Competency, Expected Keywords, Source
    const rawCategory = (cols[1] || "").toLowerCase().trim();
    const questionText = (cols[2] || "").replace(/^"|"$/g, "").trim();
    const rawDifficulty = (cols[3] || "").toLowerCase().trim();
    const competency = (cols[4] || "").replace(/^"|"$/g, "").trim();
    const rawKeywords = (cols[5] || "").replace(/^"|"$/g, "").trim();

    if (!questionText) continue;

    const category = categoryMap[rawCategory] || "product";
    const difficulty = difficultyMap[rawDifficulty] || "intermediate";
    const expectedKeywords = rawKeywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);

    questions.push({
      category,
      difficulty,
      competency,
      question: questionText,
      lookingFor: "",
      pointsToCover: [],
      expectedKeywords,
    });
  }

  return questions;
}
