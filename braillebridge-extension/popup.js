import {
  BRAILLE_TABLES,
  translate,
  getRaisedDots,
  describeBrailleDots,
} from "./services/braille.js";
import {
  DEFAULT_BACKEND_URL,
  DEFAULT_SETTINGS,
  checkBackendHealth,
  simplifyText,
  explainSelectedText,
  summarizePageContent,
  saveClipToBackendNotes,
  syncPreferencesToBackend,
} from "./services/api.js";
import {
  LANGUAGE_MAP,
  resolveEffectiveLanguage,
  inspectVoiceAvailability,
  waitForVoices,
  onVoicesLoaded,
  speakText,
  pauseSpeech,
  resumeSpeech,
  stopSpeech,
  getSpeechState,
  onSpeechStateChange,
} from "./services/speech.js";

const state = {
  settings: { ...DEFAULT_SETTINGS },
  pageA11yEnabled: false,
  pageTitle: "Webpage",
  pageUrl: "",
  pageLang: "",
  pageText: "",
  selectionText: "",
  aiOutputText: "",
  aiOutputLang: "en-US",
  brailleResult: null,
  selectedCellIndex: -1,
  speechState: "idle",
  backendOnline: false,
};

function setStatus(message) {
  const el = document.getElementById("status-msg");
  if (el) el.textContent = message;
}

function getEffectiveTargetLanguage(sampleText = "") {
  const basis =
    sampleText ||
    state.selectionText ||
    document.getElementById("inp-braille-source")?.value ||
    state.pageText;
  return resolveEffectiveLanguage(state.settings.speechLang, basis, state.pageLang);
}

function refreshVoiceStatusUI(sampleText = "") {
  const box = document.getElementById("voice-status-box");
  const langLine = document.getElementById("voice-selected-lang");
  const availLine = document.getElementById("voice-availability-msg");
  if (!box || !langLine || !availLine) return;

  const basis =
    sampleText ||
    state.selectionText ||
    document.getElementById("inp-braille-source")?.value ||
    state.pageText;

  const info = inspectVoiceAvailability(
    state.settings.speechLang,
    basis,
    state.pageLang,
    state.backendOnline
  );

  const isAuto = !state.settings.speechLang || state.settings.speechLang === "auto";
  langLine.textContent = isAuto
    ? `Selected: Auto-detect Script → ${info.languageLabel} (${info.resolvedLang})`
    : `Selected: ${info.languageLabel} (${info.resolvedLang})`;

  if (info.warning) {
    box.setAttribute("data-tone", "warning");
    availLine.textContent = info.warning;
  } else {
    box.removeAttribute("data-tone");
    availLine.textContent = info.summary;
  }
}

function detectDominantBrailleTable(text) {
  if (!text) return null;
  const counts = [
    { id: "kn-in-g1", n: (text.match(/[\u0C80-\u0CFF]/g) || []).length },
    { id: "hi-in-g1", n: (text.match(/[\u0900-\u097F]/g) || []).length },
    { id: "ta-in-g1", n: (text.match(/[\u0B80-\u0BFF]/g) || []).length },
    { id: "bn-in-g1", n: (text.match(/[\u0980-\u09FF]/g) || []).length },
  ].sort((a, b) => b.n - a.n);
  return counts[0].n >= 4 ? counts[0].id : null;
}

async function getActiveWebTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error("No active browser tab found.");
  const url = tab.url || "";
  if (/^(chrome|edge|about|chrome-extension|view-source):/i.test(url) || url.includes("chromewebstore.google.com")) {
    throw new Error("Chrome restricts extensions on browser system pages. Open any normal website.");
  }
  return tab;
}

async function injectAndQueryTab(tabId, message) {
  await chrome.scripting.insertCSS({ target: { tabId }, files: ["content.css"] }).catch(() => {});
  await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
  return await chrome.tabs.sendMessage(tabId, message);
}

