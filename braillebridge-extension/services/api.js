export const DEFAULT_BACKEND_URL = "http://localhost:3000";

export const DEFAULT_SETTINGS = {
  backendUrl: DEFAULT_BACKEND_URL,
  speechLang: "auto",
  speechSpeed: 1.0,
  brailleTable: "en-ueb-g1",
  highContrast: false,
  readingMode: false,
  textSpacing: false,
  fontScale: 100,
  cvdMode: "standard",
  popupHighContrast: false,
};

function normalizeBaseUrl(url) {
  const clean = String(url || DEFAULT_BACKEND_URL).trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(clean) ? clean : DEFAULT_BACKEND_URL;
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function localSimplifyFallback(rawText) {
  const map = [
    [/\butilize\b/gi, "use"],
    [/\bfacilitate\b/gi, "help"],
    [/\bsubsequently\b/gi, "next"],
    [/\bconsequently\b/gi, "so"],
    [/\bapproximately\b/gi, "about"],
    [/\bdemonstrate\b/gi, "show"],
    [/\bin order to\b/gi, "to"],
    [/\bprior to\b/gi, "before"],
  ];
  let out = String(rawText || "").replace(/\s+/g, " ").trim();
  for (const [re, rep] of map) out = out.replace(re, rep);
  const sentences = out.split(/(?<=[.!?।॥])\s+|;\s+/).filter(Boolean);
  return sentences.slice(0, 6).map((s) => `• ${s.trim()}`).join("\n");
}

function localSummarizeFallback(rawText) {
  const sentences = String(rawText || "")
    .split(/(?<=[.!?।॥])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25);
  if (sentences.length === 0) {
    return String(rawText || "").trim().slice(0, 350);
  }
  const picked = [];
  const step = Math.max(1, Math.floor(sentences.length / 4));
  for (let i = 0; i < sentences.length && picked.length < 4; i += step) {
    picked.push(`• ${sentences[i]}`);
  }
  return picked.join("\n");
}

function localExplainFallback(concept, context) {
  const cleanConcept = String(concept || "").trim();
  const units = String(context || "")
    .split(/(?<=[.!?।॥])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 15);
  const terms = cleanConcept
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  const matched = units.filter((u) => {
    const low = u.toLowerCase();
    return terms.some((t) => low.includes(t));
  });
  if (matched.length > 0) {
    return `From the current page:\n${matched.slice(0, 3).join(" ")}`;
  }
  return `Key focus: "${cleanConcept.slice(0, 120)}". Start the BrailleBridge AI backend for multilingual AI explanation.`;
}

export async function checkBackendHealth(baseUrl) {
  const root = normalizeBaseUrl(baseUrl);
  try {
    const data = await fetchJsonWithTimeout(`${root}/api/health`, { method: "GET" }, 3500);
    return { connected: Boolean(data?.ok), ...data };
  } catch (err) {
    return { connected: false, error: err?.message || "Backend unreachable" };
  }
}

export async function translateTextViaBackend(baseUrl, text, targetLang, sourceLang = "auto") {
  const root = normalizeBaseUrl(baseUrl);
  const data = await fetchJsonWithTimeout(`${root}/api/translate`, {
    method: "POST",
    body: JSON.stringify({ text, targetLang, sourceLang }),
  });
  return data?.translatedText || text;
}

export async function simplifyText(baseUrl, text, targetLanguage = "en-US") {
  const root = normalizeBaseUrl(baseUrl);
  try {
    const data = await fetchJsonWithTimeout(`${root}/api/extension/simplify`, {
      method: "POST",
      body: JSON.stringify({ text, targetLanguage }),
    });
    return {
      text: data.simplified || "",
      provider: data.provider || "backend",
      isAiGenerated: Boolean(data.isAiGenerated),
      language: data.language || targetLanguage,
      offlineFallback: false,
    };
  } catch (err) {
    return {
      text: localSimplifyFallback(text),
      provider: "extension-offline-fallback",
      isAiGenerated: false,
      language: targetLanguage,
      offlineFallback: true,
      warning: err?.message || "Backend unavailable",
    };
  }
}

export async function explainSelectedText(baseUrl, selectionText, pageContext, targetLanguage = "en-US") {
  const root = normalizeBaseUrl(baseUrl);
  try {
    const data = await fetchJsonWithTimeout(`${root}/api/study/explain`, {
      method: "POST",
      body: JSON.stringify({
        concept: selectionText.slice(0, 300),
        context: (pageContext || selectionText).slice(0, 6000),
        targetLanguage,
      }),
    });
    return {
      text: data.explanation || "",
      provider: data.provider || "backend",
      isAiGenerated: Boolean(data.isAiGenerated),
      language: data.language || targetLanguage,
      offlineFallback: false,
    };
  } catch (err) {
    return {
      text: localExplainFallback(selectionText, pageContext),
      provider: "extension-offline-fallback",
      isAiGenerated: false,
      language: targetLanguage,
      offlineFallback: true,
      warning: err?.message || "Backend unavailable",
    };
  }
}

export async function summarizePageContent(baseUrl, text, title = "", targetLanguage = "en-US") {
  const root = normalizeBaseUrl(baseUrl);
  try {
    const data = await fetchJsonWithTimeout(`${root}/api/extension/summarize`, {
      method: "POST",
      body: JSON.stringify({ text, title, targetLanguage }),
    });
    return {
      text: data.summary || "",
      originalWords: data.originalWords || 0,
      summaryWords: data.summaryWords || 0,
      provider: data.provider || "backend",
      isAiGenerated: Boolean(data.isAiGenerated),
      language: data.language || targetLanguage,
      offlineFallback: false,
    };
  } catch (err) {
    const summary = localSummarizeFallback(text);
    return {
      text: summary,
      originalWords: String(text || "").trim().split(/\s+/).filter(Boolean).length,
      summaryWords: summary.split(/\s+/).filter(Boolean).length,
      provider: "extension-offline-fallback",
      isAiGenerated: false,
      language: targetLanguage,
      offlineFallback: true,
      warning: err?.message || "Backend unavailable",
    };
  }
}

export async function fetchBackendPreferences(baseUrl) {
  const root = normalizeBaseUrl(baseUrl);
  const data = await fetchJsonWithTimeout(`${root}/api/supabase/preferences`, { method: "GET" }, 4000);
  return data?.preferences || null;
}

export async function syncPreferencesToBackend(baseUrl, prefs) {
  const root = normalizeBaseUrl(baseUrl);
  return await fetchJsonWithTimeout(`${root}/api/supabase/preferences`, {
    method: "POST",
    body: JSON.stringify(prefs),
  }, 4000);
}

export async function saveClipToBackendNotes(baseUrl, title, content) {
  const root = normalizeBaseUrl(baseUrl);
  const cleanTitle = String(title || "Webpage Clip").slice(0, 120);
  const cleanContent = String(content || "").trim();
  return await fetchJsonWithTimeout(`${root}/api/supabase/notes`, {
    method: "POST",
    body: JSON.stringify({
      id: `ext-note-${Date.now()}`,
      title: cleanTitle,
      filename: `${cleanTitle.replace(/[^\w.-]+/g, "_") || "webpage_clip"}.txt`,
      content: cleanContent,
      summary: cleanContent.slice(0, 300),
      takeaways: [],
      wordCount: cleanContent ? cleanContent.split(/\s+/).length : 0,
    }),
  });
}
