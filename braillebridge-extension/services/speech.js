import { DEFAULT_BACKEND_URL, translateTextViaBackend } from "./api.js";

export const LANGUAGE_MAP = {
  "en-US": { code: "en-US", label: "English (US)", short: "en" },
  "en-IN": { code: "en-IN", label: "English (India)", short: "en" },
  "hi-IN": { code: "hi-IN", label: "Hindi (हिन्दी)", short: "hi" },
  "kn-IN": { code: "kn-IN", label: "Kannada (ಕನ್ನಡ)", short: "kn" },
  "ta-IN": { code: "ta-IN", label: "Tamil (தமிழ்)", short: "ta" },
  "bn-IN": { code: "bn-IN", label: "Bengali (বাংলা)", short: "bn" },
};

const INDIC_VOICE_HINTS = {
  kn: ["gagan", "sapna", "kannada", "ಕನ್ನಡ"],
  hi: ["swara", "madhur", "kalpana", "hemant", "hindi", "हिन्दी"],
  ta: ["pallavi", "valluvar", "tamil", "தமிழ்"],
  bn: ["tapan", "bashkar", "bengali", "bangla", "বাংলা"],
  en: ["neerja", "prabhat", "aria", "jenny", "guy", "ravi", "heera", "natural", "neural"],
};

let playbackState = "idle"; // idle | speaking | paused
let sessionToken = 0;
let activeAudio = null;
let activeAudioUrl = null;
let segmentsQueue = [];
let currentSegmentIdx = 0;
let activeProvider = "none"; // browser | backend-tts | none
let activeOptions = {};
let stateListener = null;
const voiceListeners = new Set();

export function isWebSpeechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function detectScriptLanguage(text, pageLangHint = "") {
  const sample = String(text || "");
  const scriptCounts = [
    { code: "kn-IN", count: (sample.match(/[\u0C80-\u0CFF]/g) || []).length },
    { code: "hi-IN", count: (sample.match(/[\u0900-\u097F]/g) || []).length },
    { code: "ta-IN", count: (sample.match(/[\u0B80-\u0BFF]/g) || []).length },
    { code: "bn-IN", count: (sample.match(/[\u0980-\u09FF]/g) || []).length },
  ].sort((a, b) => b.count - a.count);

  if (scriptCounts[0].count > 0) {
    return scriptCounts[0].code;
  }

  const hint = String(pageLangHint || "").toLowerCase().replace(/_/g, "-");
  if (hint.startsWith("kn")) return "kn-IN";
  if (hint.startsWith("hi")) return "hi-IN";
  if (hint.startsWith("ta")) return "ta-IN";
  if (hint.startsWith("bn")) return "bn-IN";
  if (hint === "en-in") return "en-IN";
  return "en-US";
}

export function resolveEffectiveLanguage(selectedLang, text = "", pageLangHint = "") {
  if (!selectedLang || selectedLang === "auto") {
    return detectScriptLanguage(text, pageLangHint);
  }
  return LANGUAGE_MAP[selectedLang] ? selectedLang : "en-US";
}

export function getAvailableVoices() {
  if (!isWebSpeechSupported()) return [];
  try {
    return window.speechSynthesis.getVoices() || [];
  } catch {
    return [];
  }
}

export function waitForVoices(timeoutMs = 900) {
  return new Promise((resolve) => {
    const initial = getAvailableVoices();
    if (initial.length > 0 || !isWebSpeechSupported()) {
      resolve(initial);
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener?.("voiceschanged", onChanged);
      resolve(getAvailableVoices());
    };

    const onChanged = () => finish();
    window.speechSynthesis.addEventListener?.("voiceschanged", onChanged);
    setTimeout(finish, timeoutMs);
  });
}

export function onVoicesLoaded(callback) {
  voiceListeners.add(callback);
  return () => voiceListeners.delete(callback);
}

if (isWebSpeechSupported()) {
  const notifyVoices = () => {
    const voices = getAvailableVoices();
    for (const cb of voiceListeners) {
      try {
        cb(voices);
      } catch {
        // ignore listener failure
      }
    }
  };
  try {
    window.speechSynthesis.onvoiceschanged = notifyVoices;
    window.speechSynthesis.addEventListener?.("voiceschanged", notifyVoices);
  } catch {
    // ignore
  }
}