async function refreshTabContext() {
  try {
    const tab = await getActiveWebTab();
    const resp = await injectAndQueryTab(tab.id, { type: "BB_GET_CONTENT" });
    state.pageTitle = resp?.title || tab.title || "Webpage";
    state.pageUrl = resp?.url || tab.url || "";
    state.pageLang = resp?.pageLang || "";
    state.pageText = resp?.pageText || "";
    state.selectionText = resp?.selection || "";

    if (resp?.a11yState) {
      state.pageA11yEnabled = Boolean(resp.a11yState.enabled);
      if (state.pageA11yEnabled) {
        state.settings.highContrast = Boolean(resp.a11yState.highContrast);
        state.settings.readingMode = Boolean(resp.a11yState.readingMode);
        state.settings.textSpacing = Boolean(resp.a11yState.textSpacing);
        state.settings.fontScale = Number(resp.a11yState.fontScale) || 100;
        syncSettingsControls();
      }
    }
    updateEnableButton();

    const welcomeEl = document.getElementById("welcome-msg");
    if (welcomeEl) {
      let host = "current webpage";
      try {
        host = new URL(state.pageUrl).hostname || host;
      } catch {
        // ignore URL parse
      }
      welcomeEl.textContent = `Active on ${host}`;
    }

    const activeSource = state.selectionText || state.pageText.slice(0, 1200);
    if (activeSource) {
      const textarea = document.getElementById("inp-braille-source");
      if (textarea && !textarea.value) {
        textarea.value = activeSource;
      }
      const detected = detectDominantBrailleTable(activeSource);
      if (detected && BRAILLE_TABLES[detected]) {
        state.settings.brailleTable = detected;
        const sel = document.getElementById("sel-braille-table");
        if (sel) sel.value = detected;
      }
    }

    refreshVoiceStatusUI(activeSource);
    return true;
  } catch (err) {
    setStatus(err?.message || "This page does not allow extension injection.");
    refreshVoiceStatusUI();
    return false;
  }
}

function updateEnableButton() {
  const btn = document.getElementById("btn-toggle-a11y");
  const lbl = document.getElementById("lbl-toggle-a11y");
  if (!btn || !lbl) return;
  btn.setAttribute("aria-pressed", String(state.pageA11yEnabled));
  lbl.textContent = state.pageA11yEnabled ? "Disable Accessibility" : "Enable Accessibility";
}

function updateSpeechControls() {
  const playBtn = document.getElementById("btn-tts-play");
  const pauseBtn = document.getElementById("btn-tts-pause");
  const resumeBtn = document.getElementById("btn-tts-resume");
  const stopBtn = document.getElementById("btn-tts-stop");
  const tag = document.getElementById("tts-state-label");

  const speaking = state.speechState === "speaking";
  const paused = state.speechState === "paused";
  if (playBtn) playBtn.disabled = speaking;
  if (pauseBtn) pauseBtn.disabled = !speaking;
  if (resumeBtn) resumeBtn.disabled = !paused;
  if (stopBtn) stopBtn.disabled = !speaking && !paused;
  if (tag) tag.textContent = speaking ? "Speaking" : paused ? "Paused" : "Idle";
}

function syncSettingsControls() {
  const chkContrast = document.getElementById("chk-high-contrast");
  const chkReading = document.getElementById("chk-reading-mode");
  const chkSpacing = document.getElementById("chk-text-spacing");
  const rngScale = document.getElementById("rng-font-scale");
  const lblScale = document.getElementById("lbl-font-scale");
  const selLang = document.getElementById("sel-voice-lang");
  const selSpeed = document.getElementById("sel-speech-speed");
  const selTable = document.getElementById("sel-braille-table");

  if (chkContrast) chkContrast.checked = Boolean(state.settings.highContrast);
  if (chkReading) chkReading.checked = Boolean(state.settings.readingMode);
  if (chkSpacing) chkSpacing.checked = Boolean(state.settings.textSpacing);
  if (rngScale) rngScale.value = String(state.settings.fontScale || 100);
  if (lblScale) lblScale.textContent = `${state.settings.fontScale || 100}%`;
  if (selLang) selLang.value = state.settings.speechLang || "auto";
  if (selSpeed) selSpeed.value = String(state.settings.speechSpeed || 1);
  if (selTable) selTable.value = state.settings.brailleTable || "en-ueb-g1";
}

