// Vercel Serverless Function for Multilingual Translation
const SUPPORTED_LANGUAGES = new Set(["en", "hi", "kn", "ta", "bn"]);
const MAX_INPUT_CODE_POINTS = 12000;
const CHUNK_CODE_POINTS = 350;

function languageCode(value: unknown, fallback: string): string | null {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value !== "string" || value.length > 20) return null;
  const code = value.split("-")[0].toLowerCase();
  return SUPPORTED_LANGUAGES.has(code) ? code : null;
}

function splitIntoSafeChunks(value: string): string[] {
  const points = Array.from(value);
  const chunks: string[] = [];
  for (let i = 0; i < points.length; i += CHUNK_CODE_POINTS) {
    chunks.push(points.slice(i, i + CHUNK_CODE_POINTS).join(""));
  }
  return chunks;
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  if (typeof body.text !== "string" || !body.text.trim()) {
    return res.status(400).json({ error: "Missing text to translate" });
  }

  const cleanText = body.text.trim();
  const codePointLength = Array.from(cleanText).length;
  if (codePointLength > MAX_INPUT_CODE_POINTS) {
    return res.status(413).json({ error: "Text is too long. Please translate up to 12,000 characters at a time." });
  }

  const targetShort = languageCode(body.targetLang, "en");
  const sourceShort = languageCode(body.sourceLang, "en");
  if (!targetShort || !sourceShort) {
    return res.status(400).json({ error: "Unsupported language. Choose English, Hindi, Kannada, Tamil, or Bengali." });
  }

  if (targetShort === sourceShort) {
    return res.status(200).json({ translatedText: cleanText, translated: false, targetLang: body.targetLang || targetShort });
  }

  try {
    // Array.from keeps Indic characters and emoji code points intact across chunk boundaries.
    const chunks = splitIntoSafeChunks(cleanText);
    const translatedChunks: string[] = [];
    for (const chunk of chunks) {
      const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceShort)}&tl=${encodeURIComponent(targetShort)}&dt=t&q=${encodeURIComponent(chunk)}`;
      const response = await fetch(gtxUrl);
      if (!response.ok) {
        return res.status(502).json({ error: "The free translation service is temporarily unavailable. Please try again." });
      }
      const json: any = await response.json();
      const translatedPart = Array.isArray(json?.[0])
        ? json[0].map((item: any) => (Array.isArray(item) ? item[0] : "")).join("")
        : "";
      if (!translatedPart) {
        return res.status(502).json({ error: "The translation service returned no text. Please try again." });
      }
      translatedChunks.push(translatedPart);
    }

    return res.status(200).json({ translatedText: translatedChunks.join(""), translated: true, targetLang: body.targetLang || targetShort });
  } catch {
    return res.status(502).json({ error: "Translation failed because the free translation service could not be reached." });
  }
}