/**
 * Strictly verifies whether a voice's declared BCP-47 tag matches the target language.
 * Never treats an English voice as compatible with Kannada, Hindi, Tamil, or Bengali.
 */
export function isVoiceDeclaredForLanguage(voice, targetLang) {
  if (!voice || !voice.lang) return false;
  const voicePrimary = voice.lang.toLowerCase().replace(/_/g, "-").split("-")[0];
  const targetPrimary = String(targetLang || "en-US")
    .toLowerCase()
    .replace(/_/g, "-")
    .split("-")[0];
  return voicePrimary === targetPrimary;
}

export function findMatchingVoice(targetLang, voiceList) {
  const voices = Array.isArray(voiceList) ? voiceList : getAvailableVoices();
  if (voices.length === 0) return null;

  const targetNorm = String(targetLang || "en-US").toLowerCase().replace(/_/g, "-");
  const targetPrimary = targetNorm.split("-")[0];

  const compatible = voices.filter((v) => isVoiceDeclaredForLanguage(v, targetNorm));
  if (compatible.length === 0) return null;

  const hints = INDIC_VOICE_HINTS[targetPrimary] || [];
  let best = compatible[0];
  let bestScore = -1;

  for (const voice of compatible) {
    const vLang = (voice.lang || "").toLowerCase().replace(/_/g, "-");
    const vName = (voice.name || "").toLowerCase();
    let score = 0;

    if (vLang === targetNorm) {
      score += 200;
    } else if (vLang.startsWith(`${targetPrimary}-`)) {
      score += 60;
    } else {
      score += 40;
    }

    if (hints.some((kw) => vName.includes(kw))) score += 35;
    if (vName.includes("natural") || vName.includes("neural") || vName.includes("online")) {
      score += 30;
    }
    if (voice.default && score > 0) score += 5;

    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }

  return best;
}

export function inspectVoiceAvailability(selectedLang, text = "", pageLangHint = "", backendOnline = false) {
  const resolvedLang = resolveEffectiveLanguage(selectedLang, text, pageLangHint);
  const meta = LANGUAGE_MAP[resolvedLang] || LANGUAGE_MAP["en-US"];
  const voices = getAvailableVoices();
  const matchedVoice = findMatchingVoice(resolvedLang, voices);

  if (matchedVoice) {
    return {
      resolvedLang,
      languageLabel: meta.label,
      voice: matchedVoice,
      isBrowserVoiceAvailable: true,
      mode: "browser",
      warning: "",
      summary: `Voice: ${matchedVoice.name} (${matchedVoice.lang})`,
    };
  }

  if (meta.short !== "en") {
    return {
      resolvedLang,
      languageLabel: meta.label,
      voice: null,
      isBrowserVoiceAvailable: false,
      mode: backendOnline ? "backend-tts" : "unavailable",
      warning: backendOnline
        ? `No browser voice installed for ${meta.label}; using BrailleBridge Neural TTS.`
        : `Warning: No browser voice installed for ${meta.label} and backend TTS is offline.`,
      summary: backendOnline
        ? `Browser voice missing · Using Backend Neural TTS (${resolvedLang})`
        : `No ${meta.label} browser voice found`,
    };
  }

  return {
    resolvedLang,
    languageLabel: meta.label,
    voice: null,
    isBrowserVoiceAvailable: voices.length === 0 ? false : true,
    mode: "browser",
    warning: voices.length === 0 ? "Browser voices are loading or unavailable." : "",
    summary:
      voices.length === 0
        ? "Loading browser voices…"
        : `Using browser speech for ${meta.label}`,
  };
}

function splitSegments(text, maxLen = 180) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?।॥])\s+/);
  const out = [];
  let buf = "";

  for (const s of sentences) {
    if ((buf + " " + s).trim().length <= maxLen) {
      buf = (buf + " " + s).trim();
    } else {
      if (buf) out.push(buf);
      if (s.length <= maxLen) {
        buf = s;
      } else {
        for (const word of s.split(/\s+/)) {
          if ((buf + " " + word).trim().length <= maxLen) {
            buf = (buf + " " + word).trim();
          } else {
            if (buf) out.push(buf);
            buf = word;
          }
        }
      }
    }
  }
  if (buf) out.push(buf);
  return out;
}