async function applyAccessibilityToPage(enabled) {
  try {
    const tab = await getActiveWebTab();
    state.pageA11yEnabled = enabled;
    updateEnableButton();

    await injectAndQueryTab(tab.id, {
      type: enabled ? "BB_APPLY_A11Y" : "BB_RESET_A11Y",
      settings: {
        enabled,
        highContrast: state.settings.highContrast,
        readingMode: state.settings.readingMode,
        textSpacing: state.settings.textSpacing,
        fontScale: state.settings.fontScale,
        cvdMode: state.settings.cvdMode,
      },
    });

    setStatus(
      enabled
        ? "Accessibility enhancements enabled on this page."
        : "Page accessibility overrides disabled."
    );
  } catch (err) {
    state.pageA11yEnabled = false;
    updateEnableButton();
    setStatus(err?.message || "Cannot modify this webpage.");
  }
}

function showAiOutput(heading, text, providerTag, langCode) {
  state.aiOutputText = text;
  state.aiOutputLang = langCode || "en-US";
  const card = document.getElementById("ai-output-card");
  const h = document.getElementById("ai-output-heading");
  const tag = document.getElementById("ai-provider-tag");
  const body = document.getElementById("ai-output-body");
  if (card) card.classList.remove("hidden");
  if (h) h.textContent = heading;
  if (tag) tag.textContent = `${providerTag} · ${langCode}`;
  if (body) body.textContent = text;
}

function renderCellInspector(char) {
  const box = document.getElementById("braille-inspector");
  const grid = document.getElementById("inspector-dots-grid");
  const charEl = document.getElementById("inspector-char");
  const descEl = document.getElementById("inspector-dots-desc");
  if (!box || !grid || !charEl || !descEl) return;

  if (!char) {
    box.classList.add("hidden");
    return;
  }

  const raised = getRaisedDots(char);
  box.classList.remove("hidden");
  charEl.textContent = `Cell ${char}`;
  descEl.textContent = describeBrailleDots(char);

  grid.textContent = "";
  for (const dotNum of [1, 4, 2, 5, 3, 6]) {
    const pip = document.createElement("span");
    pip.className = raised.includes(dotNum) ? "dot-pip active" : "dot-pip";
    grid.appendChild(pip);
  }
}

function renderBrailleOutput() {
  const out = document.getElementById("braille-output-box");
  const countEl = document.getElementById("braille-cell-count");
  if (!out || !countEl) return;

  out.textContent = "";
  if (!state.brailleResult || !state.brailleResult.success) {
    countEl.textContent = "0 cells";
    const hint = document.createElement("span");
    hint.style.fontSize = "11px";
    hint.style.fontFamily = "inherit";
    hint.style.color = "var(--muted)";
    hint.textContent = "Click Convert to Braille to display Unicode Braille.";
    out.appendChild(hint);
    renderCellInspector(null);
    return;
  }

  countEl.textContent = `${state.brailleResult.cellCount} cells`;
  const chars = Array.from(state.brailleResult.brailleText);
  chars.slice(0, 1200).forEach((ch, idx) => {
    if (ch === "\n") {
      const br = document.createElement("span");
      br.style.flexBasis = "100%";
      br.style.height = "3px";
      out.appendChild(br);
      return;
    }
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      idx === state.selectedCellIndex ? "braille-cell-btn selected" : "braille-cell-btn";
    btn.textContent = ch === " " ? "\u00A0" : ch;
    btn.setAttribute("aria-label", `Cell ${idx + 1}: ${describeBrailleDots(ch)}`);
    btn.addEventListener("click", () => {
      state.selectedCellIndex = idx;
      renderBrailleOutput();
      renderCellInspector(ch);
    });
    out.appendChild(btn);
  });
}

