/**
 * Cross-platform keyboard shortcut matching helpers.
 * Matches both physical key codes (`e.code`) and character keys (`e.key`)
 * so Alt shortcuts keep working across Indic/non-US keyboard layouts and IME states.
 */

export function matchesAltKey(e: KeyboardEvent, letter: string): boolean {
  if (!e.altKey || e.ctrlKey || e.metaKey) return false;
  const upper = letter.toUpperCase();
  const lower = letter.toLowerCase();
  return e.code === `Key${upper}` || e.key.toLowerCase() === lower;
}

export function getAltDigit(e: KeyboardEvent): number | null {
  if (!e.altKey || e.ctrlKey || e.metaKey) return null;
  if (e.code?.startsWith("Digit") || e.code?.startsWith("Numpad")) {
    const n = parseInt(e.code.replace(/^(Digit|Numpad)/, ""), 10);
    if (n >= 1 && n <= 9) return n;
  }
  const keyNum = parseInt(e.key, 10);
  return keyNum >= 1 && keyNum <= 9 ? keyNum : null;
}

export function createAltKeyupSuppressor() {
  let pendingAltSuppress = false;
  return {
    markHandled() {
      pendingAltSuppress = true;
    },
    handleKeyUp(e: KeyboardEvent) {
      if (pendingAltSuppress && (e.key === "Alt" || e.code === "AltLeft" || e.code === "AltRight")) {
        pendingAltSuppress = false;
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
}
