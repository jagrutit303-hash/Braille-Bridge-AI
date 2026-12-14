// Vercel Serverless Function for Multilingual Translation
export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { text, targetLang, sourceLang = "en" } = req.body || {};
    if (!text || !text.trim()) {
      return res.status(400).json({ error: "Missing text to translate" });
    }

    const targetShort = (targetLang || "en").split("-")[0].toLowerCase();
    const sourceShort = (sourceLang || "en").split("-")[0].toLowerCase();

    if (targetShort === sourceShort) {
      return res.json({ translatedText: text, targetLang });
    }

    if (!["en", "hi", "kn", "ta", "bn"].includes(targetShort) || !["en", "hi", "kn", "ta", "bn"].includes(sourceShort)) {
      return res.status(400).json({ error: "Unsupported language" });
    }

    // Split long responses so the public free endpoint does not silently truncate them.
    const chunks: string[] = [];
    for (let i = 0; i < text.trim().length; i += 350) chunks.push(text.trim().slice(i, i + 350));
    const translatedChunks: string[] = [];
    for (const chunk of chunks) {
      const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceShort)}&tl=${encodeURIComponent(targetShort)}&dt=t&q=${encodeURIComponent(chunk)}`;
      const response = await fetch(gtxUrl);
      if (!response.ok) throw new Error(`Free translation endpoint HTTP ${response.status}`);
      const json: any = await response.json();
      const translatedPart = Array.isArray(json?.[0])
        ? json[0].map((item: any) => (Array.isArray(item) ? item[0] : "")).join("")
        : "";
      if (!translatedPart) throw new Error("Translation returned no text");
      translatedChunks.push(translatedPart);
    }

    return res.json({ translatedText: translatedChunks.join(""), translated: true, targetLang });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Translation failed" });
  }
}