function convertSourceToBraille(customText) {
  const textarea = document.getElementById("inp-braille-source");
  const text = (customText ?? textarea?.value ?? "").trim();
  if (!text) {
    setStatus("Select text on the page or enter text to convert to Braille.");
    return;
  }
  if (textarea && customText !== undefined) {
    textarea.value = customText;
  }
  const detected = detectDominantBrailleTable(text);
  if (detected && state.settings.brailleTable.startsWith("en-")) {
    state.settings.brailleTable = detected;
    const sel = document.getElementById("sel-braille-table");
    if (sel) sel.value = detected;
  }

  const res = translate(text, state.settings.brailleTable);
  state.brailleResult = res;
  state.selectedCellIndex = -1;
  renderBrailleOutput();
  if (res.success) {
    setStatus(`Converted ${res.cellCount} Braille cells (${res.tableUsed}).`);
  } else {
    setStatus(res.error || "Braille conversion failed.");
  }
}

async function speakInConfiguredLanguage(text, langOverride) {
  const targetLang = langOverride || state.settings.speechLang || "auto";
  const resolved = resolveEffectiveLanguage(targetLang, text, state.pageLang);
  const label = (LANGUAGE_MAP[resolved] || LANGUAGE_MAP["en-US"]).label;
  setStatus(`Preparing ${label} voice…`);

  const resp = await speakText(text, {
    lang: targetLang,
    rate: state.settings.speechSpeed,
    backendUrl: state.settings.backendUrl,
    pageLangHint: state.pageLang,
    onNotice: (msg) => setStatus(msg),
    onError: (errMsg) => setStatus(errMsg),
  });

  state.speechState = resp?.state || "idle";
  updateSpeechControls();
  refreshVoiceStatusUI(text);
}

async function handleReadText(preferSelection) {
  await refreshTabContext();
  const text = preferSelection
    ? state.selectionText
    : state.selectionText || state.pageText;

  if (!text.trim()) {
    setStatus(
      preferSelection
        ? "Highlight text on the webpage first, or click Read Page Aloud."
        : "No readable text found on this webpage."
    );
    return;
  }

  await speakInConfiguredLanguage(text);
}

async function handleSimplifySelection() {
  await refreshTabContext();
  const target = (
    state.selectionText ||
    document.getElementById("inp-braille-source")?.value ||
    ""
  ).trim();
  if (!target) {
    setStatus("Select text on the webpage or enter text in the box first.");
    return;
  }

  const targetLanguage = getEffectiveTargetLanguage(target);
  const langLabel = (LANGUAGE_MAP[targetLanguage] || LANGUAGE_MAP["en-US"]).label;
  setStatus(`Simplifying text in ${langLabel}…`);

  const res = await simplifyText(state.settings.backendUrl, target, targetLanguage);
  showAiOutput(
    "Simplified Text",
    res.text,
    res.offlineFallback ? "Local Fallback" : res.provider,
    targetLanguage
  );
  setStatus(
    res.offlineFallback
      ? "Simplified using local fallback (backend offline)."
      : `Simplified in ${langLabel} via BrailleBridge backend.`
  );
}

async function handleExplainSelection() {
  await refreshTabContext();
  const target = (
    state.selectionText ||
    document.getElementById("inp-braille-source")?.value ||
    ""
  ).trim();
  if (!target) {
    setStatus("Select a term or passage on the webpage first.");
    return;
  }

  const targetLanguage = getEffectiveTargetLanguage(target);
  const langLabel = (LANGUAGE_MAP[targetLanguage] || LANGUAGE_MAP["en-US"]).label;
  setStatus(`Explaining selected text in ${langLabel}…`);

  const res = await explainSelectedText(
    state.settings.backendUrl,
    target,
    state.pageText || target,
    targetLanguage
  );
  showAiOutput(
    "AI Explanation",
    res.text,
    res.offlineFallback ? "Local Fallback" : res.provider,
    targetLanguage
  );
  setStatus(
    res.offlineFallback
      ? "Explanation generated locally (backend offline)."
      : `Explanation ready in ${langLabel} via BrailleBridge backend.`
  );
}

