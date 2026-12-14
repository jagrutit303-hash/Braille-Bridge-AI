/**
 * Lightweight retrieval helpers for grounded explanations from uploaded study material.
 * Keeps source passages intact so the tutor can explain only what the document supports.
 */
export type RetrievedStudyPassage = {
  text: string;
  score: number;
  section: number;
};

const RAG_STOP_WORDS = new Set([
  "what", "when", "where", "which", "who", "whom", "whose", "why", "how", "is", "are", "was", "were",
  "be", "been", "being", "do", "does", "did", "the", "an", "a", "in", "on", "at", "to", "of", "for",
  "with", "by", "from", "about", "into", "define", "explain", "describe", "tell", "me", "please", "can",
  "you", "give", "mean", "meaning", "understand", "notes", "document", "uploaded", "file", "pdf", "text",
  "this", "that", "these", "those", "there", "it", "its", "concept",
]);

function normalizeForRetrieval(value: string): string {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}+#.-]/gu, " ").replace(/\s+/g, " ").trim();
}

export function splitStudyTextIntoChunks(source: string, maxChars = 1100, overlap = 160): string[] {
  const text = (source || "").replace(/\r/g, "").trim();
  if (!text) return [];
  const paragraphs = text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  const flush = () => {
    if (current.trim()) chunks.push(current.trim());
    current = "";
  };

  for (const paragraph of (paragraphs.length ? paragraphs : [text])) {
    if (paragraph.length <= maxChars) {
      if (current && current.length + paragraph.length + 2 > maxChars) flush();
      current = current ? current + "\n\n" + paragraph : paragraph;
      continue;
    }

    flush();
    let start = 0;
    while (start < paragraph.length) {
      let end = Math.min(start + maxChars, paragraph.length);
      if (end < paragraph.length) {
        const sentenceBoundary = Math.max(
          paragraph.lastIndexOf(". ", end),
          paragraph.lastIndexOf("? ", end),
          paragraph.lastIndexOf("! ", end),
          paragraph.lastIndexOf("\n", end)
        );
        if (sentenceBoundary > start + Math.floor(maxChars * 0.55)) end = sentenceBoundary + 1;
      }
      chunks.push(paragraph.slice(start, end).trim());
      if (end >= paragraph.length) break;
      start = Math.max(start + 1, end - overlap);
    }
  }
  flush();
  return chunks;
}

export function retrieveStudyPassages(query: string, source: string, limit = 4): RetrievedStudyPassage[] {
  const normalizedQuery = normalizeForRetrieval(query);
  const terms = normalizedQuery.split(" ").filter((term) => term.length > 1 && !RAG_STOP_WORDS.has(term));
  if (!terms.length) return [];

  return splitStudyTextIntoChunks(source).map((text, section) => {
    const normalizedChunk = normalizeForRetrieval(text);
    let score = 0;
    let matchedTerms = 0;
    for (const term of terms) {
      const occurrences = normalizedChunk.split(term).length - 1;
      if (occurrences > 0) {
        matchedTerms++;
        score += Math.min(occurrences, 3) * (term.length >= 6 ? 2 : 1);
      }
    }
    if (normalizedQuery.length > 3 && normalizedChunk.includes(normalizedQuery)) score += 8;
    score += (matchedTerms / terms.length) * 3;
    return { text, score, section: section + 1 };
  }).filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.section - b.section)
    .slice(0, Math.max(1, Math.min(limit, 8)));
}

export function formatRetrievedConceptFallback(
  concept: string,
  filename: string,
  passages: RetrievedStudyPassage[]
): string {
  const title = concept.trim() || "this concept";
  if (!passages.length) {
    return 'I could not find "' + title + '" in the extracted text from ' + filename + '. Check the spelling or try a term from the PDF heading.';
  }
  const lines = passages.slice(0, 3).map((passage, index) =>
    (index + 1) + ". " + passage.text.replace(/\s+/g, " ").trim()
  );
  return [
    "Let’s break down " + title + ".",
    "",
    "Key idea from your PDF",
    "The passages below are the closest matches I found in " + filename + ".",
    "",
    "What the document says",
    ...lines,
    "",
    "Quick recap",
    "These points are retrieved from your uploaded material. The free AI explanation model is unavailable right now, so I’m showing the relevant evidence rather than guessing at an explanation.",
  ].join("\n");
}
