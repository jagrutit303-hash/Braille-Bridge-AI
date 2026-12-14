/**
 * Lightweight multilingual retrieval helpers for grounded explanations from uploaded study material.
 * Supports English, Hindi, Kannada, Tamil, and Bengali without changing extracted source text.
 */
export type RetrievedStudyPassage = {
  text: string;
  score: number;
  section: number;
};

const RAG_STOP_WORDS = new Set([
  // English
  "what", "when", "where", "which", "who", "whom", "whose", "why", "how", "is", "are", "was", "were",
  "be", "been", "being", "do", "does", "did", "the", "an", "a", "in", "on", "at", "to", "of", "for",
  "with", "by", "from", "about", "into", "define", "explain", "describe", "tell", "me", "please", "can",
  "you", "give", "mean", "meaning", "understand", "notes", "document", "uploaded", "file", "pdf", "text",
  "this", "that", "these", "those", "there", "it", "its", "concept",
  // Hindi
  "क्या", "कैसे", "कब", "कहाँ", "कौन", "क्यों", "है", "हैं", "था", "थे", "थी", "में", "पर", "से",
  "को", "का", "की", "के", "और", "या", "एक", "यह", "वह", "इस", "उस", "बारे", "बताइए", "बताओ",
  "समझाइए", "समझाओ", "कृपया", "मुझे", "लिए",
  // Kannada
  "ಏನು", "ಹೇಗೆ", "ಯಾವಾಗ", "ಎಲ್ಲಿ", "ಯಾರು", "ಏಕೆ", "ಇದು", "ಅದು", "ಇಲ್ಲಿ", "ಅಲ್ಲಿ", "ಮತ್ತು",
  "ಅಥವಾ", "ಒಂದು", "ಈ", "ಆ", "ಗೆ", "ನಲ್ಲಿ", "ಬಗ್ಗೆ", "ಹೇಳಿ", "ಹೇಳಿರಿ", "ತಿಳಿಸಿ", "ವಿವರಿಸಿ",
  "ನನಗೆ", "ದಯವಿಟ್ಟು", "ಮಾಡಿ", "ಇದೆ", "ಇವೆ",
  // Tamil
  "என்ன", "எப்படி", "எப்போது", "எங்கே", "யார்", "ஏன்", "இது", "அது", "மற்றும்", "அல்லது",
  "ஒரு", "இந்த", "அந்த", "பற்றி", "சொல்லுங்கள்", "விளக்குங்கள்", "எனக்கு", "தயவுசெய்து",
  // Bengali
  "কি", "কীভাবে", "কখন", "কোথায়", "কে", "কেন", "হয়", "হয়েছে", "এবং", "অথবা", "একটি",
  "এই", "ওই", "এটা", "সেটা", "সম্পর্কে", "বলুন", "ব্যাখ্যা", "আমাকে", "দয়া", "করে",
]);

const INDIC_SUFFIXES = [
  // Kannada
  "ಗಳಿಂದ", "ಗಳಿಗೆ", "ವನ್ನು", "ದಲ್ಲಿ", "ದಿಂದ", "ಗಳ", "ಗಳು", "ಕ್ಕೆ", "ವನ್ನು", "ವು", "ದ", "ಯ", "ಗೆ", "ಲಿ", "ನ",
  // Hindi
  "ाओं", "ि", "ियों", "ों", "ें", "ा", "ी", "े", "का", "की", "के", "में", "से",
  // Tamil
  "ங்களுக்கு", "ங்களின்", "களில்", "த்தை", "னால்", "இன்", "கள்", "க்கு", "யை", "யின்", "ஐ", "இல்", "உம்",
  // Bengali
  "গুলো", "গুলির", "গুলোর", "দের", "কে", "তে", "য়", "ের", "রা", "টি", "টি",
];

function normalizeForRetrieval(value: string): string {
  return value.toLocaleLowerCase().normalize("NFC")
    .replace(/[^\p{L}\p{N}+#.-]/gu, " ")
    .replace(/\s+/g, " ").trim();
}

function retrievalTokens(value: string): string[] {
  return normalizeForRetrieval(value).split(" ")
    .filter((token) => Array.from(token).length > 1 && !RAG_STOP_WORDS.has(token))
    .map((token) => {
      const suffix = INDIC_SUFFIXES.find((ending) =>
        token.endsWith(ending) && Array.from(token).length - Array.from(ending).length >= 2
      );
      return suffix ? token.slice(0, -suffix.length) : token;
    })
    .filter((token) => Array.from(token).length > 1);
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
          paragraph.lastIndexOf("\n", end),
          paragraph.lastIndexOf("।", end),
          paragraph.lastIndexOf("。", end),
          paragraph.lastIndexOf("!", end)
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
  const terms = retrievalTokens(query);
  if (!terms.length) return [];

  return splitStudyTextIntoChunks(source).map((text, section) => {
    const chunkTokens = retrievalTokens(text);
    const tokenCounts = new Map<string, number>();
    for (const token of chunkTokens) tokenCounts.set(token, (tokenCounts.get(token) || 0) + 1);

    let score = 0;
    let matchedTerms = 0;
    for (const term of new Set(terms)) {
      // Exact stem match first. For inflected Indic forms, allow a conservative
      // same-script prefix match so query "ಅಧ್ಯಯನದ" can match source "ಅಧ್ಯಯನವು".
      let occurrences = tokenCounts.get(term) || 0;
      if (!occurrences && Array.from(term).length >= 3) {
        for (const [candidate, count] of tokenCounts.entries()) {
          const shared = Array.from(term).findIndex((char, index) => char !== Array.from(candidate)[index]);
          const commonLength = shared === -1 ? Math.min(Array.from(term).length, Array.from(candidate).length) : shared;
          if (commonLength >= Math.min(4, Math.min(Array.from(term).length, Array.from(candidate).length)) &&
              (term.startsWith(candidate) || candidate.startsWith(term))) {
            occurrences += count;
          }
        }
      }
      if (occurrences > 0) {
        matchedTerms++;
        score += Math.min(occurrences, 3) * (Array.from(term).length >= 5 ? 2 : 1);
      }
    }
    const normalizedQuery = normalizeForRetrieval(query);
    const normalizedChunk = normalizeForRetrieval(text);
    if (normalizedQuery.length > 3 && normalizedChunk.includes(normalizedQuery)) score += 8;
    score += (matchedTerms / new Set(terms).size) * 3;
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