async function handleSummarizePage() {
  await refreshTabContext();
  const content = (state.pageText || state.selectionText || "").trim();
  if (!content) {
    setStatus("No readable webpage content found to summarize.");
    return;
  }

  const targetLanguage = getEffectiveTargetLanguage(content);
  const langLabel = (LANGUAGE_MAP[targetLanguage] || LANGUAGE_MAP["en-US"]).label;
  setStatus(`Summarizing webpage in ${langLabel}…`);

  const res = await summarizePageContent(
    state.settings.backendUrl,
    content,
    state.pageTitle,
    targetLanguage
  );
  showAiOutput(
    `Page Summary (${res.originalWords || content.split(/\s+/).length} words)`,
    res.text,
    res.offlineFallback ? "Local Fallback" : res.provider,
    targetLanguage
  );
  setStatus(
    res.offlineFallback
      ? "Summary generated locally (backend offline)."
      : `Webpage summary ready in ${langLabel} via BrailleBridge backend.`
  );
}

function saveSettingsStorage() {
  chrome.storage.sync.set({ bbSettings: state.settings }).catch(() => {});
  chrome.storage.local.set({ bbSettings: state.settings }).catch(() => {});
  if (state.backendOnline) {
    syncPreferencesToBackend(state.settings.backendUrl, {
      isHighContrast: state.settings.highContrast,
      colorVisionMode: state.settings.cvdMode,
      fontScale: Number((state.settings.fontScale / 100).toFixed(2)),
      speechSpeed: state.settings.speechSpeed,
      preferredLanguage:
        state.settings.speechLang === "auto" ? "en-US" : state.settings.speechLang,
    }).catch(() => {});
  }
}

function openMainApp(page = "home", importText = "") {
  const base = String(state.settings.backendUrl || DEFAULT_BACKEND_URL).replace(/\/+$/, "");
  let url = `${base}/?page=${encodeURIComponent(page)}`;
  if (importText.trim()) {
    const payload = {
      title: state.pageTitle || "Webpage Clip",
      text: importText.trim().slice(0, 12000),
      tableId: state.settings.brailleTable,
    };
    url += `#bb-import=${encodeURIComponent(JSON.stringify(payload))}`;
  }
  chrome.tabs.create({ url });
}

