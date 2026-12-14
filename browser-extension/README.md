# BrailleBridge AI – Browser Extension (MVP)

A small, local-only Chrome/Edge Manifest V3 popup for quick Braille conversion.

## Install locally

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and select this `browser-extension` directory.
5. Pin **BrailleBridge AI – Quick Braille** from the extensions menu.

## Use

- Choose **Text → Braille** to convert English text to Unicode Braille.
- Choose **Braille → Text** to decode pasted Unicode Braille.
- Use **Copy result** to copy the output.
- Use **Use result as input** to switch direction and continue converting.

The popup works locally. The manifest requests no host permissions, content-script access, or background service worker. It does not read webpage content or send input to a server.

## Current scope and limitations

- English UEB Grade 1 basic letters, digits, capitalization indicator, and a small punctuation set.
- Not a certified UEB translator: Grade 2 contractions, full punctuation rules, formatting indicators, and context-sensitive number handling are not implemented.
- Hindi, Kannada, Tamil, and Bengali tables are not yet included in this extension.
- Photo/scanned Braille recognition is not included.
- Unicode Braille output depends on the fonts available on the user's device.

Review converted output before using it for learning or accessibility-critical tasks. This is an early MVP, not a validated assistive-technology release.

## Files

- `manifest.json` – Manifest V3 metadata and popup registration.
- `popup.html` – Accessible popup controls.
- `popup.css` – Popup layout and visible keyboard-focus styling.
- `popup.js` – Local English UEB Grade 1 conversion logic.
