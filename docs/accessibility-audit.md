# BrailleBridge AI — Accessibility Audit (main baseline)

Audit date: 2026-12-14
Audited ref: `main`
Working branch: `accessibility-audit-remediation`

This is a source-code audit, not a claim of completed NVDA/JAWS/VoiceOver or physical embosser testing. No production files have been changed in this audit commit.

## Confirmed findings

### Critical — Braille correctness and export integrity
- `src/services/brailleService.ts` implements UEB and Indic conversion with handwritten lookup maps and ad-hoc contractions. The returned method string says `Liblouis-compliant table engine`, but this source does not invoke Liblouis or load the named table files. This is not a standards-grade translation engine.
- Indic conversion iterates UTF-16 code units and only checks a two-code-unit compound. Multi-code-point conjuncts such as Kannada/Devanagari conjunct sequences cannot be handled reliably by that logic. Several scripts also have incomplete or suspicious map entries (for example, Bengali map contains a Devanagari `ಧ` key).
- `src/views/TranslatorView.tsx` creates the `.brf` download from raw Unicode Braille text and labels it an embosser/display BRF. That is not a valid BRF ASCII export pipeline. Do not present it as embosser-ready until conversion and validation are implemented for the selected table/output code.

### Critical — keyboard and screen-reader conflicts
- `src/App.tsx` installs a global Space handler that starts/pauses/resumes speech when focus is not recognized as an interactive control. It does not reserve Space for Perkins word spacing unless the simulator exposes the expected `data-perkins-active` marker. This global shortcut is unsafe as a default in screen-reader workflows.
- `src/App.tsx` binds Alt+1 through Alt+9 globally for navigation, conflicting with browser tab-switch shortcuts on common desktop browsers.
- Speech output is triggered from multiple components (translator status, page guides, voice controls, etc.) without a global user-controlled screen-reader compatibility/speech-suppression mode. The web platform cannot reliably detect whether NVDA/JAWS/VoiceOver is running, so do not rely on automatic detection.
- `TranslatorView` places focusable per-cell buttons inside a `role=status` / `aria-live=polite` result container. This mixes an announcement role with a large interactive region and risks noisy announcements.

### High — navigation and responsive accessibility
- `Header` includes a skip link and `App` has a polite status announcement for page changes, but navigation does not move focus to the newly rendered page heading/main region. The page announcement alone does not provide predictable focus context.
- Header navigation is hidden below the xl breakpoint and replaced by a horizontally scrollable strip. This may be difficult at high zoom and is not an ideal reflow pattern.
- `AccessibilityBar` constrains font scaling to 90–150%, so the built-in setting cannot reach the 200%+ magnification use case. Browser zoom remains possible, but the built-in control ceiling is insufficient.
- The fixed Voice Agent control needs reflow/placement verification at 200–400% zoom; bottom padding alone does not prove it cannot obscure content or focus targets.

### High — language state and UI labels
- The Header language option is built as `nativeName (name)`. English entries set both fields to the same text, so labels duplicate (for example, English (India) (English (India))).
- Translator preset buttons use `tbl.name.split(" ")[0]`. Both English UEB grades therefore render as indistinguishable “English” buttons.
- Translator table state, Header voice language, and dictation language are separate state paths. Dictation reads `braillebridge_language` from localStorage and may select a table independently of the currently selected table. A single authoritative language/table model and visible mismatch validation are needed.

### Medium — persistence and user expectations
- High contrast, color-vision mode, and font scale are already initialized from and written to localStorage in `App.tsx`; they do not require sign-in for local persistence. This part of the report is not a confirmed defect in the audited baseline.
- Cloud preferences are fetched asynchronously and can overwrite local settings after initial render. The precedence and merge behavior should be made explicit to avoid unexpected accessibility-setting changes.
- Do not claim “secure across sessions” for localStorage; it is device/browser-local and not encrypted account sync.

## Not yet verified / requires runtime testing
- Actual overlap of the floating Voice Agent at 200%, 300%, and 400% zoom, in portrait and narrow desktop layouts.
- Keyboard operation and focus behavior with NVDA + Firefox/Chrome, JAWS + Chrome/Edge, and VoiceOver + Safari.
- Whether all Perkins key chords, Space word-spacing, and Enter commit behavior work when the simulator is active and when focus is in each control.
- Real native-language voice quality and dictation accuracy for Kannada, Hindi, Tamil, and Bengali on supported browsers/devices.
- OCR accuracy for skewed, multi-column, stamped, or handwritten college documents. Browser-only OCR is not automatically inadequate, but its actual accuracy, language data, confidence reporting, and failure UX must be measured.
- Whether the server has a TTS/OCR provider configured and which language/voice models are actually returned.

## Recommended remediation order

1. Remove global Space and Alt+number shortcuts; replace with non-reserved, configurable shortcuts and explicit controls. Preserve native Space behavior in text fields, buttons, and Perkins word spacing.
2. Add an explicit Screen Reader Compatibility mode that suppresses optional app-generated narration and keeps status announcements concise. Do not attempt unreliable screen-reader detection.
3. Move focus to the new page heading after client-side navigation; keep a single, concise page-change announcement. Repair live-region semantics around Braille output.
4. Make navigation and floating controls reflow at narrow widths and high zoom; raise font-scale support to at least 200% and test 400% zoom/reflow.
5. Use clear preset names (“English UEB Grade 1”, “English UEB Grade 2”, etc.) and deduplicate language display names.
6. Unify voice locale, input locale, and selected braille table with explicit per-language mapping and mismatch warnings; keep table selection authoritative for translation.
7. Replace handwritten standards conversion with a genuine, verified Liblouis engine and verified table files. Add reference-vector tests for UEB and each supported Bharati table, including matras, virama, conjuncts, punctuation, digits, mixed-script content, and round trips where supported.
8. Disable or relabel .BRF export until a correct table-aware Braille ASCII conversion is available. Test generated files with a known embosser/display workflow; do not assume one universal 40-cell line width.
9. Add OCR confidence, language selection, page/layout handling, retry/correction flows, and server-side processing only where measured client limitations justify it.
10. Add automated tests plus manual assistive-technology acceptance tests. A green TypeScript build alone is not an accessibility certification.

## Approval gate
This branch is isolated from `main`. Do not merge or deploy without explicit user approval after code review and test results.
