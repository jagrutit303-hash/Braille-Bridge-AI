(() => {
  if (window.__brailleBridgeContentReady) return;
  window.__brailleBridgeContentReady = true;
  const STYLE_ID = "braillebridge-accessibility-style";
  function apply(settings = {}) {
    let style = document.getElementById(STYLE_ID);
    if (!style) { style = document.createElement("style"); style.id = STYLE_ID; (document.head || document.documentElement).appendChild(style); }
    const scale = Math.min(1.6, Math.max(0.85, Number(settings.fontScale) || 1));
    style.textContent = `
      html.bb-high-contrast, html.bb-high-contrast body { background:#000 !important; color:#fff !important; }
      html.bb-high-contrast body * { background-color:transparent !important; color:#fff !important; border-color:#fff !important; }
      html.bb-high-contrast a { color:#ff0 !important; }
      html.bb-high-contrast button, html.bb-high-contrast input { background:#222 !important; color:#fff !important; }
      html.bb-high-contrast img, html.bb-high-contrast video { filter:none !important; }
      html.bb-spacing body, html.bb-spacing p, html.bb-spacing li { line-height:1.8 !important; letter-spacing:.04em !important; word-spacing:.12em !important; }
      html.bb-reading-mode body { max-width: 900px !important; margin: 0 auto !important; padding: 24px !important; font-size: 1.12em !important; }
      html { font-size: ${scale * 100}% !important; }
    `;
    document.documentElement.classList.toggle("bb-high-contrast", !!settings.contrast);
    document.documentElement.classList.toggle("bb-spacing", !!settings.spacing);
    document.documentElement.classList.toggle("bb-reading-mode", !!settings.readingMode);
  }
  function pageText() {
    const root = document.querySelector("main, article, [role=main]") || document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (parent.closest("script,style,noscript,nav,footer,header,button,[aria-hidden=true],input,textarea,select")) return NodeFilter.FILTER_REJECT;
        const rect = parent.getBoundingClientRect();
        return rect.width && rect.height ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const parts = []; let node;
    while ((node = walker.nextNode()) && parts.join(" ").length < 30000) parts.push(node.nodeValue.trim());
    return parts.join(" ").replace(/\s+/g, " ").slice(0, 30000);
  }
  function speak(text, rate, voiceName) {
    if (!("speechSynthesis" in window)) return { ok:false, error:"Speech synthesis is not supported in this browser." };
    if (!text.trim()) return { ok:false, error:"There is no readable text on this page." };
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.slice(0, 30000));
    utterance.rate = Math.min(2, Math.max(.5, Number(rate) || 1));
    utterance.lang = document.documentElement.lang || navigator.language || "en-US";\n    const voices = speechSynthesis.getVoices();\n    const chosenVoice = voices.find((voice) => voice.name === voiceName);\n    if (chosenVoice) utterance.voice = chosenVoice;
    speechSynthesis.speak(utterance);
    return { ok:true, message:"Reading started." };
  }
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    try {
      if (message.type === "BB_GET_PAGE_TEXT") sendResponse({ ok:true, text:pageText() });\n      else if (message.type === "BB_GET_VOICES") sendResponse({ ok:true, voices:speechSynthesis.getVoices().map((voice) => ({name:voice.name,lang:voice.lang})) });
      else if (message.type === "BB_SPEAK_PAGE") sendResponse(speak(pageText(), message.rate, message.voiceName));
      else if (message.type === "BB_SPEAK_TEXT") sendResponse(speak(String(message.text || ""), message.rate, message.voiceName));
      else if (message.type === "BB_SPEECH_CONTROL") {
        if (message.action === "pause") speechSynthesis.pause();
        if (message.action === "resume") speechSynthesis.resume();
        if (message.action === "stop") speechSynthesis.cancel();
        sendResponse({ ok:true, message:"Speech control applied." });
      } else if (message.type === "BB_APPLY_SETTINGS") { apply(message.settings); sendResponse({ ok:true }); }
      else sendResponse({ ok:false, error:"Unsupported request." });
    } catch (error) { sendResponse({ ok:false, error:error.message || "Page action failed." }); }
    return true;
  });
  chrome.storage.sync.get(["fontScale","contrast","spacing","readingMode"], apply);
})();