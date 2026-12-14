# BrailleBridge AI – Universal Chrome Extension (early MVP)

## Install
1. Download this repository branch and extract it.
2. Open `chrome://extensions`.
3. Enable **Developer mode**.
4. Choose **Load unpacked** and select the `browser-extension` folder.
5. Pin BrailleBridge AI from Chrome's Extensions menu.

## Features
- On-demand page reading and selected-text reading using Chrome's Web Speech API.
- Pause, resume, stop, adjustable speech rate, and selection from voices installed in the browser/operating system.
- On-demand extraction of visible article/main text.
- High contrast, reading mode, text spacing, and font scaling applied to the current tab.
- Basic English UEB Grade 1 text/Unicode-Braille conversion.
- Optional AI simplification of selected text and page summaries through the existing BrailleBridge `POST /api/agent/answer` endpoint.
- Preferences saved in Chrome Sync storage.
- No always-on host access, browsing-history access, or automatic page collection.

## Connect the existing app
Open Extension Settings and enter the deployed BrailleBridge app's origin/base URL (for example `https://your-app.example`). Use **Allow connection to this app** to grant optional host access. The extension calls the repository's existing `/api/agent/answer` route. No API key is embedded in the extension. The existing backend uses its configured Gemini or Hugging Face provider for AI rewriting. If no provider is available, simplification reports that it is unavailable; summarization falls back to a clearly labelled extractive preview.

## Limitations
- The extension asks for page access only when the user invokes a feature, via `activeTab` and `scripting`. Chrome internal pages, the Chrome Web Store, and some protected pages cannot be injected.
- Page text extraction is a best-effort visible-text reader; highly dynamic or unusual layouts may need manual selection.
- AI requires a reachable deployment of this project. This repository's API route is verified; a live deployment URL and AI provider availability must be configured by the app owner.
- Braille conversion is a limited basic English mapping, not full UEB Grade 2 or Indian-language translation.
- Browser speech voices and languages depend on the operating system/browser.
- No photo Braille recognition, account sync, or cross-tab page styling persistence in this MVP.

## Privacy and permissions
The extension uses `activeTab`, `scripting`, and `storage`. Optional HTTP(S) host permission is requested only when a user configures and authorizes an app origin. Webpage text is processed locally for speech and reading controls. It is sent to the configured BrailleBridge app only when the user explicitly selects Simplify or Summarize.

## Source layout
- `manifest.json`: Manifest V3 permissions and popup registration.
- `background.js`: service worker and default settings.
- `content.js`: on-demand webpage text extraction, speech, and page styling.
- `popup.*`: extension user interface and actions.
- `options.*`: settings and optional backend connection.
- `services/api.js`: verified existing app endpoint integration.
- `services/braille.js`: local basic Braille conversion.
- `services/speech.js`: Web Speech helper.
