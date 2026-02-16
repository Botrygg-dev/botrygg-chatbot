import fs from "fs";
import path from "path";

const FAQ_PATH = path.resolve(process.cwd(), "data", "faq.json");
const KNOWLEDGE_DIR = path.resolve(process.cwd(), "data", "knowledge");

function normalizeText(value = "") {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value = "") {
  return normalizeText(value).split(" ").filter(Boolean);
}

function scoreByTokenOverlap(query, text) {
  const queryTokens = new Set(tokenize(query));
  const textTokens = new Set(tokenize(text));

  if (!queryTokens.size || !textTokens.size) return 0;

  let overlap = 0;
  queryTokens.forEach((token) => {
    if (textTokens.has(token)) overlap += 1;
  });

  return overlap / Math.sqrt(queryTokens.size * textTokens.size);
}

function splitIntoChunks(text, chunkSize = 700) {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const chunks = [];
  let current = "";

  paragraphs.forEach((paragraph) => {
    if ((current + "\n\n" + paragraph).length > chunkSize && current) {
      chunks.push(current.trim());
      current = paragraph;
      return;
    }

    current = current ? `${current}\n\n${paragraph}` : paragraph;
  });

  if (current) chunks.push(current.trim());

  return chunks;
}

function readFaqEntries() {
  if (!fs.existsSync(FAQ_PATH)) return [];

  const faq = JSON.parse(fs.readFileSync(FAQ_PATH, "utf-8"));

  return faq.map((entry) => ({
    source: `FAQ/${entry.id || entry.topic || "okand"}`,
    topic: entry.topic || "FAQ",
    text: `Fråga: ${entry.question}\nSvar: ${entry.answer}`,
  }));
}

function readDocumentEntries() {
  if (!fs.existsSync(KNOWLEDGE_DIR)) return [];

  const files = fs
    .readdirSync(KNOWLEDGE_DIR)
    .filter((file) => file.endsWith(".txt"));

  return files.flatMap((file) => {
    const fullPath = path.join(KNOWLEDGE_DIR, file);
    const content = fs.readFileSync(fullPath, "utf-8");
    const chunks = splitIntoChunks(content);

    return chunks.map((chunk, index) => ({
      source: `${file}#${index + 1}`,
      topic: "Dokument",
      text: chunk,
    }));
  });
}

export function getKnowledgeBase() {
  return [...readFaqEntries(), ...readDocumentEntries()];
}

export function getTopKnowledge(query, limit = 4) {
  return getKnowledgeBase()
    .map((entry) => ({
      ...entry,
      score: scoreByTokenOverlap(query, entry.text),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