function bindEvents() {
  document.getElementById("btn-popup-contrast")?.addEventListener("click", () => {
    state.settings.popupHighContrast = !state.settings.popupHighContrast;
    document.documentElement.classList.toggle("high-contrast", state.settings.popupHighContrast);
    document
      .getElementById("btn-popup-contrast")
      ?.setAttribute("aria-pressed", String(state.settings.popupHighContrast));
    saveSettingsStorage();
  });

  document.getElementById("btn-toggle-a11y")?.addEventListener("click", () => {
    applyAccessibilityToPage(!state.pageA11yEnabled);
  });

  document.getElementById("btn-read-page")?.addEventListener("click", () => handleReadText(false));
  document.getElementById("btn-read-selection")?.addEventListener("click", () => handleReadText(true));
  document.getElementById("btn-simplify-selection")?.addEventListener("click", handleSimplifySelection);
  document.getElementById("btn-explain-selection")?.addEventListener("click", handleExplainSelection);
  document.getElementById("btn-summarize-page")?.addEventListener("click", handleSummarizePage);

  document.getElementById("btn-save-clip")?.addEventListener("click", async () => {
    const text = (
      state.selectionText ||
      document.getElementById("inp-braille-source")?.value ||
      state.pageText.slice(0, 4000)
    ).trim();
    if (!text) {
      setStatus("No content available to save.");
      return;
    }
    try {
      await saveClipToBackendNotes(state.settings.backendUrl, state.pageTitle, text);
      setStatus("Saved webpage clip to BrailleBridge Study Notes.");
    } catch {
      setStatus("Could not reach backend to save note. Start the BrailleBridge server.");
    }
  });

  document.getElementById("btn-tts-play")?.addEventListener("click", () => {
    const boxText = (document.getElementById("inp-braille-source")?.value || "").trim();
    const target = boxText || state.selectionText || state.pageText;
    if (!target) {
      setStatus("No text available to read aloud.");
      return;
    }
    speakInConfiguredLanguage(target);
  });

  document.getElementById("btn-tts-pause")?.addEventListener("click", () => {
    pauseSpeech().then((r) => {
      state.speechState = r?.state || "paused";
      updateSpeechControls();
    });
  });

  document.getElementById("btn-tts-resume")?.addEventListener("click", () => {
    resumeSpeech().then((r) => {
      state.speechState = r?.state || "speaking";
      updateSpeechControls();
    });
  });

  document.getElementById("btn-tts-stop")?.addEventListener("click", () => {
    stopSpeech().then(() => {
      state.speechState = "idle";
      updateSpeechControls();
      setStatus("Speech stopped.");
    });
  });

  document.getElementById("sel-voice-lang")?.addEventListener("change", (e) => {
    state.settings.speechLang = e.target.value;
    saveSettingsStorage();
    refreshVoiceStatusUI();
  });

  document.getElementById("sel-speech-speed")?.addEventListener("change", (e) => {
    state.settings.speechSpeed = Number(e.target.value) || 1.0;
    saveSettingsStorage();
  });

  document.getElementById("inp-braille-source")?.addEventListener("input", () => {
    if (state.settings.speechLang === "auto") {
      refreshVoiceStatusUI(document.getElementById("inp-braille-source")?.value || "");
    }
  });

  document.getElementById("btn-speak-ai")?.addEventListener("click", () => {
    if (!state.aiOutputText) return;
    const chosenLang =
      state.settings.speechLang && state.settings.speechLang !== "auto"
        ? state.settings.speechLang
        : state.aiOutputLang;
    speakInConfiguredLanguage(state.aiOutputText, chosenLang);
  });

  document.getElementById("btn-copy-ai")?.addEventListener("click", async () => {
    if (!state.aiOutputText) return;
    try {
      await navigator.clipboard.writeText(state.aiOutputText);
      setStatus("Copied AI response to clipboard.");
    } catch {
      setStatus("Clipboard access blocked.");
    }
  });

  document.getElementById("sel-braille-table")?.addEventListener("change", (e) => {
    state.settings.brailleTable = e.target.value;
    saveSettingsStorage();
    if (document.getElementById("inp-braille-source")?.value.trim()) {
      convertSourceToBraille();
    }
  });

  document.getElementById("btn-convert-braille")?.addEventListener("click", () => {
    convertSourceToBraille();
  });

  document.getElementById("btn-speak-dots")?.addEventListener("click", () => {
    const desc = document.getElementById("inspector-dots-desc")?.textContent;
    if (desc) speakInConfiguredLanguage(desc, "en-US");
  });

  document.getElementById("btn-copy-braille")?.addEventListener("click", async () => {
    if (!state.brailleResult?.brailleText) {
      setStatus("Convert text to Braille first.");
      return;
    }
    try {
      await navigator.clipboard.writeText(state.brailleResult.brailleText);
      setStatus("Copied Braille output to clipboard.");
    } catch {
      setStatus("Clipboard access blocked.");
    }
  });

  document.getElementById("btn-download-brf")?.addEventListener("click", () => {
    if (!state.brailleResult?.brailleText) convertSourceToBraille();
    if (!state.brailleResult?.brailleText) return;
    const blob = new Blob([state.brailleResult.brailleText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${state.settings.brailleTable}_webpage.brf`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus("Downloaded .brf Braille file.");
  });

  document.getElementById("btn-send-study")?.addEventListener("click", () => {
    const text = (
      document.getElementById("inp-braille-source")?.value ||
      state.selectionText ||
      state.pageText
    ).trim();
    openMainApp("study", text);
  });

  const onA11yControlChange = () => {
    state.settings.highContrast = Boolean(document.getElementById("chk-high-contrast")?.checked);
    state.settings.readingMode = Boolean(document.getElementById("chk-reading-mode")?.checked);
    state.settings.textSpacing = Boolean(document.getElementById("chk-text-spacing")?.checked);
    state.settings.fontScale = Number(document.getElementById("rng-font-scale")?.value) || 100;
    const lbl = document.getElementById("lbl-font-scale");
    if (lbl) lbl.textContent = `${state.settings.fontScale}%`;
    saveSettingsStorage();
    applyAccessibilityToPage(true);
  };

  document.getElementById("chk-high-contrast")?.addEventListener("change", onA11yControlChange);
  document.getElementById("chk-reading-mode")?.addEventListener("change", onA11yControlChange);
  document.getElementById("chk-text-spacing")?.addEventListener("change", onA11yControlChange);
  document.getElementById("rng-font-scale")?.addEventListener("input", onA11yControlChange);

  document.getElementById("btn-open-options")?.addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });

  document.getElementById("btn-open-main-app")?.addEventListener("click", () => {
    openMainApp("home");
  });
}

async function init() {
  const tableSelect = document.getElementById("sel-braille-table");
  if (tableSelect) {
    for (const t of Object.values(BRAILLE_TABLES)) {
      const opt = document.createElement("option");
      opt.value = t.id;
      opt.textContent = `${t.name} (${t.table})`;
      tableSelect.appendChild(opt);
    }
  }

  const stored = await chrome.storage.sync.get("bbSettings").catch(() => ({}));
  const localStored = await chrome.storage.local.get(["bbSettings", "bbPendingAction"]).catch(() => ({}));
  const merged = stored?.bbSettings || localStored?.bbSettings;
  if (merged) {
    state.settings = { ...DEFAULT_SETTINGS, ...merged };
  }

  document.documentElement.classList.toggle("high-contrast", Boolean(state.settings.popupHighContrast));
  document
    .getElementById("btn-popup-contrast")
    ?.setAttribute("aria-pressed", String(Boolean(state.settings.popupHighContrast)));

  syncSettingsControls();
  bindEvents();
  renderBrailleOutput();

  onSpeechStateChange((nextState) => {
    state.speechState = nextState;
    updateSpeechControls();
  });
  onVoicesLoaded(() => refreshVoiceStatusUI());
  await waitForVoices();

  state.speechState = await getSpeechState();
  updateSpeechControls();

  const health = await checkBackendHealth(state.settings.backendUrl);
  state.backendOnline = Boolean(health.connected);
  const badge = document.getElementById("backend-badge");
  if (badge) {
    badge.dataset.online = String(state.backendOnline);
    badge.textContent = state.backendOnline ? "Connected" : "Offline Mode";
  }

  refreshVoiceStatusUI();
  await refreshTabContext();

  const pending = localStored?.bbPendingAction;
  if (pending?.text && Date.now() - (pending.updatedAt || 0) < 60000) {
    chrome.storage.local.remove("bbPendingAction").catch(() => {});
    if (pending.action === "simplify") {
      state.selectionText = pending.text;
      await handleSimplifySelection();
    } else if (pending.action === "speak") {
      await speakInConfiguredLanguage(pending.text);
    } else {
      convertSourceToBraille(pending.text);
    }
  }
}

init();
