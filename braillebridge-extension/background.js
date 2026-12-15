import { DEFAULT_BACKEND_URL, translateTextViaBackend } from "./services/api.js";
import { resolveEffectiveLanguage, detectScriptLanguage } from "./services/speech.js";

const MENU_READ_SELECTION = "bb-read-selection";
const MENU_BRAILLE_SELECTION = "bb-braille-selection";
const MENU_SIMPLIFY_SELECTION = "bb-simplify-selection";

let bgChunks = [];
let bgIndex = 0;
let bgLang = "en-US";
let bgRate = 1.0;
let bgVoiceName = undefined;
let bgState = "idle";
let bgSessionToken = 0;

function splitBgChunks(text, maxLen = 1200) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?।॥])\s+/);
  const chunks = [];
  let buf = "";
  for (const s of sentences) {
    if ((buf + " " + s).trim().length <= maxLen) {
      buf = (buf + " " + s).trim();
    } else {
      if (buf) chunks.push(buf);
      buf = s;
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

function getStrictChromeTtsVoice(targetLang) {
  return new Promise((resolve) => {
    chrome.tts.getVoices((voices = []) => {
      const targetNorm = String(targetLang || "en-US").toLowerCase().replace(/_/g, "-");
      const targetPrimary = targetNorm.split("-")[0];
      const compatible = voices.filter((v) => {
        const vPrimary = (v.lang || "").toLowerCase().replace(/_/g, "-").split("-")[0];
        return vPrimary === targetPrimary;
      });
      if (compatible.length === 0) {
        resolve(null);
        return;
      }
      const exact = compatible.find(
        (v) => (v.lang || "").toLowerCase().replace(/_/g, "-") === targetNorm
      );
      resolve(exact || compatible[0]);
    });
  });
}

function speakNextBgChunk(sessionToken) {
  if (sessionToken !== bgSessionToken || bgState !== "speaking" || bgIndex >= bgChunks.length) {
    if (sessionToken === bgSessionToken) {
      bgState = "idle";
      bgChunks = [];
      bgIndex = 0;
    }
    return;
  }

  chrome.tts.speak(bgChunks[bgIndex], {
    lang: bgLang,
    rate: bgRate,
    voiceName: bgVoiceName,
    enqueue: false,
    onEvent: (event) => {
      if (sessionToken !== bgSessionToken) return;
      if (event.type === "end" && bgState === "speaking") {
        bgIndex += 1;
        speakNextBgChunk(sessionToken);
      } else if (event.type === "error" || event.type === "cancelled" || event.type === "interrupted") {
        bgState = "idle";
      }
    },
  });
}

async function speakSelectionInBackground(text, tab) {
  const stored = await chrome.storage.sync.get("bbSettings").catch(() => ({}));
  const settings = stored?.bbSettings || {};
  const selectedLang = settings.speechLang || "auto";
  const rate = Number(settings.speechSpeed) || 1.0;
  const backendUrl = settings.backendUrl || DEFAULT_BACKEND_URL;
  const effectiveLang = resolveEffectiveLanguage(selectedLang, text, "");
  const shortLang = effectiveLang.split("-")[0].toLowerCase();

  let finalText = text;
  if (shortLang !== "en" && detectScriptLanguage(text) !== effectiveLang) {
    try {
      finalText = await translateTextViaBackend(backendUrl, text.slice(0, 3000), shortLang, "auto");
    } catch {
      // continue to voice check
    }
  }

  const matchedVoice = await getStrictChromeTtsVoice(effectiveLang);
  if (matchedVoice || shortLang === "en") {
    const token = ++bgSessionToken;
    chrome.tts.stop();
    bgChunks = splitBgChunks(finalText);
    bgIndex = 0;
    bgLang = effectiveLang;
    bgRate = rate;
    bgVoiceName = matchedVoice?.voiceName;
    bgState = "speaking";
    speakNextBgChunk(token);
    return;
  }

  // No browser TTS voice for Indic language: open popup so backend Neural TTS plays directly
  await chrome.storage.local.set({
    bbPendingAction: {
      action: "speak",
      text: finalText,
      title: tab?.title || "Webpage Selection",
      url: tab?.url || "",
      updatedAt: Date.now(),
    },
  });
  if (chrome.action?.openPopup) {
    chrome.action.openPopup().catch(() => {});
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_READ_SELECTION,
      title: "BrailleBridge: Read Selection Aloud",
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: MENU_BRAILLE_SELECTION,
      title: "BrailleBridge: Convert Selection to Braille",
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: MENU_SIMPLIFY_SELECTION,
      title: "BrailleBridge: Simplify Selected Text",
      contexts: ["selection"],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const selected = (info.selectionText || "").trim();
  if (!selected) return;

  if (info.menuItemId === MENU_READ_SELECTION) {
    speakSelectionInBackground(selected, tab);
    return;
  }

  const pendingAction =
    info.menuItemId === MENU_SIMPLIFY_SELECTION ? "simplify" : "braille";

  chrome.storage.local.set({
    bbPendingAction: {
      action: pendingAction,
      text: selected,
      title: tab?.title || "Webpage Selection",
      url: tab?.url || "",
      updatedAt: Date.now(),
    },
  });

  if (chrome.action?.openPopup) {
    chrome.action.openPopup().catch(() => {});
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "read-selection") return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url || /^(chrome|edge|about|chrome-extension):/i.test(tab.url)) {
      return;
    }
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    const resp = await chrome.tabs.sendMessage(tab.id, { type: "BB_GET_CONTENT" });
    const text = (resp?.selection || resp?.pageText || "").trim();
    if (text) speakSelectionInBackground(text, tab);
  } catch {
    // Restricted page
  }
});
