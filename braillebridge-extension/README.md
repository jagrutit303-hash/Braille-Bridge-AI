# BrailleBridge AI — Universal Chrome Extension (Manifest V3)

Universal Google Chrome Extension for **BrailleBridge AI** that brings page accessibility overrides, Text-to-Speech, AI text simplification/explanation/summarization, and official UEB & Bharati Braille conversion to any regular website.

## Folder Structure

```text
braillebridge-extension/
├── manifest.json         # Manifest V3 configuration (activeTab, scripting, storage, contextMenus, tts)
├── popup.html / .css / .js
├── background.js         # Service worker: chunked chrome.tts playback, context menus, Alt+Shift+R
├── content.js / .css     # On-demand webpage text extractor & WCAG AAA / Reading Mode / Spacing overrides
├── options.html / .css / .js
├── services/
│   ├── api.js            # Connects to BrailleBridge backend (/api/health, /api/extension/*, /api/study/explain, /api/supabase/*)
│   ├── speech.js         # Unified chrome.tts + Web Speech synthesis wrapper
│   └── braille.js        # Bundled directly from src/services/brailleService.ts via `npm run build:extension`
├── assets/
│   ├── icons/            # icon16.png, icon32.png, icon48.png, icon128.png
│   └── logo.png
└── README.md
```

## Load in Google Chrome (Developer Mode)

1. *(Optional if updating Braille tables)* From the project root run:
   ```bash
   npm run build:extension
   ```
2. Start the BrailleBridge AI backend server (`npm run dev` on `http://localhost:3000`) for live AI simplification/explanation/summarization and preference syncing. *(Local fallback mode also works if the backend is offline.)*
3. Open Chrome and go to `chrome://extensions/`.
4. Toggle **Developer mode** ON (top right).
5. Click **Load unpacked** and select the `braillebridge-extension` folder inside this repository (`<project-root>/braillebridge-extension`).
6. Click the Extensions puzzle icon in the Chrome toolbar and **Pin** **BrailleBridge AI**.

## Features & Usage

- **Universal Webpage Access (`activeTab` + `scripting`):** Works on Wikipedia, Google Search, news articles, blogs, and educational portals; displays a clear notice on restricted `chrome://` pages.
- **Quick Actions in Popup:**
  - **Enable / Disable Accessibility**: Toggles High Contrast (WCAG AAA), Reading Mode, Text Spacing, Color Vision mode, and `100%`–`160%` font scale on the active webpage.
  - **Read Page Aloud / Read Selection**: Chunked browser TTS with **Play / Pause / Resume / Stop**, speed (`0.8x`–`1.5x`), and language auto-detection (`en-US`, `en-IN`, `hi-IN`, `kn-IN`, `ta-IN`, `bn-IN`).
  - **Simplify Selected Text / Explain Selection / Summarize Page**: Calls the BrailleBridge AI backend (`/api/extension/simplify`, `/api/study/explain`, `/api/extension/summarize`) with built-in offline fallbacks and read-aloud for AI responses.
  - **Convert to Braille**: Converts webpage text or selections using the shared `brailleService.ts` tables (`en-ueb-g1`, `en-ueb-g2`, `hi-in-g1`, `kn-in-g1`, `ta-in-g1`, `bn-in-g1`) with interactive 6-dot inspection, Copy, `.brf` export, and **Open in Study Companion**.
- **Keyboard Shortcuts & Context Menu:**
  - `Alt+Shift+B` opens the popup.
  - `Alt+Shift+R` reads selected text or page content aloud.
  - Right-click selected text for **Read Selection Aloud**, **Convert Selection to Braille**, or **Simplify Selected Text**.
