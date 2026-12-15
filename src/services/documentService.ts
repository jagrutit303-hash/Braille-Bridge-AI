/**
 * Document extraction, OCR fallback, date/deadline detection, and summarization service.
 * Handles plain text (.txt, .md, .csv), images (.png, .jpg, .jpeg, .webp via OCR),
 * digital PDFs via local pdfjs-dist worker + server fallback, and scanned PDFs via Tesseract OCR.
 */

import * as pdfjsLib from "pdfjs-dist";

// Serve worker from local Express server rather than external CDN
if (typeof window !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
}

export interface ExtractionResult {
  success: boolean;
  text: string;
  pageCount: number;
  wordCount: number;
  charCount: number;
  method: string;
  filename: string;
  warning?: string;
  error?: string;
}

export interface DateCandidate {
  date: string;
  context: string;
  startPos: number;
  isDeadlinePriority: boolean;
  priorityScore: number;
}

export interface SampleDocument {
  id: string;
  title: string;
  description: string;
  content: string;
}

export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: "grant-notice",
    title: "Accessibility Technology Grant RFP",
    description: "Federal assistive technology solicitation notice with application deadlines.",
    content: `NATIONAL INCLUSIVE ACCESS FOUNDATION
Grant Opportunity: Assistive Media & Braille Technology Initiative (FY 2026-2027)

1. Program Overview
The National Inclusive Access Foundation announces competitive funding for assistive technology tools supporting visually impaired scholars, students, and professionals. Priority consideration is given to open-source software, standards-based UEB conversion, and offline-first screen reader workflows.

2. Important Deadlines and Schedules
- Letter of Intent submission date: November 15, 2026 by 5:00 PM EST.
- Technical webinar and applicant Q&A: December 05, 2026 at 2:00 PM EST.
- Full proposal deadline: January 20, 2027. Late submissions will not be reviewed.
- Final grant award decisions will be announced before March 15, 2027.
- Project performance period commences on May 01, 2027 and expires on April 30, 2029.

3. Mandatory Requirements
All funded projects must conform to WCAG 2.1 Level AA accessibility criteria. No proprietary API dependencies are permitted without explicit waiver approval by December 10, 2026. Applicants must submit quarterly telemetry reports demonstrating user independence gains.`,
  },
  {
    id: "syllabus",
    title: "University Course Syllabus (CS 410)",
    description: "Inclusive design and tactile computing course calendar with milestone dates.",
    content: `DEPARTMENT OF COMPUTER SCIENCE — SPRING 2027
CS 410: Accessible User Interfaces & Tactile Computing
Instructor: Dr. Maya Henderson | Office Hours: Tue/Thu 14:00-16:00

Course Description:
This seminar explores human-computer interaction for low-vision and blind users. We examine refreshable Braille hardware, auditory feedback, and universal design.

Semester Schedule & Due Dates:
- Assignment 1 (Web Speech API integration) is due by February 14, 2027.
- Midterm Project Proposal submission deadline: March 12, 2027 at 23:59.
- Spring Recess starts March 22, 2027 and ends March 28, 2027.
- Peer Review Milestone must be completed before April 16, 2027.
- Final Tactile Interface Prototype cutoff date is May 05, 2027. No extensions will be granted after May 08, 2027.`,
  },
  {
    id: "braille-guide",
    title: "Unified English Braille Quick Reference",
    description: "Guidelines on Grade 1 uncontracted vs Grade 2 contracted Braille.",
    content: `UNIFIED ENGLISH BRAILLE (UEB) — QUICK REFERENCE GUIDE
Published by the International Council on English Braille (ICEB).

Unified English Braille is designed to be unambiguous across literary, scientific, and technical texts. 
Grade 1 Braille represents text letter-by-letter, prefixing capitalized words with dot 6 (⠠) and numbers with the number sign (⠼). 
Grade 2 Braille incorporates 189 contractions, shortforms, and abbreviations to increase reading speed and reduce document bulk.

Physical Embossing & Display Notes:
Standard Braille cells measure approximately 6.5 mm high and 4.0 mm wide, with a dot base diameter of 1.4 mm. Displayed Unicode Braille characters (U+2800 to U+28FF) provide a visual layout representation for sighted transcribers and learners, but physical tactile reading requires an electromechanical refreshable Braille display or physical embossing.`,
  },
];