function setPlaybackState(nextState) {
  playbackState = nextState;
  if (stateListener) {
    try {
      stateListener(nextState);
    } catch {
      // ignore
    }
  }
}

function cleanupAudioUrl() {
  if (activeAudioUrl) {
    try {
      URL.revokeObjectURL(activeAudioUrl);
    } catch {
      // ignore
    }
    activeAudioUrl = null;
  }
}

function playNextBrowserSegment(token, langToUse, rate, voice) {
  if (token !== sessionToken || playbackState !== "speaking") return;
  if (currentSegmentIdx >= segmentsQueue.length) {
    activeProvider = "none";
    setPlaybackState("idle");
    return;
  }

  const text = segmentsQueue[currentSegmentIdx];
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = langToUse;
  utterance.rate = rate;
  if (voice) utterance.voice = voice;

  utterance.onend = () => {
    if (token !== sessionToken || playbackState !== "speaking") return;
    currentSegmentIdx += 1;
    playNextBrowserSegment(token, langToUse, rate, voice);
  };

  utterance.onerror = (e) => {
    if (token !== sessionToken) return;
    if (e.error !== "canceled" && e.error !== "interrupted") {
      activeOptions.onError?.(`Speech error: ${e.error}`);
    }
    activeProvider = "none";
    setPlaybackState("idle");
  };

  window.speechSynthesis.speak(utterance);
}

async function playNextBackendSegment(token, shortLang, rate, backendUrl) {
  if (token !== sessionToken || playbackState !== "speaking") return;
  if (currentSegmentIdx >= segmentsQueue.length) {
    cleanupAudioUrl();
    activeProvider = "none";
    setPlaybackState("idle");
    return;
  }

  const segText = segmentsQueue[currentSegmentIdx];
  const root = String(backendUrl || DEFAULT_BACKEND_URL).trim().replace(/\/+$/, "");
  const ttsUrl = `${root}/api/tts?text=${encodeURIComponent(segText)}&lang=${encodeURIComponent(shortLang)}`;

  try {
    const res = await fetch(ttsUrl);
    if (token !== sessionToken || playbackState !== "speaking") return;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    if (token !== sessionToken || playbackState !== "speaking") return;
    if (!blob || blob.size < 100) throw new Error("Empty TTS audio");

    cleanupAudioUrl();
    activeAudioUrl = URL.createObjectURL(blob);
    const audio = activeAudio || new Audio();
    activeAudio = audio;
    audio.src = activeAudioUrl;
    audio.playbackRate = rate;

    audio.onended = () => {
      if (token !== sessionToken || playbackState !== "speaking") return;
      currentSegmentIdx += 1;
      playNextBackendSegment(token, shortLang, rate, backendUrl);
    };
    audio.onerror = () => {
      if (token !== sessionToken) return;
      cleanupAudioUrl();
      activeProvider = "none";
      setPlaybackState("idle");
      activeOptions.onError?.(`Could not play ${shortLang.toUpperCase()} audio from backend.`);
    };

    await audio.play();
  } catch (err) {
    if (token !== sessionToken) return;
    cleanupAudioUrl();
    activeProvider = "none";
    setPlaybackState("idle");
    activeOptions.onError?.(
      `No browser voice installed for ${shortLang.toUpperCase()} and backend TTS failed (${err?.message || "offline"}).`
    );
  }
}

