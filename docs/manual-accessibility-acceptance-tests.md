# BrailleBridge AI — Manual Accessibility and Voice Acceptance Tests

This checklist supplements automated tests and CI. It is intentionally manual because browser speech engines, microphones, OCR quality, and assistive technologies vary by device.

## Test setup

- Use the Vercel preview deployment for this branch, not the production URL.
- Test in a current Chromium-based browser and, where available, Firefox or Safari.
- Use a device with a working microphone and speakers/headphones.
- Grant microphone permission only after pressing **Start Voice Conversation**.
- For multilingual speech tests, check which voices are actually installed in the operating system/browser. A language selector cannot install a missing native voice.
- Do not add paid API keys. If testing general open-topic AI, use only an optional free Hugging Face token configured as a server-side environment variable. Never put a token in browser code or commit it.

## Voice assistant

- [ ] Voice page loads as the initial page.
- [ ] Microphone does not start before the user activates the voice control.
- [ ] Denying microphone permission produces a clear explanation and leaves keyboard/text interaction available.
- [ ] Starting a conversation listens, indicates processing, speaks a response, and returns to listening when supported.
- [ ] Stopping the conversation actually stops listening and speech.
- [ ] Keyboard shortcut Alt+V toggles voice without stealing input while focus is in a text field or editable region.
- [ ] Ask the assistant to open the Braille Translator, Study Companion, and Study Planner; verify the correct page opens.
- [ ] Ask it to increase text size and enable high contrast; verify the visible setting changes.
- [ ] Ask it to read a page and then repeat the response.
- [ ] Ask it to schedule a study session; verify it pauses for confirmation and does not create the session before confirmation.
- [ ] Ask an unsupported external/device action; verify it explains the app boundary rather than claiming completion.

## Native-language speech and translation

Run each language separately: English, Hindi, Kannada, Tamil, and Bengali.

- [ ] Select the language and verify the selected language code in the UI.
- [ ] Confirm the browser/device offers a voice for that language. Record the actual voice name and platform.
- [ ] Have the assistant speak a short native-language sentence. A voice that pronounces the text as English is a failure, not a successful fallback.
- [ ] If no suitable native voice is installed, verify the app reports the limitation or leaves the user in control; do not silently claim native speech.
- [ ] Translate a short sentence in each direction between English and each supported language.
- [ ] Test a long paragraph and mixed Unicode text; verify chunk boundaries do not split visible characters.
- [ ] Temporarily simulate translation-service failure; verify an error is shown and the source text is not mislabeled as translated.
- [ ] Submit an unsupported language code to the answer and orchestration APIs; verify a 400 response rather than an English fallback.

## OCR and document handling regression

Use non-sensitive sample files only.

- [ ] Upload a text-based PDF and verify selectable text extraction.
- [ ] Upload a scanned PDF with at least two pages and verify OCR is attempted page by page.
- [ ] Upload a mixed PDF containing both selectable-text and scanned pages; verify both page types are represented.
- [ ] Upload a clear PNG/JPEG containing printed text; verify OCR output is readable.
- [ ] Upload a DOCX and a PPTX; verify text extraction.
- [ ] Test a file over the configured size limit and an unsupported extension; verify a clear rejection.
- [ ] Ask a question whose answer is in the uploaded document; verify the answer is grounded in the document.
- [ ] Ask a question whose answer is absent; verify the assistant says it could not find the answer instead of inventing one.
- [ ] Ask to read a long document; verify the assistant indicates when it has only read the first portion and allows continuation.

## Screen-reader and keyboard checks

- [ ] Complete primary navigation and translation without a mouse.
- [ ] Confirm focus moves to the new page heading after navigation.
- [ ] Check that live status messages are announced without repeatedly reading the full result.
- [ ] Check the translator output grouping and concise status announcement.
- [ ] Enable screen-reader compatibility mode; verify optional narration/sounds are suppressed while essential status announcements remain available.
- [ ] Verify visible focus indicators and logical tab order.

## Record results

For every failed check, record browser/version, operating system/device, selected language, installed speech voice (if relevant), exact steps, expected result, and actual result. Avoid recording personal documents or sensitive student information.

Passing CI or a successful Vercel deployment does **not** count as passing these device-level checks. Do not mark the product fully accessibility-validated until this checklist has been exercised with real assistive technology and representative users.
