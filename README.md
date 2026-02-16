# Botrygg kundtjänst-chatbot

En Next.js-baserad chatbot för kundtjänst på hemsidan.

## Funktioner
- Svarar på frågor utifrån `data/faq.json`.
- Läser importerade PDF/Word-dokument (konverterade till text i `data/knowledge/`).
- Ger steg-för-steg-felsökning för vanliga hyresgästproblem innan felanmälan.
- Loggar frågor/svar till `public/chat-log.json` för uppföljning i admin-vyn (`/admin`).

## Kom igång
1. Installera beroenden:
   ```bash
   npm install
   ```
2. Kopiera miljövariabler:
   ```bash
   cp .env.local.example .env.local
   ```
3. Sätt `OPENAI_API_KEY` i `.env.local`.
4. Starta utvecklingsserver:
   ```bash
   npm run dev
   ```

## Träna boten med FAQ
Redigera `data/faq.json` och lägg till frågor/svar i formatet:
```json
{
  "id": "unik-id",
  "topic": "Ämne",
  "question": "Fråga",
  "answer": "Svar"
}
```

## Importera Word/PDF
1. Lägg dokument i `data/source-docs/` (`.pdf`, `.docx` eller `.txt`).
2. Kör import:
   ```bash
   npm run ingest
   ```
3. Scriptet extraherar text till `data/knowledge/*.txt`.

Chatbotens API (`/api/chatbot`) hämtar relevanta utdrag från FAQ + importerad kunskap för varje fråga.