const DATE_PATTERNS = [
  /\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/g,
  /\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g,
  /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\b/gi,
  /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December),?\s+\d{4}\b/gi,
  /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?\s+\d{1,2},?\s+\d{4}\b/gi,
  /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?,?\s+\d{4}\b/gi,
];

const DEADLINE_KEYWORDS = /\b(deadline|due date|due by|submit by|by|before|no later than|expires?|expiry|closing date|last date|submission date|end date|cutoff|cut-off)\b/i;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Extract text from a local File (text, markdown, csv, image, or PDF)
 */
export async function extractDocumentFile(
  file: File,
  onProgress?: (statusMsg: string) => void
): Promise<ExtractionResult> {
  const filename = file.name;
  const ext = filename.split(".").pop()?.toLowerCase() || "";

  if (ext === "pdf") {
    return extractPdfFile(file, onProgress);
  }

  if (["png", "jpg", "jpeg", "webp", "bmp"].includes(ext)) {
    return extractImageViaOcr(file, onProgress);
  }

  if (["txt", "md", "csv", "json", "log", "rst"].includes(ext) || ext === "") {
    try {
      const text = await file.text();
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      return {
        success: words > 0,
        text,
        pageCount: 1,
        wordCount: words,
        charCount: text.length,
        method: "Plain text decoder",
        filename,
        error: words === 0 ? "The uploaded file appears to be empty." : undefined,
      };
    } catch (err: any) {
      return {
        success: false,
        text: "",
        pageCount: 0,
        wordCount: 0,
        charCount: 0,
        method: "text",
        filename,
        error: `Could not read text file: ${err?.message || "Unknown error"}`,
      };
    }
  }

  return {
    success: false,
    text: "",
    pageCount: 0,
    wordCount: 0,
    charCount: 0,
    method: "none",
    filename,
    error: `Unsupported file format '.${ext}'. Supported formats: .pdf, .txt, .md, .csv, .png, .jpg`,
  };
}

/**
 * Heuristic score to pick the clearest OCR pass (prefers readable alphanumeric/Indic words over noise)
 */
