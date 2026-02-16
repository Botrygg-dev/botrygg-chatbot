# Botrygg kundtjänst-chatbot

En Next.js-baserad chatbot för kundtjänst på hemsidan.

## Funktioner
- Svarar på frågor utifrån `data/faq.json`.
- Läser importerade PDF/Word-dokument (konverterade till text i `data/knowledge/`).
- Tränas på webbplatsinnehåll från `www.botrygg.se` via sitemap-crawl till `data/knowledge/site/`.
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
   npm run ingest:docs
   ```
3. Scriptet extraherar text till `data/knowledge/*.txt`.

## Träna boten på hela botrygg.se
Kör crawlern som hämtar URL:er från sitemap och sparar sidtexter lokalt:
```bash
npm run ingest:site
```

Valfritt testläge med begränsning:
```bash
python scripts/ingest_botrygg_site.py --max-pages 20
```

Efter körning finns:
- sidtexter i `data/knowledge/site/*.txt`
- sammanställning i `data/knowledge/site/manifest.json`

## Full ingest
Kör båda importer i en följd:
```bash
npm run ingest
```

Chatbotens API (`/api/chatbot`) hämtar relevanta utdrag från FAQ + dokument + webbplatsmaterial för varje fråga.
