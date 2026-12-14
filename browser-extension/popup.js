const letters = {
  a:"⠁",b:"⠃",c:"⠉",d:"⠙",e:"⠑",f:"⠋",g:"⠛",h:"⠓",i:"⠊",j:"⠚",
  k:"⠅",l:"⠇",m:"⠍",n:"⠝",o:"⠕",p:"⠏",q:"⠟",r:"⠗",s:"⠎",t:"⠞",
  u:"⠥",v:"⠧",w:"⠺",x:"⠭",y:"⠽",z:"⠵"
};
const digits = {"1":"⠁","2":"⠃","3":"⠉","4":"⠙","5":"⠑","6":"⠋","7":"⠛","8":"⠓","9":"⠊","0":"⠚"};
const punctuation = {".":"⠲",",":"⠂",";":"⠆",":":"⠒","!":"⠖","?":"⠦","'":"⠄","-":"⠤"};
const reverseLetters = Object.fromEntries(Object.entries(letters).map(([k,v]) => [v,k]));
const reversePunctuation = Object.fromEntries(Object.entries(punctuation).map(([k,v]) => [v,k]));
const reverseDigits = Object.fromEntries(Object.entries(digits).map(([k,v]) => [v,k]));

function encode(text) {
  let result = "", inNumber = false;
  for (const ch of text) {
    if (/\s/.test(ch)) { result += ch; inNumber = false; continue; }
    if (digits[ch]) { if (!inNumber) result += "⠼"; result += digits[ch]; inNumber = true; continue; }
    inNumber = false;
    if (/[A-Z]/.test(ch)) result += "⠠" + letters[ch.toLowerCase()];
    else if (letters[ch]) result += letters[ch];
    else if (punctuation[ch]) result += punctuation[ch];
    else result += ch;
  }
  return result;
}

function decode(braille) {
  let result = "", capitalNext = false, numberMode = false;
  for (const cell of braille) {
    if (cell === " " || cell === "⠀" || cell === "\n" || cell === "\t" || cell === "\r") {
      result += cell === "⠀" ? " " : cell;
      capitalNext = false; numberMode = false; continue;
    }
    if (cell === "⠠") { capitalNext = true; continue; }
    if (cell === "⠼") { numberMode = true; continue; }
    let value = numberMode ? reverseDigits[cell] : undefined;
    if (value === undefined) { numberMode = false; value = reverseLetters[cell] ?? reversePunctuation[cell]; }
    if (value === undefined) { result += "�"; capitalNext = false; continue; }
    result += capitalNext ? value.toUpperCase() : value;
    capitalNext = false;
  }
  return result;
}

const mode = document.querySelector("#mode");
const source = document.querySelector("#source");
const output = document.querySelector("#output");
const sourceLabel = document.querySelector("#source-label");
const status = document.querySelector("#status");

mode.addEventListener("change", () => {
  const decoding = mode.value === "to-text";
  sourceLabel.textContent = decoding ? "Unicode Braille to decode" : "Text to convert";
  source.placeholder = decoding ? "Paste Braille, e.g. ⠓⠑⠇⠇⠕" : "Type English text…";
  source.value = ""; output.value = ""; status.textContent = "";
});
document.querySelector("#convert").addEventListener("click", () => {
  const input = source.value;
  if (!input.trim()) { status.textContent = "Enter some text first."; return; }
  output.value = mode.value === "to-braille" ? encode(input) : decode(input);
  status.textContent = "Conversion finished. Please review the result.";
});
document.querySelector("#copy").addEventListener("click", async () => {
  if (!output.value) { status.textContent = "There is no result to copy."; return; }
  try { await navigator.clipboard.writeText(output.value); status.textContent = "Result copied."; }
  catch { status.textContent = "Copy is unavailable in this browser context. Select the result and copy it manually."; }
});
document.querySelector("#swap").addEventListener("click", () => {
  if (!output.value) { status.textContent = "Convert something first."; return; }
  const converted = output.value;
  mode.value = mode.value === "to-braille" ? "to-text" : "to-braille";
  mode.dispatchEvent(new Event("change"));
  source.value = converted;
  output.value = "";
  status.textContent = "Result moved to input. Select Convert.";
});
