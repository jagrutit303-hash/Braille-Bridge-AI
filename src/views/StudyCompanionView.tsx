import React, { useState, useEffect, useRef } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Languages,
  Pause,
  Play,
  Save,
  Square,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import {
  extractDocumentFile,
  ExtractionResult,
  renderPdfPagePreview,
} from "../services/documentService";
import {
  BRAILLE_TABLES,
  translate,
  TranslationResult,
} from "../services/brailleService";
import {
  validateStudyFile,
  askNotesQuestion,
  explainDifficultConcept,
  fetchPracticeQuiz,
  extractKeyTakeaways,
  QuizQuestion,
  AskResult,
} from "../services/studyService";
import {
  speakText,
  stopSpeaking,
  pauseSpeaking,
  resumeSpeaking,
  isSpeechPaused,
  getActiveLanguage,
  prepareAudioForSpeech,
  SPEECH_STATE_EVENT,
  SpeechPlaybackState,
} from "../services/speechService";
import { setActiveDocumentContext, consumePendingNoteLoad } from "../services/appContextService";
import {
  fetchStudyNotesFromCloud,
  saveStudyNoteToCloud,
  deleteStudyNoteFromCloud,
  CloudStudyNote,
} from "../services/supabaseService";
import { SignalMark, SignalState } from "../components/SignalMark";
import { VoiceDictationButton } from "../components/VoiceDictationButton";

interface SampleStudyNote {
  id: string;
  label: string;
  filename: string;
  recommendedTable: string;
  content: string;
}

const SAMPLE_STUDY_NOTES: SampleStudyNote[] = [
  {
    id: "physics-waves",
    label: "Accessible Physics Study Note: Waves & Sound",
    filename: "accessible_physics_waves_sound.txt",
    recommendedTable: "en-ueb-g1",
    content: `ACCESSIBLE PHYSICS STUDY NOTE: WAVES & SOUND
Course: Introductory Acoustics & Tactile Science

1. Nature of Mechanical Waves:
A mechanical wave transfers energy through a medium without permanent displacement of matter. Waves are classified into two primary types:
- Transverse waves: Particle oscillation is perpendicular to the direction of wave travel (e.g., vibrating strings and light ripples).
- Longitudinal waves: Particle oscillation is parallel to wave propagation, creating alternating regions of compression and rarefaction (e.g., sound waves in air).

2. Core Wave Properties & Equations:
- Wavelength (lambda): Distance between two consecutive crests or compressions, measured in meters (m).
- Frequency (f): Number of complete wave cycles per second, measured in Hertz (Hz).
- Wave Speed Formula: v = f * lambda, where v is propagation velocity in m/s.
- Amplitude: Maximum displacement from equilibrium, determining sound loudness (measured in decibels, dB).

3. Sound Perception, Resonance & Accessibility:
Human hearing typically spans 20 Hz to 20,000 Hz. When an object vibrates at a natural frequency matching another body, resonance amplifies the sound. Refreshable tactile graphs and audio pitch-mapping allow blind and low-vision students to perceive waveforms, crests, and nodes independently.`,
  },
  {
    id: "multilingual-bharati",
    label: "Multilingual Bharati Braille Study Sheet",
    filename: "multilingual_bharati_braille_sheet.txt",
    recommendedTable: "kn-in-g1",
    content: `ಓದು ಮತ್ತು ಬ್ರೈಲ್ ಅನುವಾದ ಅಭ್ಯಾಸ

೧. ಕನ್ನಡ ಭಾಷೆಯ ಪರಿಚಯ:
ಕನ್ನಡವು ಭಾರತದ ಪ್ರಮುಖ ದ್ರಾವಿಡ ಭಾಷೆಗಳಲ್ಲಿ ಒಂದಾಗಿದೆ. ಕರ್ನಾಟಕ ರಾಜ್ಯದ ಅಧಿಕೃತ ಭಾಷೆಯಾಗಿರುವ ಕನ್ನಡಕ್ಕೆ ಸಮೃದ್ಧ ಸಾಹಿತ್ಯ, ಸಂಸ್ಕೃತಿ ಮತ್ತು ಇತಿಹಾಸವಿದೆ. ಕನ್ನಡ ಲಿಪಿಯಲ್ಲಿ ಸ್ವರಗಳು, ವ್ಯಂಜನಗಳು ಮತ್ತು ಯೋಗವಾಹಕ ಅಕ್ಷರಗಳಿವೆ.

೨. ಶಿಕ್ಷಣದ ಮಹತ್ವ:
ಶಿಕ್ಷಣವು ಪ್ರತಿಯೊಬ್ಬರ ಜೀವನದಲ್ಲಿ ಮಹತ್ವದ ಪಾತ್ರ ವಹಿಸುತ್ತದೆ. ಅದು ಜ್ಞಾನ, ಆತ್ಮವಿಶ್ವಾಸ ಮತ್ತು ಸಮಸ್ಯೆಗಳನ್ನು ಪರಿಹರಿಸುವ ಸಾಮರ್ಥ್ಯವನ್ನು ಬೆಳೆಸುತ್ತದೆ. ಪ್ರತಿಯೊಬ್ಬ ವಿದ್ಯಾರ್ಥಿಗೂ ಸಮಾನವಾದ ಕಲಿಕೆಯ ಅವಕಾಶ ದೊರೆಯಬೇಕು. ತಂತ್ರಜ್ಞಾನವನ್ನು ಸರಿಯಾಗಿ ಬಳಸಿದರೆ ಕಲಿಕೆ ಹೆಚ್ಚು ಸುಲಭವಾಗುತ್ತದೆ.

೩. ಎಲ್ಲರಿಗೂ ಪ್ರವೇಶಯೋಗ್ಯ ಕಲಿಕೆ:
ದೃಷ್ಟಿದೋಷ ಹೊಂದಿರುವ ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ಧ್ವನಿ ಆಧಾರಿತ ಕಲಿಕೆ, ಸ್ಕ್ರೀನ್ ರೀಡರ್ ಮತ್ತು ಬ್ರೈಲ್ ತಂತ್ರಜ್ಞಾನ ಸಹಾಯ ಮಾಡುತ್ತವೆ. ಬ್ರೈಲ್ ಲಿಪಿಯು ಸ್ಪರ್ಶದ ಮೂಲಕ ಓದಲು ಮತ್ತು ಬರೆಯಲು ಸಹಾಯಕವಾಗಿದೆ. ಡಿಜಿಟಲ್ ಪಠ್ಯವನ್ನು ಸರಿಯಾದ ಬ್ರೈಲ್ ರೂಪಕ್ಕೆ ಪರಿವರ್ತಿಸುವ ವ್ಯವಸ್ಥೆಗಳು ಸ್ವತಂತ್ರ ಕಲಿಕೆಯನ್ನು ಬಲಪಡಿಸುತ್ತವೆ.`,
  },
];

