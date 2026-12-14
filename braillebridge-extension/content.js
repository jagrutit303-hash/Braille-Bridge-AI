(() => {
  if (window.__brailleBridgeContentLoaded) return;
  window.__brailleBridgeContentLoaded = true;

  const BADGE_ID = "bb-ext-status-badge";
  const ALL_CVD_CLASSES = [
    "bb-ext-cvd-standard",
    "bb-ext-cvd-deuteranopia",
    "bb-ext-cvd-tritanopia",
    "bb-ext-cvd-monochrome",
  ];

  function isElementVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    const style = window.getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      Number(style.opacity) === 0
    ) {
      return false;
    }
    return true;
  }

  function findBestContentContainer() {
    // 1. Specialized reliable selectors (Wikipedia, Google Search, semantic HTML5)
    const explicitSelectors = [
      "#mw-content-text .mw-parser-output",
      "#search #rso",
      "#center_col",
      "article",
      "main",
      "[role='main']",
      ".post-content",
      ".entry-content",
      ".article-body",
      "#main-content",
      "#content",
    ];

    for (const sel of explicitSelectors) {
      const candidates = Array.from(document.querySelectorAll(sel));
      for (const el of candidates) {
        if (!isElementVisible(el)) continue;
        const len = (el.innerText || "").trim().length;
        if (len >= 120) return el;
      }
    }

    // 2. Fallback: find container with highest paragraph text density
    let bestEl = document.body;
    let bestScore = 0;
    const blocks = document.querySelectorAll("section, div");
    for (let i = 0; i < Math.min(blocks.length, 250); i++) {
      const el = blocks[i];
      if (!isElementVisible(el)) continue;
      if (el.closest("nav, header, footer, aside, [role='navigation'], [role='banner']")) {
        continue;
      }
      const pTextLen = Array.from(el.querySelectorAll(":scope > p, :scope > h1, :scope > h2, :scope > li"))
        .map((child) => (child.innerText || "").trim().length)
        .reduce((a, b) => a + b, 0);
      if (pTextLen > bestScore) {
        bestScore = pTextLen;
        bestEl = el;
      }
    }
    return bestEl || document.body;
  }

  function extractReadablePageText() {
    const root = findBestContentContainer();
    if (!root) return "";

    const clone = root.cloneNode(true);
    const noiseSelectors = [
      "script",
      "style",
      "noscript",
      "svg",
      "iframe",
      "nav",
      "footer",
      "aside",
      "[role='navigation']",
      "[role='banner']",
      "[aria-hidden='true']",
      ".mw-editsection",
      ".navbox",
      ".reflist",
      "sup.reference",
      ".mw-jump-link",
      ".advertisement",
      "[class*='cookie']",
      `#${BADGE_ID}`,
    ];

    clone.querySelectorAll(noiseSelectors.join(",")).forEach((node) => node.remove());

    const raw = (clone.innerText || clone.textContent || "").trim();
    return raw
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line.replace(/[ \t]{2,}/g, " ").trim())
      .filter((line) => line.length > 0)
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .slice(0, 20000);
  }

  function updateStatusBadge(enabled) {
    const existing = document.getElementById(BADGE_ID);
    if (!enabled) {
      if (existing) existing.remove();
      return;
    }
    if (!existing) {
      const badge = document.createElement("button");
      badge.id = BADGE_ID;
      badge.type = "button";
      badge.textContent = "BrailleBridge Active · Click to Reset";
      badge.setAttribute("aria-label", "BrailleBridge Accessibility Active. Click to disable page overrides.");
      badge.addEventListener("click", () => {
        applyAccessibilityState({ enabled: false });
      });
      document.body.appendChild(badge);
    }
  }

  function applyAccessibilityState(settings) {
    const html = document.documentElement;
    const enabled = Boolean(settings?.enabled);

    html.classList.toggle("bb-ext-enabled", enabled);
    html.classList.remove(...ALL_CVD_CLASSES);

    if (!enabled) {
      html.classList.remove(
        "bb-ext-high-contrast",
        "bb-ext-reading-mode",
        "bb-ext-spacing",
        "bb-ext-font-scaled"
      );
      html.style.removeProperty("--bb-ext-font-scale");
      updateStatusBadge(false);
      return;
    }

    const fontScale = Math.max(100, Math.min(160, Number(settings.fontScale) || 100));
    html.classList.toggle("bb-ext-high-contrast", Boolean(settings.highContrast));
    html.classList.toggle("bb-ext-reading-mode", Boolean(settings.readingMode));
    html.classList.toggle("bb-ext-spacing", Boolean(settings.textSpacing));
    html.classList.toggle("bb-ext-font-scaled", fontScale > 100);
    html.style.setProperty("--bb-ext-font-scale", `${fontScale}%`);

    const cvd = settings.cvdMode || "standard";
    if (["standard", "deuteranopia", "tritanopia", "monochrome"].includes(cvd)) {
      html.classList.add(`bb-ext-cvd-${cvd}`);
    }

    updateStatusBadge(true);
  }

  function getCurrentAccessibilityState() {
    const html = document.documentElement;
    const rawScale = parseInt(html.style.getPropertyValue("--bb-ext-font-scale") || "100", 10);
    let cvdMode = "standard";
    for (const mode of ["deuteranopia", "tritanopia", "monochrome"]) {
      if (html.classList.contains(`bb-ext-cvd-${mode}`)) cvdMode = mode;
    }
    return {
      enabled: html.classList.contains("bb-ext-enabled"),
      highContrast: html.classList.contains("bb-ext-high-contrast"),
      readingMode: html.classList.contains("bb-ext-reading-mode"),
      textSpacing: html.classList.contains("bb-ext-spacing"),
      fontScale: Number.isFinite(rawScale) ? rawScale : 100,
      cvdMode,
    };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg.type !== "string") return false;

    if (msg.type === "BB_GET_CONTENT") {
      const selection = window.getSelection()?.toString()?.trim() || "";
      const pageText = extractReadablePageText();
      sendResponse({
        ok: true,
        selection,
        pageText,
        title: document.title || "Webpage",
        url: window.location.href,
        pageLang: document.documentElement?.lang || "",
        a11yState: getCurrentAccessibilityState(),
      });
      return true;
    }

    if (msg.type === "BB_APPLY_A11Y") {
      applyAccessibilityState(msg.settings || {});
      sendResponse({ ok: true, a11yState: getCurrentAccessibilityState() });
      return true;
    }

    if (msg.type === "BB_RESET_A11Y") {
      applyAccessibilityState({ enabled: false });
      sendResponse({ ok: true, a11yState: getCurrentAccessibilityState() });
      return true;
    }

    return false;
  });
})();
