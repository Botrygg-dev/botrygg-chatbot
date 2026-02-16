import fs from "fs";
import path from "path";
import OpenAI from "openai";
import { getTopKnowledge } from "../../lib/knowledgeBase";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const logFilePath = path.resolve(process.cwd(), "public", "chat-log.json");

function buildContextBlock(entries) {
  if (!entries.length) return "Ingen relevant intern kunskap hittades.";

  return entries
    .map(
      (entry, index) =>
        `Källa ${index + 1} (${entry.source}, ämne: ${entry.topic}):\n${entry.text}`
    )
    .join("\n\n");
}

function appendLog(question, answer, topic) {
  const history = fs.existsSync(logFilePath)
    ? JSON.parse(fs.readFileSync(logFilePath, "utf-8"))
    : [];

  history.push({
    question,
    answer,
    topic,
    timestamp: new Date().toISOString(),
  });

  fs.writeFileSync(logFilePath, JSON.stringify(history, null, 2));
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();

  const { message } = req.body;

  if (!message?.trim()) {
    return res.status(400).json({ message: "Tom fråga" });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({ message: "OPENAI_API_KEY saknas" });
  }

  const relevantKnowledge = getTopKnowledge(message, 4);
  const contextBlock = buildContextBlock(relevantKnowledge);
  const guessedTopic = relevantKnowledge[0]?.topic || "Okänt";

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "Du är en svensk kundtjänstassistent för Botrygg. Svara kort, tydligt och serviceinriktat. Basera svaret på intern kunskap från FAQ, dokument och innehåll hämtat från botrygg.se när sådan finns. Om frågan gäller fel i lägenhet ska du ge steg-för-steg-felsökning som hyresgästen kan prova själv innan felanmälan. Om underlag saknas, var transparent och be kunden kontakta kundtjänst.",
        },
        {
          role: "system",
          content: `Intern kunskap:\n${contextBlock}`,
        },
        { role: "user", content: message },
      ],
      max_tokens: 500,
      temperature: 0.4,
    });

    const reply =
      response.choices?.[0]?.message?.content?.trim() ||
      "Jag kunde tyvärr inte hitta något svar just nu.";

    appendLog(message, reply, guessedTopic);

    return res.status(200).json({
      reply,
      contextSources: relevantKnowledge.map((item) => item.source),
    });
  } catch (error) {
    return res.status(500).json({ message: "API-fel" });
  }
}