function detectDominantScriptTable(text: string): string | null {
  if (!text) return null;
  const counts: Array<{ tableId: string; count: number }> = [
    { tableId: "kn-in-g1", count: (text.match(/[\u0C80-\u0CFF]/g) || []).length },
    { tableId: "hi-in-g1", count: (text.match(/[\u0900-\u097F]/g) || []).length },
    { tableId: "ta-in-g1", count: (text.match(/[\u0B80-\u0BFF]/g) || []).length },
    { tableId: "bn-in-g1", count: (text.match(/[\u0980-\u09FF]/g) || []).length },
  ];
  counts.sort((a, b) => b.count - a.count);
  return counts[0].count >= 5 ? counts[0].tableId : null;
}

function formatBrailleOptionLabel(tableInfo: (typeof BRAILLE_TABLES)[string]): string {
  return `${tableInfo.name.replace(" (", " – ").replace(")", "")} (${tableInfo.table})`;
}

export const StudyCompanionView: React.FC = () => {
  const [docResult, setDocResult] = useState<ExtractionResult | null>(null);
  const [editableText, setEditableText] = useState<string>("");
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [extractionStatus, setExtractionStatus] = useState<string>("Ready for upload");
  const [signalState, setSignalState] = useState<SignalState>("idle");
  const [signalMessage, setSignalMessage] = useState<string>(
    "Upload a PDF, image, or handwritten note, or choose a sample study note to begin."
  );

  // Document visual preview state
  const [previewMode, setPreviewMode] = useState<"empty" | "pdf" | "image" | "text">("empty");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [activePdfFile, setActivePdfFile] = useState<File | null>(null);
  const [previewPage, setPreviewPage] = useState<number>(1);
  const [isRenderingPreview, setIsRenderingPreview] = useState<boolean>(false);
  const objectUrlRef = useRef<string | null>(null);

  // Audio playback state
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [isPausedAudio, setIsPausedAudio] = useState<boolean>(false);
  const [speechSpeed, setSpeechSpeed] = useState<number>(1.0);

  // Braille conversion state
  const [selectedBrailleTable, setSelectedBrailleTable] = useState<string>("en-ueb-g1");
  const [brailleResult, setBrailleResult] = useState<TranslationResult | null>(null);
  const [copiedBraille, setCopiedBraille] = useState<boolean>(false);

  // Concept Explainer state
  const [conceptQuery, setConceptQuery] = useState<string>("");
  const [conceptExplanation, setConceptExplanation] = useState<string>("");
  const [isExplaining, setIsExplaining] = useState<boolean>(false);

  // Q&A state
  const [userQuestion, setUserQuestion] = useState<string>("");
  const [qaHistory, setQaHistory] = useState<Array<{ q: string; a: AskResult }>>([]);
  const [isAsking, setIsAsking] = useState<boolean>(false);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [currentQuizIndex, setCurrentQuizIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [isLoadingQuiz, setIsLoadingQuiz] = useState<boolean>(false);
  const [quizScore, setQuizScore] = useState<{ correct: number; total: number }>({
    correct: 0,
    total: 0,
  });

  // Supabase Cloud Notes State
  const [cloudNotes, setCloudNotes] = useState<CloudStudyNote[]>([]);
  const [isSavingToCloud, setIsSavingToCloud] = useState<boolean>(false);
  const [showSavedNotes, setShowSavedNotes] = useState<boolean>(false);
  const [activeLang, setActiveLang] = useState<string>(getActiveLanguage());

  const revokePreviewObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  const resetStudyOutputs = () => {
    stopSpeaking();
    setIsPlayingAudio(false);
    setIsPausedAudio(false);
    setBrailleResult(null);
    setQaHistory([]);
    setConceptExplanation("");
    setQuizQuestions([]);
    setSelectedOption(null);
    setQuizSubmitted(false);
  };

  const activateTextDocument = (
    res: ExtractionResult,
    statusLabel: string,
    recommendedTable?: string
  ) => {
    revokePreviewObjectUrl();
    setActivePdfFile(null);
    setPreviewUrl(null);
    setPreviewPage(1);
    setPreviewMode("text");

    setDocResult(res);
    setEditableText(res.text);
    setExtractionStatus(statusLabel);

    const detected = recommendedTable || detectDominantScriptTable(res.text);
    if (detected && BRAILLE_TABLES[detected]) {
      setSelectedBrailleTable(detected);
    }

    setActiveDocumentContext({
      filename: res.filename,
      text: res.text,
      wordCount: res.wordCount,
      method: res.method,
      updatedAt: Date.now(),
    });
  };

  useEffect(() => {
    loadCloudNotes();
    const pending = consumePendingNoteLoad();
    if (pending) {
      const loaded: ExtractionResult = {
        success: true,
        text: pending.content,
        pageCount: 1,
        wordCount: pending.wordCount || pending.content.split(/\s+/).length,
        charCount: pending.content.length,
        method: "Dashboard Saved Vault",
        filename: pending.filename,
      };
      activateTextDocument(loaded, "Saved note loaded");
      setSignalState("success");
      setSignalMessage(`Opened "${pending.title}" (${loaded.wordCount} words) from Dashboard.`);
    }
    const syncLang = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom?.detail) setActiveLang(custom.detail);
    };
    window.addEventListener("braillebridge-language-change", syncLang);
    const onSpeechState = (e: Event) => {
      const st = (e as CustomEvent<{ state: SpeechPlaybackState }>)?.detail?.state;
      if (st === "idle") {
        setIsPlayingAudio(false);
        setIsPausedAudio(false);
      } else if (st === "paused") {
        setIsPlayingAudio(false);
        setIsPausedAudio(true);
      } else if (st === "speaking") {
        setIsPlayingAudio(true);
        setIsPausedAudio(false);
      }
    };
    window.addEventListener(SPEECH_STATE_EVENT, onSpeechState);
    return () => {
      window.removeEventListener("braillebridge-language-change", syncLang);
      window.removeEventListener(SPEECH_STATE_EVENT, onSpeechState);
      revokePreviewObjectUrl();
    };
  }, []);

  const loadCloudNotes = async () => {
    try {
      const notes = await fetchStudyNotesFromCloud();
      if (notes) setCloudNotes(notes);
    } catch {
      // ignore
    }
  };

  const handleSaveNotesToCloud = async () => {
    const activeText = editableText.trim();
    if (!activeText) return;
    setIsSavingToCloud(true);
    setSignalState("processing");
    setSignalMessage("Saving study notes…");

    const filename = docResult?.filename || "study_notes.txt";
    const wordCount = activeText.split(/\s+/).filter(Boolean).length;

    const newNote: CloudStudyNote = {
      id: `note-${Date.now()}`,
      title: filename.replace(/\.[^/.]+$/, "") || "Study Notes",
      filename,
      content: activeText,
      summary: activeText.slice(0, 300) + (activeText.length > 300 ? "…" : ""),
      takeaways: extractKeyTakeaways(activeText),
      wordCount,
    };

    const success = await saveStudyNoteToCloud(newNote);
    setIsSavingToCloud(false);

    if (success) {
      await loadCloudNotes();
      setSignalState("success");
      const msg = `Saved "${newNote.title}" to your study notes.`;
      setSignalMessage(msg);
      speakText(msg, { lang: activeLang, rate: speechSpeed });
    } else {
      setSignalState("error");
      setSignalMessage("Could not save note right now.");
    }
  };

  const handleLoadCloudNote = (note: CloudStudyNote) => {
    resetStudyOutputs();
    const loaded: ExtractionResult = {
      success: true,
      text: note.content,
      pageCount: 1,
      wordCount: note.wordCount || note.content.split(/\s+/).length,
      charCount: note.content.length,
      method: "Saved Study Note",
      filename: note.filename,
    };
    activateTextDocument(loaded, "Saved note loaded");
    setShowSavedNotes(false);
    setSignalState("success");
    setSignalMessage(`Loaded "${note.title}" (${loaded.wordCount} words).`);
    speakText(`Loaded "${note.title}".`, { lang: activeLang });
  };

  const handleDeleteCloudNote = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteStudyNoteFromCloud(id);
    await loadCloudNotes();
    speakText("Removed note.");
  };

  const handleLoadSampleNote = (sample: SampleStudyNote) => {
    resetStudyOutputs();
    const wordCount = sample.content.trim().split(/\s+/).length;
    const sampleDoc: ExtractionResult = {
      success: true,
      text: sample.content,
      pageCount: 1,
      wordCount,
      charCount: sample.content.length,
      method: "Verified Study Sample",
      filename: sample.filename,
    };
    activateTextDocument(sampleDoc, "Sample study note loaded", sample.recommendedTable);
    setSignalState("success");
    setSignalMessage(`Loaded "${sample.label}" (${wordCount} words).`);
  };

  const loadPdfPreviewForPage = async (file: File, pageNumber: number) => {
    setIsRenderingPreview(true);
    const dataUrl = await renderPdfPagePreview(file, pageNumber);
    setPreviewUrl(dataUrl);
    setPreviewPage(pageNumber);
    setIsRenderingPreview(false);
  };

  const processStudyFile = async (file: File) => {
    const validation = validateStudyFile(file);
    if (!validation.valid) {
      setSignalState("error");
      setExtractionStatus("Unsupported file or size limit exceeded");
      setSignalMessage(validation.error || "Invalid file.");
      return;
    }

    setIsLoadingDoc(true);
    setSignalState("processing");
    setExtractionStatus(`Extracting "${file.name}"…`);
    setSignalMessage(`Extracting text from "${file.name}"…`);
    resetStudyOutputs();
    revokePreviewObjectUrl();

    const ext = file.name.split(".").pop()?.toLowerCase() || "";

    try {
      const res = await extractDocumentFile(file, (progressMsg) => {
        setExtractionStatus(progressMsg);
        setSignalMessage(progressMsg);
      });

      if (res.success && res.text.trim()) {
        setDocResult(res);
        setEditableText(res.text);

        if (ext === "pdf") {
          setExtractionStatus("PDF extraction complete");
          setActivePdfFile(file);
          setPreviewMode("pdf");
          await loadPdfPreviewForPage(file, 1);
        } else if (["png", "jpg", "jpeg", "webp", "bmp"].includes(ext)) {
          setExtractionStatus("OCR extraction complete");
          setActivePdfFile(null);
          const objUrl = URL.createObjectURL(file);
          objectUrlRef.current = objUrl;
          setPreviewUrl(objUrl);
          setPreviewMode("image");
        } else {
          setExtractionStatus("Text extraction complete");
          setActivePdfFile(null);
          setPreviewUrl(null);
          setPreviewMode("text");
        }

        const detected = detectDominantScriptTable(res.text);
        if (detected && BRAILLE_TABLES[detected]) {
          setSelectedBrailleTable(detected);
        }

        setActiveDocumentContext({
          filename: res.filename,
          text: res.text,
          wordCount: res.wordCount,
          method: res.method,
          updatedAt: Date.now(),
        });
        setSignalState("success");
        setSignalMessage(
          `Extracted ${res.wordCount} words from "${file.name}" via ${res.method}. Ready for playback, Braille conversion, and Q&A.`
        );
      } else {
        setDocResult(null);
        setEditableText("");
        setPreviewMode("empty");
        setPreviewUrl(null);
        setActivePdfFile(null);
        setActiveDocumentContext(null);
        setExtractionStatus("Extraction returned no readable text");
        setSignalState("error");
        const errMsg =
          res.error || res.warning || "No readable text could be extracted from this file.";
        setSignalMessage(errMsg);
        speakText(errMsg, { lang: activeLang });
      }
    } catch (err: any) {
      setDocResult(null);
      setEditableText("");
      setPreviewMode("empty");
      setPreviewUrl(null);
      setActivePdfFile(null);
      setActiveDocumentContext(null);
      setExtractionStatus("Extraction error");
      setSignalState("error");
      setSignalMessage(`Error reading file: ${err?.message || "Unknown error"}`);
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await processStudyFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processStudyFile(file);
    }
  };

  const handleEditableTextChange = (nextText: string) => {
    setEditableText(nextText);
    if (nextText.trim()) {
      const words = nextText.trim().split(/\s+/).length;
      setActiveDocumentContext({
        filename: docResult?.filename || "custom_study_notes.txt",
        text: nextText,
        wordCount: words,
        method: docResult?.method || "Manual Study Notes",
        updatedAt: Date.now(),
      });
    }
  };

  // Audio Playback Handlers
  const handlePlayAudio = async () => {
    const activeText = editableText.trim();
    if (!activeText) {
      setSignalState("error");
      setSignalMessage("Upload a file, load a sample, or enter text before reading aloud.");
      return;
    }

    prepareAudioForSpeech();
    if (isSpeechPaused()) {
      resumeSpeaking();
      setIsPausedAudio(false);
      setIsPlayingAudio(true);
      return;
    }

    stopSpeaking();
    setIsPlayingAudio(true);
    setIsPausedAudio(false);
    setSignalState("success");

    let textToSpeak = activeText.slice(0, 8000);
    const shortLang = activeLang.split("-")[0].toLowerCase();
    const isIndicText = /[\u0900-\u0DFF]/.test(textToSpeak);

    if (shortLang !== "en" && !isIndicText) {
      setSignalMessage(`Translating notes to ${activeLang} for audio reading…`);
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: textToSpeak.slice(0, 1800),
            sourceLang: "en",
            targetLang: shortLang,
          }),
        });
        if (res.ok) {
          const d = await res.json();
          if (d.translatedText) textToSpeak = d.translatedText;
        }
      } catch {
        // Fallback to original text
      }
    }

    setSignalMessage("Reading study notes aloud with intelligent punctuation & symbols…");
    speakText(textToSpeak, {
      lang: isIndicText && shortLang === "en" ? detectIndicSpeechLocale(textToSpeak) : activeLang,
      rate: speechSpeed,
      onEnd: () => {
        setIsPlayingAudio(false);
        setIsPausedAudio(false);
      },
      onError: () => {
        setIsPlayingAudio(false);
        setIsPausedAudio(false);
      },
    });
  };

  const handlePauseAudio = () => {
    if (pauseSpeaking()) {
      setIsPausedAudio(true);
      setIsPlayingAudio(false);
    }
  };

  const handleResumeAudio = () => {
    if (resumeSpeaking()) {
      setIsPausedAudio(false);
      setIsPlayingAudio(true);
    }
  };

  const handleStopAudio = () => {
    stopSpeaking();
    setIsPlayingAudio(false);
    setIsPausedAudio(false);
  };

  useEffect(() => {
    const onSpaceRead = () => {
      if (editableText.trim()) {
        handlePlayAudio();
      } else {
        speakText(
          "Study Companion: Choose a file, drag and drop a PDF or handwritten photo, or load a sample study note to listen aloud and convert to Braille.",
          { lang: getActiveLanguage() }
        );
      }
    };
    window.addEventListener("braillebridge-space-read", onSpaceRead);
    return () => window.removeEventListener("braillebridge-space-read", onSpaceRead);
  });

  // Braille Conversion & Downloads
  const handleConvertToBraille = (tableOverride?: string) => {
    const sourceText = editableText.trim();
    if (!sourceText) {
      setSignalState("error");
      setSignalMessage("Add or extract text before converting to Braille.");
      return;
    }

    const targetTable = tableOverride || selectedBrailleTable;
    if (tableOverride) setSelectedBrailleTable(tableOverride);

    const converted = translate(sourceText, targetTable);
    setBrailleResult(converted);

    if (converted.success) {
      setSignalState("success");
      setSignalMessage(
        `Converted ${converted.cellCount} Braille cells using ${converted.tableUsed}.`
      );
    } else {
      setSignalState("error");
      setSignalMessage(converted.error || "Braille conversion failed.");
    }
  };

  const handleDownloadText = () => {
    if (!editableText.trim()) return;
    const baseName = (docResult?.filename || "study_notes").replace(/\.[^/.]+$/, "");
    const blob = new Blob([editableText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${baseName}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setSignalState("success");
    setSignalMessage(`Downloaded ${baseName}.txt.`);
  };

  const handleDownloadBrf = () => {
    const sourceText = editableText.trim();
    if (!sourceText) return;

    const currentBraille =
      brailleResult?.originalText === editableText &&
      brailleResult?.tableUsed === BRAILLE_TABLES[selectedBrailleTable]?.table
        ? brailleResult
        : translate(sourceText, selectedBrailleTable);

    if (!currentBraille.success || !currentBraille.brailleText) return;
    setBrailleResult(currentBraille);

    const baseName = (docResult?.filename || "study_notes").replace(/\.[^/.]+$/, "");
    const blob = new Blob([currentBraille.brailleText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${baseName}.brf`;
    a.click();
    URL.revokeObjectURL(url);
    setSignalState("success");
    setSignalMessage(`Downloaded ${baseName}.brf for Braille embossers.`);
  };

  const handleCopyBraille = async () => {
    if (!brailleResult?.brailleText) return;
    try {
      await navigator.clipboard.writeText(brailleResult.brailleText);
      setCopiedBraille(true);
      setTimeout(() => setCopiedBraille(false), 2500);
    } catch {
      // ignore clipboard restriction
    }
  };

  // Concept Explainer Handler
  const handleExplainConcept = async () => {
    if (!conceptQuery.trim()) return;
    setIsExplaining(true);
    setSignalState("processing");
    setSignalMessage(`Explaining "${conceptQuery}"…`);

    const res = await explainDifficultConcept(conceptQuery, editableText, activeLang);
    setConceptExplanation(res.explanation);
    setIsExplaining(false);
    setSignalState("success");
    setSignalMessage(`Explanation ready for "${conceptQuery}".`);
    speakText(res.explanation, { lang: activeLang, rate: speechSpeed });
  };

  // Q&A Handler
  const handleAskQuestion = async () => {
    if (!userQuestion.trim()) return;
    const query = userQuestion.trim();
    setIsAsking(true);
    setSignalState("processing");
    setSignalMessage("Finding grounded answer in study notes…");

    const res = await askNotesQuestion(query, editableText, activeLang);
    setQaHistory((prev) => [{ q: query, a: res }, ...prev]);
    setUserQuestion("");
    setIsAsking(false);
    setSignalState("success");
    setSignalMessage(
      res.grounded
        ? "Answer verified from study material."
        : "Notice: Answer could not be fully verified from notes alone."
    );
    speakText(res.answer, { lang: activeLang, rate: speechSpeed });
  };

  // Quiz Handlers
  const handleGenerateQuiz = async () => {
    if (!editableText.trim()) return;
    setIsLoadingQuiz(true);
    setSignalState("processing");
    setSignalMessage("Generating practice quiz…");

    const questions = await fetchPracticeQuiz(editableText, activeLang);
    setQuizQuestions(questions);
    setCurrentQuizIndex(0);
    setSelectedOption(null);
    setQuizSubmitted(false);
    setQuizScore({ correct: 0, total: questions.length });
    setIsLoadingQuiz(false);
    setSignalState("success");
    setSignalMessage(`Generated ${questions.length} quiz questions. Answer below.`);
    if (questions[0]) {
      speakText(`Generated ${questions.length} practice questions. Here is Question 1: ${questions[0].question}`, {
        lang: activeLang,
        rate: speechSpeed,
      });
    }
  };

  const handleSelectQuizOption = (index: number) => {
    if (quizSubmitted) return;
    setSelectedOption(index);
  };

  const handleSubmitQuizAnswer = () => {
    if (selectedOption === null || quizSubmitted) return;
    setQuizSubmitted(true);
    const curr = quizQuestions[currentQuizIndex];
    const isCorrect = selectedOption === curr.correctIndex;

    if (isCorrect) {
      setQuizScore((prev) => ({ ...prev, correct: prev.correct + 1 }));
    }

    const speechFeedback = isCorrect
      ? `Correct! ${curr.explanation}`
      : `Not quite. ${curr.explanation}`;
    speakText(speechFeedback, { lang: activeLang, rate: speechSpeed });
  };

  const handleNextQuizQuestion = () => {
    if (currentQuizIndex < quizQuestions.length - 1) {
      const nextIdx = currentQuizIndex + 1;
      setCurrentQuizIndex(nextIdx);
      setSelectedOption(null);
      setQuizSubmitted(false);
      speakText(`Question ${nextIdx + 1}: ${quizQuestions[nextIdx].question}`, {
        lang: activeLang,
        rate: speechSpeed,
      });
    }
  };

  const handleReadQuestionAloud = () => {
    if (quizQuestions.length === 0) return;
    const curr = quizQuestions[currentQuizIndex];
    const speech = `Question ${currentQuizIndex + 1}: ${curr.question}. Option 1: ${curr.options[0]}. Option 2: ${curr.options[1]}. Option 3: ${curr.options[2] || ""}. Option 4: ${curr.options[3] || ""}`;
    speakText(speech, { lang: activeLang, rate: speechSpeed });
  };

  const handleReadAllTakeawaysAloud = () => {
    if (takeaways.length === 0) return;
    const speech = `Key takeaways from your study notes: ${takeaways.map((t, i) => `Point ${i + 1}: ${t}`).join(". ")}`;
    speakText(speech, { lang: activeLang, rate: speechSpeed });
  };

  const takeaways = editableText.trim() ? extractKeyTakeaways(editableText) : [];
  const suggestedIndicTable = detectDominantScriptTable(editableText);
  const showIndicTableSuggestion =
    Boolean(brailleResult?.unsupportedChars?.length) &&
    suggestedIndicTable &&
    suggestedIndicTable !== selectedBrailleTable;

  const statusMethodBadge = docResult
    ? `${docResult.method} (${docResult.pageCount} ${docResult.pageCount === 1 ? "page" : "pages"})`
    : null;

  return (
    <main id="main-content" className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Header & Live Status Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#4b5750] mb-1">
            Accessible Tutor
          </p>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#202522] mb-2">
            AI Study Companion
          </h1>
          <p className="text-sm sm:text-base text-[#4b5750] max-w-2xl">
            Upload PDFs, images, handwritten notes, or text files. Listen aloud, convert to Braille, ask grounded questions, and practice with quizzes.
          </p>
        </div>

        {cloudNotes.length > 0 && (
          <button
            type="button"
            onClick={() => setShowSavedNotes(!showSavedNotes)}
            className="self-start md:self-auto inline-flex items-center gap-2 px-3.5 py-2 bg-[#fffefa] border border-[#3155E7] text-[#3155E7] text-xs font-bold rounded-lg hover:bg-[#3155E7]/10 transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Saved Notes ({cloudNotes.length})</span>
          </button>
        )}
      </div>

      {/* 6-dot status instrument */}
      <div className="mb-6 p-3 bg-[#fffefa] border border-[#d8d7d0] rounded-lg">
        <SignalMark state={signalState} message={signalMessage} />
      </div>

      {/* Cloud Notes List Drawer */}
      {showSavedNotes && cloudNotes.length > 0 && (
        <section className="mb-6 p-4 bg-[#fffefa] border border-[#d8d7d0] rounded-xl shadow-sm space-y-3 animate-result">
          <div className="flex items-center justify-between pb-2 border-b border-[#d8d7d0]">
            <span className="text-xs font-bold uppercase tracking-wider text-[#202522]">
              Saved Study Notes
            </span>
            <button
              type="button"
              onClick={() => setShowSavedNotes(false)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#59685d] hover:text-[#202522]"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {cloudNotes.map((n) => (
              <div
                key={n.id}
                onClick={() => handleLoadCloudNote(n)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && handleLoadCloudNote(n)}
                className="p-3 bg-[#F7F5EF] border border-[#d8d7d0] hover:border-[#3155E7] rounded-lg text-xs cursor-pointer flex items-center justify-between gap-2 transition-colors"
              >
                <div className="truncate">
                  <strong className="block text-[#202522] truncate">{n.title}</strong>
                  <span className="text-[11px] text-[#59685d]">{n.wordCount} words</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteCloudNote(n.id, e)}
                  className="text-[#9b302d] text-xs font-bold hover:underline p-1"
                  title="Delete saved note"
                  aria-label={`Delete ${n.title}`}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Primary Two-Column Study Companion Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8 items-stretch">
        {/* LEFT COLUMN: Upload Study Material & Document Preview */}
        <section
          className="lg:col-span-5 min-w-0 flex flex-col p-5 sm:p-6 bg-[#fffefa] border border-[#d8d7d0] rounded-xl shadow-sm space-y-5"
          aria-labelledby="upload-study-material-heading"
        >
          <div className="flex items-center gap-2.5">
            <Upload className="w-5 h-5 text-[#3155E7] shrink-0" aria-hidden="true" />
            <h2
              id="upload-study-material-heading"
              className="text-lg font-bold text-[#202522]"
            >
              Upload Study Material
            </h2>
          </div>

          {/* Drag-and-Drop Dropzone */}
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!isDragging) setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
              isDragging
                ? "border-[#3155E7] bg-[#e4e8fb]/60"
                : "border-[#d8d7d0] bg-[#F7F5EF]/70 hover:border-[#3155E7]/60"
            }`}
          >
            <div className="flex justify-center mb-3">
              <FileText className="w-10 h-10 text-[#3155E7]" aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-[#202522] mb-1">
              Drag and drop PDF, image, or handwritten note photo
            </p>
            <p className="text-xs text-[#59685d] mb-4">
              Supports .pdf, .png, .jpg, .webp, .txt
            </p>

            <label
              htmlFor="study-material-file-input"
              className="inline-flex items-center justify-center cursor-pointer px-5 py-2.5 bg-[#3155E7] text-white text-sm font-bold rounded-lg hover:bg-[#233fbe] transition-colors shadow-xs"
            >
              <span>{isLoadingDoc ? "Extracting…" : "Choose File"}</span>
              <input
                id="study-material-file-input"
                name="study-material-file"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.json"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          {/* Sample Study Notes */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#59685d]">
              OR LOAD SAMPLE STUDY NOTE:
            </p>
            <div className="space-y-2">
              {SAMPLE_STUDY_NOTES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSampleNote(sample)}
                  className="w-full text-left px-3.5 py-2.5 bg-[#fffefa] border border-[#d8d7d0] hover:border-[#3155E7] hover:bg-[#F7F5EF] rounded-lg text-xs sm:text-sm font-bold text-[#202522] transition-colors flex items-center gap-2.5"
                >
                  <BookOpen className="w-4 h-4 text-[#3155E7] shrink-0" aria-hidden="true" />
                  <span className="truncate">{sample.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Extraction Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F7F5EF] border border-[#d8d7d0] rounded-lg text-xs">
            <span className="font-bold text-[#202522]">
              Status: <span className="font-semibold text-[#4b5750]">{extractionStatus}</span>
            </span>
            {statusMethodBadge && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#e4e8fb] border border-[#c7d1f7] text-[#243fa7] font-bold text-[11px]">
                {statusMethodBadge}
              </span>
            )}
          </div>

          {/* Document Preview */}
          <div className="space-y-2 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#202522]">Document Preview</h3>
              {previewMode === "pdf" && docResult && docResult.pageCount > 1 && activePdfFile && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    disabled={previewPage <= 1 || isRenderingPreview}
                    onClick={() => loadPdfPreviewForPage(activePdfFile, previewPage - 1)}
                    className="p-1 rounded border border-[#d8d7d0] bg-[#F7F5EF] text-[#202522] disabled:opacity-40 hover:border-[#3155E7]"
                    aria-label="Previous PDF page"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-bold text-[#4b5750] px-1">
                    Page {previewPage} / {docResult.pageCount}
                  </span>
                  <button
                    type="button"
                    disabled={previewPage >= docResult.pageCount || isRenderingPreview}
                    onClick={() => loadPdfPreviewForPage(activePdfFile, previewPage + 1)}
                    className="p-1 rounded border border-[#d8d7d0] bg-[#F7F5EF] text-[#202522] disabled:opacity-40 hover:border-[#3155E7]"
                    aria-label="Next PDF page"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="border border-[#d8d7d0] rounded-xl bg-[#F7F5EF] p-3 flex-1 min-h-[260px] max-h-[460px] overflow-auto flex items-start justify-center">
              {previewMode === "empty" && (
                <div className="my-auto text-center py-8 px-4 text-xs text-[#59685d]">
                  Upload a PDF or image, or choose a sample study note to preview pages here.
                </div>
              )}

              {(previewMode === "pdf" || previewMode === "image") && (
                <div className="w-full">
                  {isRenderingPreview ? (
                    <div className="py-16 text-center text-xs text-[#59685d]">
                      Rendering page preview…
                    </div>
                  ) : previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={`Preview of ${docResult?.filename || "uploaded study document"}`}
                      className="w-full h-auto rounded border border-[#d8d7d0] bg-white shadow-xs object-contain"
                    />
                  ) : (
                    <div className="py-12 text-center text-xs text-[#59685d]">
                      Visual page preview unavailable, but text was extracted cleanly.
                    </div>
                  )}
                </div>
              )}

              {previewMode === "text" && docResult && (
                <div className="w-full bg-white text-[#202522] border border-[#d8d7d0] rounded-lg p-4 shadow-xs text-[11px] leading-relaxed whitespace-pre-wrap font-serif">
                  <div className="pb-2 mb-2 border-b border-[#eeece5] flex items-center justify-between text-[10px] font-sans font-bold uppercase tracking-wider text-[#59685d]">
                    <span className="truncate">{docResult.filename}</span>
                    <span>{docResult.wordCount} words</span>
                  </div>
                  {editableText.slice(0, 1800)}
                  {editableText.length > 1800 ? "\n\n…" : ""}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Extracted Content & Accessible Playback */}
        <section
          className="lg:col-span-7 min-w-0 flex flex-col p-5 sm:p-6 bg-[#fffefa] border border-[#d8d7d0] rounded-xl shadow-sm space-y-4"
          aria-labelledby="extracted-playback-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="extracted-playback-heading"
              className="text-lg font-bold text-[#202522]"
            >
              Extracted Content & Accessible Playback
            </h2>

            {/* Speed Controls */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[#59685d] font-medium mr-1">Speed:</span>
              {[0.8, 1.0, 1.25, 1.5].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeechSpeed(spd)}
                  className={`px-2 py-0.5 rounded border transition-colors ${
                    speechSpeed === spd
                      ? "border-[#3155E7] bg-[#3155E7]/10 text-[#3155E7] font-bold"
                      : "border-[#d8d7d0] text-[#4b5750] hover:border-[#3155E7]"
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* Playback Action Buttons */}
          <div
            className="flex flex-wrap items-center gap-2.5"
            role="toolbar"
            aria-label="Audio playback controls"
          >
            <button
              type="button"
              onClick={handlePlayAudio}
              disabled={!editableText.trim() || isPlayingAudio}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e4e8fb] border border-[#c7d1f7] text-[#243fa7] text-xs sm:text-sm font-bold hover:bg-[#d5def9] disabled:opacity-45 transition-colors"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              <span>{isPlayingAudio ? "Reading Aloud…" : "Read Aloud"}</span>
            </button>

            <button
              type="button"
              onClick={handlePauseAudio}
              disabled={!isPlayingAudio}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#fffefa] border border-[#d8d7d0] text-[#202522] text-xs sm:text-sm font-bold hover:border-[#3155E7] disabled:opacity-45 transition-colors"
            >
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pause</span>
            </button>

            <button
              type="button"
              onClick={handleResumeAudio}
              disabled={!isPausedAudio}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#fffefa] border border-[#d8d7d0] text-[#202522] text-xs sm:text-sm font-bold hover:border-[#3155E7] disabled:opacity-45 transition-colors"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Resume</span>
            </button>

            <button
              type="button"
              onClick={handleStopAudio}
              disabled={!isPlayingAudio && !isPausedAudio}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#fffefa] border border-[#d8d7d0] text-[#9b302d] text-xs sm:text-sm font-bold hover:border-[#9b302d] disabled:opacity-45 transition-colors"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Stop</span>
            </button>
          </div>

          {/* Editable Extracted Textarea */}
          <div className="min-w-0">
            <label htmlFor="extracted-study-textarea" className="sr-only">
              Extracted study document text
            </label>
            <textarea
              id="extracted-study-textarea"
              name="extracted-study-text"
              value={editableText}
              onChange={(e) => handleEditableTextChange(e.target.value)}
              placeholder="Extracted study text will appear here. You can also paste or edit text before reading aloud, converting to Braille, or asking questions…"
              rows={11}
              className="w-full p-4 bg-[#fffefa] text-[#202522] border border-[#a6aaa2] rounded-xl focus:border-[#3155E7] focus:ring-2 focus:ring-[#3155E7]/20 outline-none text-sm leading-relaxed resize-y break-words placeholder:text-[#59685d]"
            />
          </div>

          {/* Braille Standard Selector & Convert Button */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 pt-1 min-w-0">
            <label
              htmlFor="study-braille-standard"
              className="text-xs sm:text-sm font-bold text-[#202522] shrink-0"
            >
              Braille Standard:
            </label>
            <select
              id="study-braille-standard"
              name="braille-standard"
              value={selectedBrailleTable}
              onChange={(e) => setSelectedBrailleTable(e.target.value)}
              className="flex-1 min-w-0 w-full sm:w-auto px-3 py-2.5 bg-[#fffefa] text-[#202522] border border-[#a6aaa2] rounded-lg text-xs sm:text-sm font-medium focus:border-[#3155E7] outline-none truncate"
            >
              {Object.values(BRAILLE_TABLES).map((t) => (
                <option key={t.id} value={t.id}>
                  {formatBrailleOptionLabel(t)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleConvertToBraille()}
              disabled={!editableText.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#3155E7] text-white text-xs sm:text-sm font-bold rounded-lg hover:bg-[#233fbe] disabled:opacity-45 transition-colors shrink-0 whitespace-nowrap"
            >
              <Languages className="w-4 h-4" aria-hidden="true" />
              <span>Convert to Braille</span>
            </button>
          </div>

          {/* Download & Save Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleDownloadText}
              disabled={!editableText.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#fffefa] border border-[#d8d7d0] text-[#202522] text-xs sm:text-sm font-bold rounded-lg hover:border-[#3155E7] disabled:opacity-45 transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Text (.txt)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadBrf}
              disabled={!editableText.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#fffefa] border border-[#d8d7d0] text-[#202522] text-xs sm:text-sm font-bold rounded-lg hover:border-[#3155E7] disabled:opacity-45 transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Braille (.brf)</span>
            </button>

            <button
              type="button"
              onClick={handleSaveNotesToCloud}
              disabled={isSavingToCloud || !editableText.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#F7F5EF] border border-[#d8d7d0] text-[#202522] text-xs sm:text-sm font-bold rounded-lg hover:border-[#3155E7] disabled:opacity-45 transition-colors sm:ml-auto"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{isSavingToCloud ? "Saving…" : "Save Note"}</span>
            </button>
          </div>

          {/* Converted Braille Output */}
          <div className="pt-2 space-y-2 flex-1 flex flex-col min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#202522]">Converted Braille Output</h3>
              <div className="flex items-center gap-2">
                {brailleResult?.brailleText && (
                  <button
                    type="button"
                    onClick={handleCopyBraille}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded border border-[#d8d7d0] bg-[#fffefa] text-[11px] font-bold text-[#202522] hover:border-[#3155E7]"
                  >
                    {copiedBraille ? (
                      <>
                        <Check className="w-3 h-3 text-[#3155E7]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
                <span className="px-2.5 py-0.5 rounded-full bg-[#e4e8fb] border border-[#c7d1f7] text-[#243fa7] text-[11px] font-bold">
                  {brailleResult?.success
                    ? `Liblouis Engine · ${brailleResult.cellCount} cells`
                    : "Liblouis Table Engine"}
                </span>
              </div>
            </div>

            <div
              className="flex-1 min-h-[120px] max-h-[240px] overflow-y-auto p-4 rounded-xl bg-[#F7F5EF] border border-[#d8d7d0] text-lg leading-relaxed tracking-wider font-mono text-[#202522] whitespace-pre-wrap break-words select-all"
              aria-live="polite"
              aria-label="Converted Braille output"
            >
              {brailleResult?.brailleText ? (
                brailleResult.brailleText
              ) : (
                <span className="text-xs font-sans tracking-normal text-[#59685d]">
                  Click "Convert to Braille" to translate the extracted content using the selected Braille standard.
                </span>
              )}
            </div>

            {showIndicTableSuggestion && suggestedIndicTable && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#f4ecd6] border border-[#d8d7d0] rounded-lg text-xs text-[#59420e]">
                <span>
                  Detected {BRAILLE_TABLES[suggestedIndicTable].script} characters in your notes.
                </span>
                <button
                  type="button"
                  onClick={() => handleConvertToBraille(suggestedIndicTable)}
                  className="px-3 py-1 rounded bg-[#3155E7] text-white font-bold text-[11px] hover:bg-[#233fbe]"
                >
                  Convert with {BRAILLE_TABLES[suggestedIndicTable].name}
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Two Column Layout: Explain Concept & Ask Q&A */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Left: Simple Concept Explainer */}
        <section className="p-6 bg-[#fffefa] border border-[#d8d7d0] rounded-xl shadow-sm space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#202522]">Explain a Difficult Concept</h2>
            <p className="text-xs text-[#59685d]">
              Get a simple, accessible explanation grounded directly in your notes.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <input
              id="study-concept-input"
              name="concept-query"
              type="text"
              value={conceptQuery}
              onChange={(e) => setConceptQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleExplainConcept()}
              placeholder="e.g. wavelength, resonance, Bharati Braille…"
              className="flex-1 min-w-[140px] sm:min-w-[180px] p-2.5 bg-[#F7F5EF] text-[#202522] text-sm border border-[#a6aaa2] rounded-lg focus:border-[#3155E7] outline-none"
              aria-label="Concept to explain"
            />
            <VoiceDictationButton
              compact
              placeholderLabel="Speak"
              onTranscript={(txt) => setConceptQuery(txt)}
            />
            <button
              type="button"
              onClick={handleExplainConcept}
              disabled={isExplaining || !conceptQuery.trim()}
              className="px-4 py-2 bg-[#3155E7] text-white text-xs font-bold rounded-lg hover:bg-[#233fbe] disabled:opacity-40 transition-colors"
            >
              {isExplaining ? "Explaining…" : "Explain"}
            </button>
          </div>

          {conceptExplanation && (
            <div
              className="p-4 bg-[#F7F5EF] border border-[#d8d7d0] rounded-lg text-xs space-y-2 animate-result"
              role="region"
              aria-label="Concept explanation"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#3155E7]">Explanation</span>
                <button
                  type="button"
                  onClick={() => speakText(conceptExplanation, { lang: activeLang, rate: speechSpeed })}
                  className="text-xs font-bold text-[#3155E7] hover:underline flex items-center gap-1"
                >
                  <span>🔊 Listen Aloud</span>
                </button>
              </div>
              <p className="text-[#202522] leading-relaxed whitespace-pre-line">
                {conceptExplanation}
              </p>
            </div>
          )}
        </section>

        {/* Right: Grounded Q&A */}
        <section className="p-6 bg-[#fffefa] border border-[#d8d7d0] rounded-xl shadow-sm space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#202522]">Grounded Q&A Companion</h2>
            <p className="text-xs text-[#59685d]">
              Answers strictly using facts in your notes with citation verification.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <input
              id="study-question-input"
              name="study-question"
              type="text"
              value={userQuestion}
              onChange={(e) => setUserQuestion(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAskQuestion()}
              placeholder="Ask anything about the notes…"
              className="flex-1 min-w-[140px] sm:min-w-[180px] p-2.5 bg-[#F7F5EF] text-[#202522] text-sm border border-[#a6aaa2] rounded-lg focus:border-[#3155E7] outline-none"
              aria-label="Question to ask about notes"
            />
            <VoiceDictationButton
              compact
              placeholderLabel="Speak"
              onTranscript={(txt) => setUserQuestion(txt)}
            />
            <button
              type="button"
              onClick={handleAskQuestion}
              disabled={isAsking || !userQuestion.trim()}
              className="px-4 py-2 bg-[#3155E7] text-white text-xs font-bold rounded-lg hover:bg-[#233fbe] disabled:opacity-40 transition-colors"
            >
              {isAsking ? "Searching…" : "Ask"}
            </button>
          </div>

          {/* Q&A Stream */}
          <div className="max-h-64 overflow-y-auto space-y-3">
            {qaHistory.map((item, idx) => (
              <div
                key={idx}
                className="p-3 bg-[#F7F5EF] border border-[#d8d7d0] rounded-lg text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <strong className="text-[#202522]">Q: {item.q}</strong>
                  <button
                    type="button"
                    onClick={() => speakText(item.a.answer, { lang: activeLang, rate: speechSpeed })}
                    className="text-[11px] text-[#3155E7] hover:underline font-bold"
                  >
                    🔊 Read Answer
                  </button>
                </div>
                <p className="text-[#4b5750] leading-relaxed whitespace-pre-line">
                  {item.a.answer}
                </p>
                {!item.a.grounded && (
                  <span className="inline-block text-[10px] bg-[#f4ecd6] text-[#795b19] px-1.5 py-0.5 rounded font-bold">
                    ⚠ Not verified from uploaded notes
                  </span>
                )}
              </div>
            ))}
            {qaHistory.length === 0 && (
              <p className="text-xs text-[#59685d] italic">
                Ask a question to see grounded answers here.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Practice Quiz Panel */}
      <section className="p-6 bg-[#fffefa] border border-[#d8d7d0] rounded-xl shadow-sm mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 mb-4 border-b border-[#d8d7d0]">
          <div>
            <h2 className="text-base font-bold text-[#202522]">Practice Quiz & Knowledge Check</h2>
            <p className="text-xs text-[#59685d]">
              Keyboard-accessible multiple-choice questions with read-aloud and instant feedback.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerateQuiz}
            disabled={!editableText.trim() || isLoadingQuiz}
            className="px-4 py-2 bg-[#3155E7] text-white text-xs font-bold rounded-lg hover:bg-[#233fbe] disabled:opacity-40 transition-colors"
          >
            {isLoadingQuiz ? "Generating Quiz…" : "Generate Practice Quiz"}
          </button>
        </div>

        {quizQuestions.length > 0 && (
          <div className="space-y-4 animate-result" role="region" aria-label="Practice quiz question">
            <div className="flex items-center justify-between text-xs text-[#4b5750]">
              <span className="font-bold uppercase tracking-wider text-[#3155E7]">
                Question {currentQuizIndex + 1} of {quizQuestions.length}
              </span>
              <button
                type="button"
                onClick={handleReadQuestionAloud}
                className="text-xs font-bold text-[#3155E7] hover:underline flex items-center gap-1"
                aria-label="Read current question and options aloud"
              >
                <span>🔊 Read Question Aloud</span>
              </button>
            </div>

            <p className="text-base font-bold text-[#202522]">
              {quizQuestions[currentQuizIndex].question}
            </p>

            {/* Answer Options */}
            <div className="space-y-2">
              {quizQuestions[currentQuizIndex].options.map((opt, optIdx) => {
                const isSelected = selectedOption === optIdx;
                const isCorrect = optIdx === quizQuestions[currentQuizIndex].correctIndex;
                let optStyle = "bg-[#F7F5EF] border-[#d8d7d0] text-[#202522] hover:border-[#3155E7]";

                if (quizSubmitted) {
                  if (isCorrect) {
                    optStyle = "bg-[#e4e8fb] border-[#3155E7] text-[#243fa7] font-bold";
                  } else if (isSelected && !isCorrect) {
                    optStyle = "bg-[#f6e2df] border-[#9b302d] text-[#762522]";
                  }
                } else if (isSelected) {
                  optStyle = "bg-[#3155E7]/10 border-[#3155E7] text-[#3155E7] font-bold";
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => handleSelectQuizOption(optIdx)}
                    disabled={quizSubmitted}
                    className={`w-full text-left p-3 rounded-lg border text-xs sm:text-sm transition-all flex items-center gap-3 ${optStyle}`}
                    aria-label={`Option ${optIdx + 1}: ${opt}`}
                  >
                    <span className="w-5 h-5 rounded-full border border-current flex items-center justify-center font-mono text-xs shrink-0">
                      {optIdx + 1}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            {/* Feedback & Actions */}
            <div className="flex items-center justify-between pt-2">
              {!quizSubmitted ? (
                <button
                  type="button"
                  onClick={handleSubmitQuizAnswer}
                  disabled={selectedOption === null}
                  className="px-5 py-2 bg-[#3155E7] text-white text-xs font-bold rounded-lg hover:bg-[#233fbe] disabled:opacity-40 transition-colors"
                >
                  Submit Answer
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded ${
                      selectedOption === quizQuestions[currentQuizIndex].correctIndex
                        ? "bg-[#e4e8fb] text-[#243fa7]"
                        : "bg-[#f6e2df] text-[#762522]"
                    }`}
                  >
                    {selectedOption === quizQuestions[currentQuizIndex].correctIndex
                      ? "✓ Correct!"
                      : "✗ Explain My Mistake:"}
                  </span>
                  {currentQuizIndex < quizQuestions.length - 1 ? (
                    <button
                      type="button"
                      onClick={handleNextQuizQuestion}
                      className="px-4 py-2 bg-[#3155E7] text-white text-xs font-bold rounded-lg hover:bg-[#233fbe]"
                    >
                      Next Question →
                    </button>
                  ) : (
                    <span className="text-xs font-bold text-[#202522]">
                      Quiz Complete! Final Score: {quizScore.correct} / {quizScore.total}
                    </span>
                  )}
                </div>
              )}
            </div>

            {quizSubmitted && (
              <div className="p-3 bg-[#eeece5] rounded-lg border border-[#d8d7d0] text-xs text-[#202522] leading-relaxed">
                <strong>Explanation:</strong> {quizQuestions[currentQuizIndex].explanation}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Key Takeaways */}
      {takeaways.length > 0 && (
        <section className="p-6 bg-[#fffefa] border border-[#d8d7d0] rounded-xl shadow-sm">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#d8d7d0]">
            <h2 className="text-base font-bold text-[#202522]">Key Study Takeaways</h2>
            <button
              type="button"
              onClick={handleReadAllTakeawaysAloud}
              className="text-xs font-bold text-[#3155E7] hover:underline flex items-center gap-1"
              aria-label="Read all key takeaways aloud"
            >
              <span>🔊 Read All Takeaways Aloud</span>
            </button>
          </div>
          <ul className="space-y-2 text-xs text-[#4b5750]">
            {takeaways.map((pt, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="font-bold text-[#3155E7] select-none">•</span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
};

function detectIndicSpeechLocale(text: string): string {
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn-IN";
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN";
  if (/[\u0980-\u09FF]/.test(text)) return "bn-IN";
  return "en-US";
}