export function scoreOcrCandidate(text: string): number {
  const words = (text || "").match(/[A-Za-z0-9\u0900-\u0DFF]{2,}/g) || [];
  const junk = (text || "").match(/[~`|\\^_{}\uE000-\uF8FF\uFFFD\u{F0000}-\u{10FFFF}]/gu) || [];
  return words.length * 4 - junk.length * 2;
}

/**
 * Strip unmapped Private Use Area (PUA) tofu glyphs and normalize line spacing
 */
export function sanitizeExtractedText(text: string): string {
  if (!text) return "";
  return text
    .replace(/[\uE000-\uF8FF\uFFFD\u{F0000}-\u{10FFFF}]/gu, "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]{2,}/g, " ").trim())
    .filter((line, idx, arr) => line.length > 0 || (idx > 0 && idx < arr.length - 1 && arr[idx - 1].length > 0))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function analyzePdfTextQuality(rawText: string): {
  isCorrupted: boolean;
  corruptedCount: number;
  validChars: number;
} {
  const corruptedCount = (rawText.match(/[\uE000-\uF8FF\uFFFD\u{F0000}-\u{10FFFF}]/gu) || []).length;
  const validChars = (rawText.match(/[A-Za-z0-9\u0900-\u0DFF]/g) || []).length;
  const total = corruptedCount + validChars;
  const isCorrupted =
    corruptedCount >= 4 || (total > 0 && corruptedCount / total > 0.05);
  return { isCorrupted, corruptedCount, validChars };
}

function detectOcrLanguageHint(partialText: string, filename: string): string {
  if (/[\u0C80-\u0CFF]/.test(partialText) || /kannada|\bkan\b/i.test(filename)) {
    return "eng+kan";
  }
  if (/[\u0900-\u097F]/.test(partialText) || /hindi|devanagari|\bhin\b/i.test(filename)) {
    return "eng+hin";
  }
  if (/[\u0B80-\u0BFF]/.test(partialText) || /tamil|\btam\b/i.test(filename)) {
    return "eng+tam";
  }
  if (/[\u0980-\u09FF]/.test(partialText) || /bengali|bangla|\bben\b/i.test(filename)) {
    return "eng+ben";
  }
  return "eng";
}

const NO_LEADING_SPACE_RE =
  /^[\u0900-\u0903\u093A-\u094F\u0962-\u0963\u0981-\u0983\u09BC-\u09CD\u09E2-\u09E3\u0B82-\u0B83\u0BBE-\u0BCD\u0C81-\u0C83\u0CBC-\u0CCD\u0CE2-\u0CE3.,;:!?)\]}]/;

/**
 * Reconstruct clean, visually aligned lines and paragraphs from PDF.js text items
 * using actual (x, y) coordinates instead of splitting words on raw item boundaries.
 */
export function extractAlignedTextFromPdfItems(items: any[]): string {
  type PositionedRun = {
    str: string;
    x: number;
    y: number;
    width: number;
    fontSize: number;
  };

  const runs: PositionedRun[] = [];
  for (const item of items || []) {
    if (!item || typeof item.str !== "string" || item.str.length === 0) continue;
    const transform = Array.isArray(item.transform) ? item.transform : [12, 0, 0, 12, 0, 0];
    const fontSize = Math.max(8, Math.abs(transform[3] || item.height || 12));
    runs.push({
      str: item.str,
      x: Number(transform[4] || 0),
      y: Number(transform[5] || 0),
      width: Number(item.width || 0),
      fontSize,
    });
  }

  if (runs.length === 0) return "";

  // Sort top-to-bottom (PDF y decreases downward), then left-to-right
  runs.sort((a, b) => {
    const tol = Math.max(3, Math.min(a.fontSize, b.fontSize) * 0.45);
    if (Math.abs(a.y - b.y) > tol) return b.y - a.y;
    return a.x - b.x;
  });

  // Group into visual lines
  const lines: Array<{ y: number; fontSize: number; items: PositionedRun[] }> = [];
  for (const run of runs) {
    const lastLine = lines[lines.length - 1];
    const tol = lastLine ? Math.max(3, Math.min(lastLine.fontSize, run.fontSize) * 0.45) : 4;
    if (lastLine && Math.abs(run.y - lastLine.y) <= tol) {
      lastLine.items.push(run);
    } else {
      lines.push({ y: run.y, fontSize: run.fontSize, items: [run] });
    }
  }

  const outputChunks: string[] = [];
  let prevLineY: number | null = null;
  let prevLineFontSize = 12;

  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
    let lineText = "";
    let prevRun: PositionedRun | null = null;

    for (const run of line.items) {
      if (!prevRun) {
        lineText += run.str;
      } else {
        const estimatedWidth =
          prevRun.width > 0 ? prevRun.width : prevRun.str.length * prevRun.fontSize * 0.45;
        const gap = run.x - (prevRun.x + estimatedWidth);
        const spaceThreshold = Math.max(1.5, Math.min(prevRun.fontSize, run.fontSize) * 0.16);
        const alreadyHasSpace = /\s$/.test(lineText) || /^\s/.test(run.str);
        if (!alreadyHasSpace && !NO_LEADING_SPACE_RE.test(run.str) && gap > spaceThreshold) {
          lineText += " ";
        }
        lineText += run.str;
      }
      prevRun = run;
    }

    const cleanedLine = lineText.replace(/[ \t]{2,}/g, " ").trim();
    if (!cleanedLine) continue;

    if (prevLineY !== null) {
      const yGap = prevLineY - line.y;
      const paragraphGap = Math.max(18, prevLineFontSize * 1.85);
      outputChunks.push(yGap > paragraphGap ? "\n\n" : "\n");
    }
    outputChunks.push(cleanedLine);
    prevLineY = line.y;
    prevLineFontSize = line.fontSize;
  }

  return outputChunks.join("").trim();
}

/**
 * Preprocess canvas for handwritten / faint pen-on-paper PDFs & photos:
 * stretches tonal range, enhances ink strokes while keeping soft edges for LSTM OCR.
 */
function createHandwritingEnhancedCanvas(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const enhanced = document.createElement("canvas");
  enhanced.width = sourceCanvas.width;
  enhanced.height = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext("2d");
  const dstCtx = enhanced.getContext("2d");
  if (!srcCtx || !dstCtx) return sourceCanvas;

  const imgData = srcCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
  const data = imgData.data;
  const totalPixels = sourceCanvas.width * sourceCanvas.height;
  const gray = new Uint8Array(totalPixels);

  let minLum = 255;
  let maxLum = 0;
  let lumSum = 0;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    gray[p] = lum;
    if (lum < minLum) minLum = lum;
    if (lum > maxLum) maxLum = lum;
    lumSum += lum;
  }

  const meanLum = lumSum / Math.max(totalPixels, 1);
  const span = Math.max(maxLum - minLum, 24);
  const inkCutoff = Math.min(210, Math.max(75, meanLum * 0.86));

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    // Contrast stretch into 0..255
    let norm = Math.round(((gray[p] - minLum) * 255) / span);
    norm = Math.max(0, Math.min(255, norm));

    // Soft-threshold handwriting strokes toward deep black & notebook paper toward white
    let outVal: number;
    if (norm < inkCutoff * 0.72) {
      outVal = Math.round(norm * 0.28);
    } else if (norm < inkCutoff) {
      outVal = Math.round(((norm - inkCutoff * 0.72) / (inkCutoff * 0.28)) * 95);
    } else if (norm > inkCutoff + 26) {
      outVal = 255;
    } else {
      outVal = Math.min(255, Math.round(115 + ((norm - inkCutoff) / 26) * 140));
    }

    data[i] = outVal;
    data[i + 1] = outVal;
    data[i + 2] = outVal;
    data[i + 3] = 255;
  }

  dstCtx.putImageData(imgData, 0, 0);
  return enhanced;
}

/**
 * Draw an image File onto a high-resolution upscaled canvas (>= 1600px width)
 */
function renderImageFileToCanvas(file: File): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = img.width > 0 ? Math.min(3, Math.max(1.5, 1650 / img.width)) : 1.5;
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas);
      } catch {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

async function recognizeCanvasWithHandwritingFallback(
  worker: any,
  rawCanvas: HTMLCanvasElement,
  preferRawFirst: boolean = false
): Promise<string> {
  try {
    await worker.setParameters?.({
      preserve_interword_spaces: "1",
    });
  } catch {
    // older worker signature fallback
  }

  if (preferRawFirst) {
    const rawPass = await worker.recognize(rawCanvas);
    const rawText = sanitizeExtractedText(rawPass?.data?.text || "");
    if (scoreOcrCandidate(rawText) >= 12) {
      return rawText;
    }
    const enhancedCanvas = createHandwritingEnhancedCanvas(rawCanvas);
    const enhancedPass = await worker.recognize(enhancedCanvas);
    const enhancedText = sanitizeExtractedText(enhancedPass?.data?.text || "");
    return scoreOcrCandidate(enhancedText) > scoreOcrCandidate(rawText) ? enhancedText : rawText;
  }

  const enhancedCanvas = createHandwritingEnhancedCanvas(rawCanvas);
  const firstPass = await worker.recognize(enhancedCanvas);
  const firstText = sanitizeExtractedText(firstPass?.data?.text || "");

  // If enhanced pass yielded very few words, compare against raw high-DPI canvas & pick clearest
  if (scoreOcrCandidate(firstText) < 12) {
    const rawPass = await worker.recognize(rawCanvas);
    const rawText = sanitizeExtractedText(rawPass?.data?.text || "");
    return scoreOcrCandidate(rawText) > scoreOcrCandidate(firstText) ? rawText : firstText;
  }

  return firstText;
}

async function createMultiScriptOcrWorker(langHint: string): Promise<any> {
  const { createWorker } = await import("tesseract.js");
  try {
    return await createWorker(langHint);
  } catch {
    return await createWorker("eng");
  }
}

/**
 * Extract text from an uploaded image (printed or handwritten) using Tesseract OCR
 */
async function extractImageViaOcr(
  file: File,
  onProgress?: (msg: string) => void
): Promise<ExtractionResult> {
  try {
    const langHint = detectOcrLanguageHint("", file.name);
    onProgress?.(`Enhancing and scanning "${file.name}" with OCR (${langHint})…`);
    const worker = await createMultiScriptOcrWorker(langHint);

    let clean = "";
    const canvas = await renderImageFileToCanvas(file);
    if (canvas) {
      clean = await recognizeCanvasWithHandwritingFallback(worker, canvas, langHint !== "eng");
    } else {
      const ret = await worker.recognize(file);
      clean = sanitizeExtractedText(ret?.data?.text || "");
    }
    await worker.terminate();

    const words = clean ? clean.split(/\s+/).length : 0;
    return {
      success: words > 0,
      text: clean,
      pageCount: 1,
      wordCount: words,
      charCount: clean.length,
      method: "Handwriting-Enhanced Tesseract OCR (Image)",
      filename: file.name,
      warning:
        words === 0
          ? "No clear handwriting or printed text could be recognized in this image."
          : undefined,
    };
  } catch (err: any) {
    return {
      success: false,
      text: "",
      pageCount: 0,
      wordCount: 0,
      charCount: 0,
      method: "OCR",
      filename: file.name,
      error: `Image OCR error: ${err?.message || "Could not scan image"}`,
    };
  }
}

/**
 * Render PDF pages at high DPI, apply ink/contrast enhancement when needed,
 * and extract aligned text via Tesseract OCR (multi-script aware)
 */
async function extractScannedPdfViaOcr(
  pdf: any,
  _filename: string,
  onProgress?: (msg: string) => void,
  langHint: string = "eng"
): Promise<string> {
  if (typeof document === "undefined") return "";
  try {
    const worker = await createMultiScriptOcrWorker(langHint);
    const maxOcrPages = Math.min(pdf.numPages || 1, 8);
    const ocrTexts: string[] = [];

    for (let pageNum = 1; pageNum <= maxOcrPages; pageNum++) {
      onProgress?.(
        `Scanning page ${pageNum} of ${maxOcrPages} with OCR (${langHint})…`
      );
      const page = await pdf.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1.0 });
      const optimalScale = Math.min(2.8, Math.max(2.0, 2000 / Math.max(baseViewport.width, 1)));
      const viewport = page.getViewport({ scale: optimalScale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;

      const pageText = await recognizeCanvasWithHandwritingFallback(worker, canvas, true);
      if (pageText) {
        ocrTexts.push(pageText);
      }
    }

    await worker.terminate();
    return sanitizeExtractedText(ocrTexts.filter(Boolean).join("\n\n"));
  } catch (err) {
    console.warn("Scanned PDF OCR fallback error:", err);
    return "";
  }
}

/**
 * Extract text from PDF file via coordinate-aligned pdfjs-dist, backend fallback,
 * and automatic multi-script OCR when scanned or font-corrupted
 */
async function extractPdfFile(
  file: File,
  onProgress?: (msg: string) => void
): Promise<ExtractionResult> {
  let arrayBuffer: ArrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch (err: any) {
    return {
      success: false,
      text: "",
      pageCount: 0,
      wordCount: 0,
      charCount: 0,
      method: "pdfjs-dist",
      filename: file.name,
      error: `Could not read PDF file: ${err?.message || "File access error"}`,
    };
  }

  let pdfDoc: any = null;
  let fullText = "";
  let pageCount = 0;

  // 1. Primary extraction with coordinate-based line & word reconstruction
  try {
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer.slice(0)) });
    pdfDoc = await loadingTask.promise;
    pageCount = pdfDoc.numPages;
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const aligned = extractAlignedTextFromPdfItems(textContent.items as any[]);
      if (aligned) {
        pageTexts.push(aligned);
      }
    }

    fullText = pageTexts.filter(Boolean).join("\n\n").trim();
  } catch (clientErr) {
    console.warn("Client PDF.js extraction error, trying backend parser:", clientErr);
  }

  const initialQuality = analyzePdfTextQuality(fullText);
  const ocrLangHint = detectOcrLanguageHint(fullText, file.name);

  // 2. Backend Node PDF fallback if client extraction returned empty or corrupted glyphs
  if ((!fullText || initialQuality.isCorrupted) && typeof fetch !== "undefined") {
    try {
      onProgress?.(`Analyzing "${file.name}" with backend PDF parser…`);
      const base64Data = arrayBufferToBase64(arrayBuffer);
      const res = await fetch("/api/documents/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base64Data, filename: file.name }),
      });
      if (res.ok) {
        const backendData = await res.json();
        const candidate = (backendData.text || "").trim();
        const backendCorrupted =
          (backendData.corruptedCount || 0) >= 4 || analyzePdfTextQuality(candidate).isCorrupted;
        if (candidate && !backendCorrupted) {
          fullText = sanitizeExtractedText(candidate);
          pageCount = backendData.pageCount || pageCount || 1;
        }
      }
    } catch (srvErr) {
      console.warn("Backend PDF extraction fallback failed:", srvErr);
    }
  }

  const afterBackendQuality = analyzePdfTextQuality(fullText);

  // 3. Automatic Scanned / Font-Corrupted PDF OCR fallback (bypasses broken ToUnicode CMaps)
  if ((!fullText || afterBackendQuality.isCorrupted) && pdfDoc && pageCount > 0) {
    const ocrText = await extractScannedPdfViaOcr(pdfDoc, file.name, onProgress, ocrLangHint);
    if (ocrText) {
      const words = ocrText.split(/\s+/).length;
      return {
        success: true,
        text: ocrText,
        pageCount,
        wordCount: words,
        charCount: ocrText.length,
        method: afterBackendQuality.isCorrupted
          ? `PDF.js + OCR (${ocrLangHint})`
          : `Tesseract OCR (${ocrLangHint})`,
        filename: file.name,
      };
    }
  }

  const cleanedText = sanitizeExtractedText(fullText);
  if (!cleanedText) {
    return {
      success: false,
      text: "",
      pageCount,
      wordCount: 0,
      charCount: 0,
      method: "pdfjs-dist",
      filename: file.name,
      warning:
        "No readable text was found inside this PDF (it may be password-protected, blank, or low-resolution scan). You can also upload a clear PNG/JPG screenshot or .txt file.",
    };
  }

  const words = cleanedText.split(/\s+/).length;
  return {
    success: true,
    text: cleanedText,
    pageCount: pageCount || 1,
    wordCount: words,
    charCount: cleanedText.length,
    method: "PDF.js Text Layer",
    filename: file.name,
  };
}

/**
 * Render a single page of a PDF File as a PNG data URL for the Document Preview pane
 */
export async function renderPdfPagePreview(
  file: File,
  pageNumber: number = 1
): Promise<string | null> {
  if (typeof document === "undefined") return null;
  try {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdfDoc = await loadingTask.promise;
    const safePage = Math.max(1, Math.min(pageNumber, pdfDoc.numPages || 1));
    const page = await pdfDoc.getPage(safePage);

    const baseViewport = page.getViewport({ scale: 1.0 });
    const scale = Math.min(1.6, Math.max(0.8, 720 / Math.max(baseViewport.width, 1)));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, canvas, viewport }).promise;
    return canvas.toDataURL("image/png");
  } catch (err) {
    console.warn("Could not render PDF page preview:", err);
    return null;
  }
}

/**
 * Search text for candidate dates and deadline-adjacent passages
 */
export function findDates(text: string): DateCandidate[] {
  if (!text || !text.trim()) return [];

  const candidates: DateCandidate[] = [];
  const seenPositions = new Set<number>();

  for (const pattern of DATE_PATTERNS) {
    let match: RegExpExecArray | null;
    pattern.lastIndex = 0;
    while ((match = pattern.exec(text)) !== null) {
      const start = match.index;
      if (seenPositions.has(start)) continue;
      seenPositions.add(start);

      const windowStart = Math.max(0, start - 140);
      const windowEnd = Math.min(text.length, match.index + match[0].length + 140);
      let context = text.slice(windowStart, windowEnd).trim();
      context = context.replace(/\s+/g, " ");

      const isDeadline = DEADLINE_KEYWORDS.test(context);
      let score = 0;
      if (isDeadline) score += 10;
      if (context.toLowerCase().includes("deadline")) score += 5;
      if (context.toLowerCase().includes("due")) score += 5;

      candidates.push({
        date: match[0],
        context,
        startPos: start,
        isDeadlinePriority: isDeadline,
        priorityScore: score,
      });
    }
  }

  candidates.sort((a, b) => b.priorityScore - a.priorityScore || a.startPos - b.startPos);
  return candidates;
}

/**
 * Extractive rule-based summary: returns first N sentences
 */
export function summarizeText(text: string, maxSentences: number = 4): string {
  if (!text || !text.trim()) return "";
  const sentences = text
    .trim()
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);

  const selected = sentences.slice(0, maxSentences);
  return selected.join(" ");
}