export async function speakText(text, options = {}) {
  const raw = String(text || "").trim();
  if (!raw) {
    return { ok: false, state: "idle", error: "No text to read aloud." };
  }

  // Prime Audio element synchronously inside the user gesture before async translation/fetch
  if (!activeAudio && typeof Audio !== "undefined") {
    try {
      activeAudio = new Audio();
      activeAudio.preload = "auto";
    } catch {
      // ignore audio preload restriction
    }
  }

  await stopSpeech();
  const token = ++sessionToken;
  activeOptions = options || {};

  const rate = Number(options.rate) || 1.0;
  const backendUrl = options.backendUrl || DEFAULT_BACKEND_URL;
  const effectiveLang = resolveEffectiveLanguage(
    options.lang || "auto",
    raw,
    options.pageLangHint || ""
  );
  const shortLang = effectiveLang.split("-")[0].toLowerCase();
  const langLabel = (LANGUAGE_MAP[effectiveLang] || LANGUAGE_MAP["en-US"]).label;

  let textToSpeak = raw;
  const detectedScript = detectScriptLanguage(raw);
  const isAlreadyTargetScript =
    shortLang === "en" ? !/[\u0900-\u0DFF]/.test(raw) : detectedScript === effectiveLang;

  // Translate source text into target speech language when user selects a different language
  if (!isAlreadyTargetScript) {
    try {
      const translated = await translateTextViaBackend(
        backendUrl,
        raw.slice(0, 4500),
        shortLang,
        "auto"
      );
      if (token !== sessionToken) return { ok: false, state: "idle" };
      if (translated && translated.trim()) {
        textToSpeak = translated.trim();
      }
    } catch {
      if (shortLang !== "en" && /[a-zA-Z]{2,}/.test(raw)) {
        options.onNotice?.(
          `Backend translation offline; unable to translate English text into ${langLabel}.`
        );
      }
    }
  }

  const voices = await waitForVoices();
  if (token !== sessionToken) return { ok: false, state: "idle" };

  const matchedVoice = findMatchingVoice(effectiveLang, voices);
  segmentsQueue = splitSegments(textToSpeak, matchedVoice ? 220 : 175);
  currentSegmentIdx = 0;

  if (segmentsQueue.length === 0) {
    return { ok: false, state: "idle" };
  }

  if (matchedVoice) {
    activeProvider = "browser";
    setPlaybackState("speaking");
    options.onNotice?.(`Speaking ${langLabel} via ${matchedVoice.name} (${matchedVoice.lang}).`);
    playNextBrowserSegment(token, effectiveLang, rate, matchedVoice);
    return {
      ok: true,
      state: "speaking",
      effectiveLang,
      provider: "browser",
      voiceName: matchedVoice.name,
    };
  }

  // STRICT RULE: Never silently fall back to an English voice for Indic languages!
  if (shortLang !== "en") {
    activeProvider = "backend-tts";
    setPlaybackState("speaking");
    options.onNotice?.(
      `No browser-native ${langLabel} voice installed — using BrailleBridge Neural TTS (${effectiveLang}).`
    );
    playNextBackendSegment(token, shortLang, rate, backendUrl);
    return {
      ok: true,
      state: "speaking",
      effectiveLang,
      provider: "backend-tts",
    };
  }

  if (isWebSpeechSupported()) {
    activeProvider = "browser";
    setPlaybackState("speaking");
    playNextBrowserSegment(token, effectiveLang, rate, null);
    return { ok: true, state: "speaking", effectiveLang, provider: "browser" };
  }

  return { ok: false, state: "idle", error: "Speech synthesis is unsupported in this browser." };
}

export async function pauseSpeech() {
  if (playbackState !== "speaking") return { ok: false, state: playbackState };
  setPlaybackState("paused");
  if (activeProvider === "browser" && isWebSpeechSupported()) {
    window.speechSynthesis.pause();
  } else if (activeProvider === "backend-tts" && activeAudio) {
    activeAudio.pause();
  }
  return { ok: true, state: playbackState };
}

export async function resumeSpeech() {
  if (playbackState !== "paused") return { ok: false, state: playbackState };
  setPlaybackState("speaking");
  if (activeProvider === "browser" && isWebSpeechSupported()) {
    window.speechSynthesis.resume();
  } else if (activeProvider === "backend-tts" && activeAudio) {
    activeAudio.play().catch(() => {});
  }
  return { ok: true, state: playbackState };
}

export async function stopSpeech() {
  sessionToken += 1;
  segmentsQueue = [];
  currentSegmentIdx = 0;
  activeProvider = "none";
  if (isWebSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  cleanupAudioUrl();
  setPlaybackState("idle");
  return { ok: true, state: "idle" };
}

export async function getSpeechState() {
  return playbackState;
}

export function onSpeechStateChange(handler) {
  stateListener = handler;
  return () => {
    if (stateListener === handler) stateListener = null;
  };
}
