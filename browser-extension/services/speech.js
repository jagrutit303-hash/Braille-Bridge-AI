export function speak(text, rate=1, lang) {
 if (!("speechSynthesis" in window)) throw new Error("Speech synthesis is unavailable.");
 window.speechSynthesis.cancel();
 const utterance = new SpeechSynthesisUtterance(text);
 utterance.rate = Math.max(.5, Math.min(2, Number(rate)||1));
 if (lang) utterance.lang = lang;
 window.speechSynthesis.speak(utterance);
}
export const pause=()=>window.speechSynthesis.pause();
export const resume=()=>window.speechSynthesis.resume();
export const stop=()=>window.speechSynthesis.cancel();