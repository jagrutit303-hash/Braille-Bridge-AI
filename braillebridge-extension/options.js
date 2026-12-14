import { BRAILLE_TABLES } from "./services/braille.js";
import {
  DEFAULT_BACKEND_URL,
  DEFAULT_SETTINGS,
  checkBackendHealth,
  fetchBackendPreferences,
  syncPreferencesToBackend,
} from "./services/api.js";
import {
  inspectVoiceAvailability,
  waitForVoices,
  onVoicesLoaded,
} from "./services/speech.js";

let currentSettings = { ...DEFAULT_SETTINGS };

function setStatus(message) {
  const el = document.getElementById("opt-status");
  if (el) el.textContent = message;
}

function updateVoiceDiagnosticLine() {
  const el = document.getElementById("opt-voice-info");
  if (!el) return;
  const selectedLang = document.getElementById("opt-speech-lang")?.value || "auto";
  const info = inspectVoiceAvailability(selectedLang, "", "", true);
  el.textContent = info.warning
    ? `${info.languageLabel} (${info.resolvedLang}): ${info.warning}`
    : `${info.languageLabel} (${info.resolvedLang}): ${info.summary}`;
}

function populateForm(settings) {
  document.getElementById("opt-high-contrast").checked = Boolean(settings.highContrast);
  document.getElementById("opt-reading-mode").checked = Boolean(settings.readingMode);
  document.getElementById("opt-text-spacing").checked = Boolean(settings.textSpacing);
  document.getElementById("opt-font-scale").value = String(settings.fontScale || 100);
  document.getElementById("opt-font-scale-val").textContent = `${settings.fontScale || 100}%`;
  document.getElementById("opt-cvd-mode").value = settings.cvdMode || "standard";
  document.getElementById("opt-speech-lang").value = settings.speechLang || "auto";
  document.getElementById("opt-speech-speed").value = String(settings.speechSpeed || 1);
  document.getElementById("opt-braille-table").value = settings.brailleTable || "en-ueb-g1";
  document.getElementById("opt-backend-url").value = settings.backendUrl || DEFAULT_BACKEND_URL;
  updateVoiceDiagnosticLine();
}

function readForm() {
  return {
    ...currentSettings,
    highContrast: document.getElementById("opt-high-contrast").checked,
    readingMode: document.getElementById("opt-reading-mode").checked,
    textSpacing: document.getElementById("opt-text-spacing").checked,
    fontScale: Number(document.getElementById("opt-font-scale").value) || 100,
    cvdMode: document.getElementById("opt-cvd-mode").value || "standard",
    speechLang: document.getElementById("opt-speech-lang").value || "auto",
    speechSpeed: Number(document.getElementById("opt-speech-speed").value) || 1.0,
    brailleTable: document.getElementById("opt-braille-table").value || "en-ueb-g1",
    backendUrl: document.getElementById("opt-backend-url").value.trim() || DEFAULT_BACKEND_URL,
  };
}

async function saveSettings(settings) {
  currentSettings = settings;
  await chrome.storage.sync.set({ bbSettings: settings }).catch(() => {});
  await chrome.storage.local.set({ bbSettings: settings }).catch(() => {});
  setStatus("Saved settings to Chrome storage.");
}

async function init() {
  const tableSelect = document.getElementById("opt-braille-table");
  for (const t of Object.values(BRAILLE_TABLES)) {
    const opt = document.createElement("option");
    opt.value = t.id;
    opt.textContent = `${t.name} (${t.table})`;
    tableSelect.appendChild(opt);
  }

  const syncData = await chrome.storage.sync.get("bbSettings").catch(() => ({}));
  const localData = await chrome.storage.local.get("bbSettings").catch(() => ({}));
  const loaded = syncData?.bbSettings || localData?.bbSettings;
  if (loaded) {
    currentSettings = { ...DEFAULT_SETTINGS, ...loaded };
  }
  populateForm(currentSettings);
  onVoicesLoaded(() => updateVoiceDiagnosticLine());
  await waitForVoices();
  updateVoiceDiagnosticLine();

  document.getElementById("opt-speech-lang")?.addEventListener("change", () => {
    updateVoiceDiagnosticLine();
  });

  document.getElementById("opt-font-scale")?.addEventListener("input", (e) => {
    document.getElementById("opt-font-scale-val").textContent = `${e.target.value}%`;
  });

  document.getElementById("btn-save-settings")?.addEventListener("click", async () => {
    const next = readForm();
    await saveSettings(next);
  });

  document.getElementById("btn-reset-settings")?.addEventListener("click", async () => {
    currentSettings = { ...DEFAULT_SETTINGS };
    populateForm(currentSettings);
  onVoicesLoaded(() => updateVoiceDiagnosticLine());
  await waitForVoices();
  updateVoiceDiagnosticLine();

  document.getElementById("opt-speech-lang")?.addEventListener("change", () => {
    updateVoiceDiagnosticLine();
  });
    await saveSettings(currentSettings);
    setStatus("Reset all settings to defaults.");
  });

  document.getElementById("btn-test-backend")?.addEventListener("click", async () => {
    const url = document.getElementById("opt-backend-url").value.trim() || DEFAULT_BACKEND_URL;
    setStatus(`Checking ${url}/api/health…`);
    const res = await checkBackendHealth(url);
    if (res.connected) {
      setStatus(
        `Connected to BrailleBridge backend (${res.aiConfigured ? "AI ready" : "rule-based mode"}, ${res.supabaseConnected ? "Cloud sync active" : "local DB active"}).`
      );
    } else {
      setStatus(`Backend unreachable at ${url} (${res.error || "offline"}). Offline fallback remains active.`);
    }
  });

  document.getElementById("btn-pull-prefs")?.addEventListener("click", async () => {
    const url = document.getElementById("opt-backend-url").value.trim() || DEFAULT_BACKEND_URL;
    try {
      const prefs = await fetchBackendPreferences(url);
      if (!prefs) throw new Error("No preferences returned");
      const merged = {
        ...readForm(),
        highContrast: Boolean(prefs.isHighContrast),
        cvdMode: prefs.colorVisionMode || "standard",
        fontScale: Math.max(100, Math.min(160, Math.round((Number(prefs.fontScale) || 1) * 100))),
        speechSpeed: Number(prefs.speechSpeed) || 1.0,
        speechLang: prefs.preferredLanguage || "auto",
      };
      populateForm(merged);
      await saveSettings(merged);
      setStatus("Imported preferences from main BrailleBridge AI app.");
    } catch (err) {
      setStatus(`Could not import preferences: ${err?.message || "Backend offline"}`);
    }
  });

  document.getElementById("btn-push-prefs")?.addEventListener("click", async () => {
    const next = readForm();
    await saveSettings(next);
    try {
      await syncPreferencesToBackend(next.backendUrl, {
        isHighContrast: next.highContrast,
        colorVisionMode: next.cvdMode,
        fontScale: Number((next.fontScale / 100).toFixed(2)),
        speechSpeed: next.speechSpeed,
        preferredLanguage: next.speechLang === "auto" ? "en-US" : next.speechLang,
      });
      setStatus("Synchronized settings to main BrailleBridge AI backend & database.");
    } catch (err) {
      setStatus(`Saved locally, but backend sync failed: ${err?.message || "Backend offline"}`);
    }
  });

  document.getElementById("btn-open-app")?.addEventListener("click", () => {
    const url = (document.getElementById("opt-backend-url").value.trim() || DEFAULT_BACKEND_URL).replace(/\/+$/, "");
    chrome.tabs.create({ url });
  });
}

init();
