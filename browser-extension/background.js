const DEFAULTS = { enabled: false, rate: 1, fontScale: 1, contrast: false, spacing: false, readingMode: false, apiBaseUrl: "" };
chrome.runtime.onInstalled.addListener(async () => {
  const saved = await chrome.storage.sync.get(Object.keys(DEFAULTS));
  const missing = {};
  for (const [key, value] of Object.entries(DEFAULTS)) if (saved[key] === undefined) missing[key] = value;
  if (Object.keys(missing).length) await chrome.storage.sync.set(missing);
});
