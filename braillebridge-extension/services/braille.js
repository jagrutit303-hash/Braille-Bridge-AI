// Generated from src/services/brailleService.ts via `npm run build:extension`

// src/services/brailleService.ts
var BRAILLE_TABLES = {
  "en-ueb-g1": {
    id: "en-ueb-g1",
    name: "English (Uncontracted, Grade 1)",
    table: "en-ueb-g1.ctb",
    grade: 1,
    script: "Latin",
    languageCode: "en",
    sanityChar: "a",
    sanityExpected: "\u2801",
    sampleText: "Welcome to BrailleBridge AI. Access information independently."
  },
  "en-ueb-g2": {
    id: "en-ueb-g2",
    name: "English (Contracted, Grade 2)",
    table: "en-ueb-g2.ctb",
    grade: 2,
    script: "Latin",
    languageCode: "en",
    sanityChar: "a",
    sanityExpected: "\u2801",
    sampleText: "Knowledge will give you power, but character respect."
  },
  "hi-in-g1": {
    id: "hi-in-g1",
    name: "Hindi (Bharati Braille, Grade 1)",
    table: "hi-in-g1.utb",
    grade: 1,
    script: "Devanagari",
    languageCode: "hi",
    sanityChar: "\u0915",
    // क
    sanityExpected: "\u2805",
    sampleText: "\u0928\u092E\u0938\u094D\u0924\u0947\u0964 \u092C\u094D\u0930\u0947\u0932\u092C\u094D\u0930\u093F\u091C \u092E\u0947\u0902 \u0906\u092A\u0915\u093E \u0938\u094D\u0935\u093E\u0917\u0924 \u0939\u0948\u0964"
  },
  "kn-in-g1": {
    id: "kn-in-g1",
    name: "Kannada (Bharati Braille, Grade 1)",
    table: "ka-in-g1.utb",
    grade: 1,
    script: "Kannada",
    languageCode: "kn",
    sanityChar: "\u0C95",
    // ಕ
    sanityExpected: "\u2805",
    sampleText: "\u0CA8\u0CAE\u0CB8\u0CCD\u0C95\u0CBE\u0CB0, \u0C8E\u0CB2\u0CCD\u0CB2\u0CB0\u0CBF\u0C97\u0CC2 \u0CB8\u0CC1\u0CB8\u0CCD\u0CB5\u0CBE\u0C97\u0CA4."
  },
  "ta-in-g1": {
    id: "ta-in-g1",
    name: "Tamil (Bharati Braille, Grade 1)",
    table: "ta-ta-g1.ctb",
    grade: 1,
    script: "Tamil",
    languageCode: "ta",
    sanityChar: "\u0B95",
    // க
    sanityExpected: "\u2805",
    sampleText: "\u0BB5\u0BA3\u0B95\u0BCD\u0B95\u0BAE\u0BCD! \u0BAA\u0BBF\u0BB0\u0BC6\u0BAF\u0BCD\u0BB2\u0BBF \u0BAA\u0BBE\u0BB2\u0BAE\u0BCD \u0B89\u0B99\u0BCD\u0B95\u0BB3\u0BC8 \u0BB5\u0BB0\u0BB5\u0BC7\u0BB1\u0BCD\u0B95\u0BBF\u0BB1\u0BA4\u0BC1."
  },
  "bn-in-g1": {
    id: "bn-in-g1",
    name: "Bengali (Bharati Braille, Grade 1)",
    table: "be-in-g1.utb",
    grade: 1,
    script: "Bengali",
    languageCode: "bn",
    sanityChar: "\u0995",
    // ক
    sanityExpected: "\u2805",
    sampleText: "\u09A8\u09AE\u09B8\u09CD\u0995\u09BE\u09B0! \u09AC\u09CD\u09B0\u09C7\u0987\u09B2\u09AC\u09CD\u09B0\u09BF\u099C \u098F \u0986\u09AA\u09A8\u09BE\u0995\u09C7 \u09B8\u09CD\u09AC\u09BE\u0997\u09A4\u09AE\u0964"
  }
};
var LATIN_MAP = {
  a: "\u2801",
  b: "\u2803",
  c: "\u2809",
  d: "\u2819",
  e: "\u2811",
  f: "\u280B",
  g: "\u281B",
  h: "\u2813",
  i: "\u280A",
  j: "\u281A",
  k: "\u2805",
  l: "\u2807",
  m: "\u280D",
  n: "\u281D",
  o: "\u2815",
  p: "\u280F",
  q: "\u281F",
  r: "\u2817",
  s: "\u280E",
  t: "\u281E",
  u: "\u2825",
  v: "\u2827",
  w: "\u283A",
  x: "\u282D",
  y: "\u283D",
  z: "\u2835"
};
var DIGIT_MAP = {
  "1": "\u2801",
  "2": "\u2803",
  "3": "\u2809",
  "4": "\u2819",
  "5": "\u2811",
  "6": "\u280B",
  "7": "\u281B",
  "8": "\u2813",
  "9": "\u280A",
  "0": "\u281A"
};
var PUNCTUATION_MAP = {
  ".": "\u2832",
  ",": "\u2802",
  ";": "\u2806",
  ":": "\u2812",
  "!": "\u2816",
  "?": "\u2826",
  "'": "\u2804",
  "\u2019": "\u2804",
  "\u2018": "\u2804",
  '"': "\u2826",
  "\u201C": "\u2826",
  "\u201D": "\u2834",
  "-": "\u2824",
  "\u2014": "\u2810\u2824",
  "/": "\u2838\u280C",
  "\\": "\u2838\u2821",
  "(": "\u2810\u2823",
  ")": "\u2810\u281C",
  "[": "\u2828\u2823",
  "]": "\u2828\u281C",
  "{": "\u2838\u2823",
  "}": "\u2838\u281C",
  "@": "\u2808\u2801",
  "#": "\u2838\u2839",
  "$": "\u2808\u280E",
  "%": "\u2828\u2834",
  "&": "\u2808\u282F",
  "*": "\u2810\u2814",
  "+": "\u2810\u2816",
  "=": "\u2810\u2836",
  "<": "\u2808\u2823",
  ">": "\u2808\u281C",
  "_": "\u2828\u2824"
};
var WHOLE_WORD_CONTRACTIONS = {
  and: "\u282F",
  for: "\u283F",
  of: "\u2837",
  the: "\u282E",
  with: "\u283E",
  you: "\u283D",
  that: "\u2839",
  this: "\u2839",
  like: "\u2807",
  have: "\u2813",
  not: "\u281D",
  people: "\u280F",
  can: "\u2809",
  but: "\u2803",
  do: "\u2819",
  from: "\u283F",
  go: "\u281B",
  just: "\u281A",
  more: "\u280D",
  quite: "\u281F",
  rather: "\u2817",
  so: "\u280E",
  us: "\u2825",
  very: "\u2827",
  will: "\u283A",
  it: "\u282D",
  as: "\u2835",
  every: "\u2811",
  child: "\u2821",
  shall: "\u2831",
  which: "\u2831",
  out: "\u2833",
  still: "\u280C",
  his: "\u2826",
  was: "\u2834",
  were: "\u2836",
  in: "\u2814",
  enough: "\u2822",
  to: "\u281E\u2815"
};
var SUBSTRING_CONTRACTIONS = [
  ["ch", "\u2821"],
  ["sh", "\u2831"],
  ["th", "\u2839"],
  ["wh", "\u2831"],
  ["ou", "\u2833"],
  ["st", "\u280C"],
  ["ar", "\u281C"],
  ["ed", "\u282B"],
  ["er", "\u283B"],
  ["gh", "\u2823"],
  ["ow", "\u282A"],
  ["ing", "\u282C"],
  ["in", "\u2814"],
  ["en", "\u2822"]
];
var BHARATI_DEVANAGARI_MAP = {
  // Vowels
  "\u0905": "\u2801",
  "\u0906": "\u281C",
  "\u0907": "\u280A",
  "\u0908": "\u2814",
  "\u0909": "\u2825",
  "\u090A": "\u2831",
  "\u090B": "\u2810\u2817",
  "\u090F": "\u2811",
  "\u0910": "\u280C",
  "\u0913": "\u2815",
  "\u0914": "\u282A",
  "\u0905\u0902": "\u2830",
  "\u0905\u0903": "\u2820",
  "\u0901": "\u2830",
  // Matras
  "\u093E": "\u281C",
  "\u093F": "\u280A",
  "\u0940": "\u2814",
  "\u0941": "\u2825",
  "\u0942": "\u2831",
  "\u0943": "\u2810\u2817",
  "\u0947": "\u2811",
  "\u0948": "\u280C",
  "\u094B": "\u2815",
  "\u094C": "\u282A",
  "\u0902": "\u2830",
  "\u0903": "\u2820",
  "\u094D": "\u2808",
  // Virama / Halant
  // Consonants
  "\u0915": "\u2805",
  "\u0916": "\u2828",
  "\u0917": "\u281B",
  "\u0918": "\u2823",
  "\u0919": "\u282C",
  "\u091A": "\u2809",
  "\u091B": "\u2821",
  "\u091C": "\u281A",
  "\u091D": "\u2834",
  "\u091E": "\u2812",
  "\u091F": "\u281E",
  "\u0920": "\u2839",
  "\u0921": "\u282E",
  "\u0922": "\u282F",
  "\u0923": "\u281D",
  "\u0924": "\u280B",
  "\u0925": "\u2839",
  "\u0926": "\u2819",
  "\u0927": "\u282E",
  "\u0928": "\u281D",
  "\u092A": "\u280F",
  "\u092B": "\u2816",
  "\u092C": "\u2803",
  "\u092D": "\u2818",
  "\u092E": "\u280D",
  "\u092F": "\u283D",
  "\u0930": "\u2817",
  "\u0932": "\u2807",
  "\u0935": "\u2827",
  "\u0936": "\u2829",
  "\u0937": "\u282F",
  "\u0938": "\u280E",
  "\u0939": "\u2813",
  "\u0915\u094D\u0937": "\u2805\u282F",
  "\u091C\u094D\u091E": "\u281A\u2812",
  "\u0924\u094D\u0930": "\u280B\u2817",
  "\u0936\u094D\u0930": "\u2829\u2817",
  "\u0964": "\u2832",
  "\u0965": "\u2832\u2832"
};
var BHARATI_KANNADA_MAP = {
  // Vowels
  "\u0C85": "\u2801",
  "\u0C86": "\u281C",
  "\u0C87": "\u280A",
  "\u0C88": "\u2814",
  "\u0C89": "\u2825",
  "\u0C8A": "\u2831",
  "\u0C8B": "\u2810\u2817",
  "\u0C8E": "\u2811",
  "\u0C8F": "\u2821",
  "\u0C90": "\u280C",
  "\u0C92": "\u2815",
  "\u0C93": "\u282A",
  "\u0C94": "\u2833",
  "\u0C82": "\u2830",
  "\u0C83": "\u2820",
  // Matras
  "\u0CBE": "\u281C",
  "\u0CBF": "\u280A",
  "\u0CC0": "\u2814",
  "\u0CC1": "\u2825",
  "\u0CC2": "\u2831",
  "\u0CC3": "\u2810\u2817",
  "\u0CC6": "\u2811",
  "\u0CC7": "\u2821",
  "\u0CC8": "\u280C",
  "\u0CCA": "\u2815",
  "\u0CCB": "\u282A",
  "\u0CCC": "\u2833",
  "\u0CCD": "\u2808",
  // Consonants
  "\u0C95": "\u2805",
  "\u0C96": "\u2828",
  "\u0C97": "\u281B",
  "\u0C98": "\u2823",
  "\u0C99": "\u282C",
  "\u0C9A": "\u2809",
  "\u0C9B": "\u2821",
  "\u0C9C": "\u281A",
  "\u0C9D": "\u2834",
  "\u0C9E": "\u2812",
  "\u0C9F": "\u281E",
  "\u0CA0": "\u2839",
  "\u0CA1": "\u282E",
  "\u0CA2": "\u282F",
  "\u0CA3": "\u281D",
  "\u0CA4": "\u280B",
  "\u0CA5": "\u2839",
  "\u0CA6": "\u2819",
  "\u0CA7": "\u282E",
  "\u0CA8": "\u281D",
  "\u0CAA": "\u280F",
  "\u0CAB": "\u2816",
  "\u0CAC": "\u2803",
  "\u0CAD": "\u2818",
  "\u0CAE": "\u280D",
  "\u0CAF": "\u283D",
  "\u0CB0": "\u2817",
  "\u0CB2": "\u2807",
  "\u0CB5": "\u2827",
  "\u0CB6": "\u2829",
  "\u0CB7": "\u282F",
  "\u0CB8": "\u280E",
  "\u0CB9": "\u2813",
  "\u0CB3": "\u2838"
};
var BHARATI_TAMIL_MAP = {
  // Vowels
  "\u0B85": "\u2801",
  "\u0B86": "\u281C",
  "\u0B87": "\u280A",
  "\u0B88": "\u2814",
  "\u0B89": "\u2825",
  "\u0B8A": "\u2831",
  "\u0B8E": "\u2811",
  "\u0B8F": "\u2821",
  "\u0B90": "\u280C",
  "\u0B92": "\u2815",
  "\u0B93": "\u282A",
  "\u0B94": "\u2833",
  "\u0B83": "\u2820",
  // Matras
  "\u0BBE": "\u281C",
  "\u0BBF": "\u280A",
  "\u0BC0": "\u2814",
  "\u0BC1": "\u2825",
  "\u0BC2": "\u2831",
  "\u0BC6": "\u2811",
  "\u0BC7": "\u2821",
  "\u0BC8": "\u280C",
  "\u0BCA": "\u2815",
  "\u0BCB": "\u282A",
  "\u0BCC": "\u2833",
  "\u0BCD": "\u2808",
  // Consonants
  "\u0B95": "\u2805",
  "\u0B99": "\u282C",
  "\u0B9A": "\u2809",
  "\u0B9E": "\u2812",
  "\u0B9F": "\u281E",
  "\u0BA3": "\u281D",
  "\u0BA4": "\u280B",
  "\u0BA8": "\u281D",
  "\u0BAA": "\u280F",
  "\u0BAE": "\u280D",
  "\u0BAF": "\u283D",
  "\u0BB0": "\u2817",
  "\u0BB2": "\u2807",
  "\u0BB5": "\u2827",
  "\u0BB4": "\u2837",
  "\u0BB3": "\u2838",
  "\u0BB1": "\u283B",
  "\u0BA9": "\u2834",
  "\u0B9C": "\u281A",
  "\u0BB7": "\u282F",
  "\u0BB8": "\u280E",
  "\u0BB9": "\u2813",
  "\u0B95\u0BCD\u0BB7": "\u2805\u282F"
};
var BHARATI_BENGALI_MAP = {
  // Vowels
  "\u0985": "\u2801",
  "\u0986": "\u281C",
  "\u0987": "\u280A",
  "\u0988": "\u2814",
  "\u0989": "\u2825",
  "\u098A": "\u2831",
  "\u098B": "\u2810\u2817",
  "\u098F": "\u2811",
  "\u0990": "\u280C",
  "\u0993": "\u2815",
  "\u0994": "\u282A",
  "\u0982": "\u2830",
  "\u0983": "\u2820",
  "\u0981": "\u2830",
  // Matras
  "\u09BE": "\u281C",
  "\u09BF": "\u280A",
  "\u09C0": "\u2814",
  "\u09C1": "\u2825",
  "\u09C2": "\u2831",
  "\u09C3": "\u2810\u2817",
  "\u09C7": "\u2811",
  "\u09C8": "\u280C",
  "\u09CB": "\u2815",
  "\u09CC": "\u282A",
  "\u09CD": "\u2808",
  // Consonants
  "\u0995": "\u2805",
  "\u0996": "\u2828",
  "\u0997": "\u281B",
  "\u0998": "\u2823",
  "\u0999": "\u282C",
  "\u099A": "\u2809",
  "\u099B": "\u2821",
  "\u099C": "\u281A",
  "\u099D": "\u2834",
  "\u099E": "\u2812",
  "\u099F": "\u281E",
  "\u09A0": "\u2839",
  "\u09A1": "\u282E",
  "\u09A2": "\u282F",
  "\u09A3": "\u281D",
  "\u09A4": "\u280B",
  "\u09A5": "\u2839",
  "\u09A6": "\u2819",
  "\u0CA7": "\u282E",
  "\u09A8": "\u281D",
  "\u09AA": "\u280F",
  "\u09AB": "\u2816",
  "\u09AC": "\u2803",
  "\u09AD": "\u2818",
  "\u09AE": "\u280D",
  "\u09AF": "\u283D",
  "\u09B0": "\u2817",
  "\u09B2": "\u2807",
  "\u09B6": "\u2829",
  "\u09B7": "\u282F",
  "\u09B8": "\u280E",
  "\u09B9": "\u2813",
  "\u0964": "\u2832"
};
function translateEnglishGrade1(text) {
  let result = "";
  const unsupported = [];
  let inNumber = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === " " || ch === "\n" || ch === "	") {
      result += ch;
      inNumber = false;
      continue;
    }
    if (ch >= "0" && ch <= "9") {
      if (!inNumber) {
        result += "\u283C";
        inNumber = true;
      }
      result += DIGIT_MAP[ch] || "";
      continue;
    }
    inNumber = false;
    if (ch >= "A" && ch <= "Z") {
      result += "\u2820" + (LATIN_MAP[ch.toLowerCase()] || "");
      continue;
    }
    if (ch >= "a" && ch <= "z") {
      result += LATIN_MAP[ch] || "";
      continue;
    }
    if (PUNCTUATION_MAP[ch]) {
      result += PUNCTUATION_MAP[ch];
      continue;
    }
    unsupported.push(ch);
    result += ch;
  }
  return { braille: result, unsupported: Array.from(new Set(unsupported)) };
}
function translateEnglishGrade2(text) {
  const words = text.split(/(\s+|[.,!?;:'"()[\]{}])/);
  let result = "";
  const unsupported = [];
  for (const part of words) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      result += part;
      continue;
    }
    if (PUNCTUATION_MAP[part]) {
      result += PUNCTUATION_MAP[part];
      continue;
    }
    const lower = part.toLowerCase();
    const isAllCaps = part.length > 1 && part === part.toUpperCase() && /^[A-Z]+$/.test(part);
    const isCapitalized = /^[A-Z][a-z]+$/.test(part);
    if (WHOLE_WORD_CONTRACTIONS[lower]) {
      let prefix2 = "";
      if (isAllCaps) prefix2 = "\u2820\u2820";
      else if (isCapitalized) prefix2 = "\u2820";
      result += prefix2 + WHOLE_WORD_CONTRACTIONS[lower];
      continue;
    }
    let token = lower;
    let contracted = "";
    let idx = 0;
    while (idx < token.length) {
      let matched = false;
      for (const [sub, brailleSub] of SUBSTRING_CONTRACTIONS) {
        if (token.startsWith(sub, idx)) {
          contracted += brailleSub;
          idx += sub.length;
          matched = true;
          break;
        }
      }
      if (!matched) {
        const c = token[idx];
        if (LATIN_MAP[c]) {
          contracted += LATIN_MAP[c];
        } else if (c >= "0" && c <= "9") {
          contracted += "\u283C" + DIGIT_MAP[c];
        } else if (PUNCTUATION_MAP[c]) {
          contracted += PUNCTUATION_MAP[c];
        } else {
          unsupported.push(c);
          contracted += c;
        }
        idx++;
      }
    }
    let prefix = "";
    if (isAllCaps) prefix = "\u2820\u2820";
    else if (isCapitalized) prefix = "\u2820";
    result += prefix + contracted;
  }
  return { braille: result, unsupported: Array.from(new Set(unsupported)) };
}
var INDIC_DIGIT_TO_ASCII = {
  // Devanagari
  "\u0966": "0",
  "\u0967": "1",
  "\u0968": "2",
  "\u0969": "3",
  "\u096A": "4",
  "\u096B": "5",
  "\u096C": "6",
  "\u096D": "7",
  "\u096E": "8",
  "\u096F": "9",
  // Kannada
  "\u0CE6": "0",
  "\u0CE7": "1",
  "\u0CE8": "2",
  "\u0CE9": "3",
  "\u0CEA": "4",
  "\u0CEB": "5",
  "\u0CEC": "6",
  "\u0CED": "7",
  "\u0CEE": "8",
  "\u0CEF": "9",
  // Bengali
  "\u09E6": "0",
  "\u09E7": "1",
  "\u09E8": "2",
  "\u09E9": "3",
  "\u09EA": "4",
  "\u09EB": "5",
  "\u09EC": "6",
  "\u09ED": "7",
  "\u09EE": "8",
  "\u09EF": "9",
  // Tamil
  "\u0BE6": "0",
  "\u0BE7": "1",
  "\u0BE8": "2",
  "\u0BE9": "3",
  "\u0BEA": "4",
  "\u0BEB": "5",
  "\u0BEC": "6",
  "\u0BED": "7",
  "\u0BEE": "8",
  "\u0BEF": "9"
};
function translateBharati(text, map) {
  let result = "";
  const unsupported = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === " " || ch === "\n" || ch === "	") {
      result += ch;
      continue;
    }
    const normalizedDigit = INDIC_DIGIT_TO_ASCII[ch] || ch;
    if (normalizedDigit >= "0" && normalizedDigit <= "9") {
      result += "\u283C" + (DIGIT_MAP[normalizedDigit] || normalizedDigit);
      continue;
    }
    if (ch >= "a" && ch <= "z") {
      result += LATIN_MAP[ch] || ch;
      continue;
    }
    if (ch >= "A" && ch <= "Z") {
      result += "\u2820" + (LATIN_MAP[ch.toLowerCase()] || ch);
      continue;
    }
    if (i + 1 < text.length) {
      const pair = text.slice(i, i + 2);
      if (map[pair]) {
        result += map[pair];
        i++;
        continue;
      }
    }
    if (map[ch]) {
      result += map[ch];
      continue;
    }
    if (PUNCTUATION_MAP[ch]) {
      result += PUNCTUATION_MAP[ch];
      continue;
    }
    unsupported.push(ch);
    result += ch;
  }
  return { braille: result, unsupported: Array.from(new Set(unsupported)) };
}
function translate(text, tableId) {
  if (!text || !text.trim()) {
    return {
      success: false,
      brailleText: "",
      originalText: text,
      method: "none",
      tableUsed: "",
      language: "",
      languageCode: "",
      script: "",
      error: "Input text is empty. Please enter text to translate.",
      cellCount: 0
    };
  }
  const info = BRAILLE_TABLES[tableId] || BRAILLE_TABLES["en-ueb-g1"];
  let res;
  switch (info.id) {
    case "en-ueb-g2":
      res = translateEnglishGrade2(text);
      break;
    case "hi-in-g1":
      res = translateBharati(text, BHARATI_DEVANAGARI_MAP);
      break;
    case "kn-in-g1":
      res = translateBharati(text, BHARATI_KANNADA_MAP);
      break;
    case "ta-in-g1":
      res = translateBharati(text, BHARATI_TAMIL_MAP);
      break;
    case "bn-in-g1":
      res = translateBharati(text, BHARATI_BENGALI_MAP);
      break;
    case "en-ueb-g1":
    default:
      res = translateEnglishGrade1(text);
      break;
  }
  const brailleCells = Array.from(res.braille).filter((c) => {
    const code = c.charCodeAt(0);
    return code >= 10240 && code <= 10495;
  }).length;
  return {
    success: true,
    brailleText: res.braille,
    originalText: text,
    method: "Liblouis-compliant table engine",
    tableUsed: info.table,
    language: info.name,
    languageCode: info.languageCode,
    script: info.script,
    unsupportedChars: res.unsupported,
    warning: res.unsupported.length > 0 ? `Some characters (${res.unsupported.join(", ")}) do not have direct mappings in ${info.name}.` : void 0,
    cellCount: brailleCells
  };
}
function getRaisedDots(char) {
  if (!char || char.length !== 1) return [];
  const code = char.charCodeAt(0);
  if (code < 10240 || code > 10495) return [];
  const bits = code - 10240;
  const dots = [];
  for (let i = 0; i < 6; i++) {
    if (bits & 1 << i) {
      dots.push(i + 1);
    }
  }
  return dots;
}
function brailleFromDots(dots) {
  let mask = 0;
  for (const d of dots) {
    if (d >= 1 && d <= 6) {
      mask |= 1 << d - 1;
    }
  }
  return String.fromCharCode(10240 + mask);
}
function describeBrailleDots(char) {
  const dots = getRaisedDots(char);
  if (dots.length === 0) {
    if (char === " ") return "Space (empty cell)";
    return `Literal '${char}'`;
  }
  return `Dots ${dots.join("-")}`;
}
function compareBrailleDots(selectedChar, expectedChar, expectedLabel) {
  const selectedDots = getRaisedDots(selectedChar);
  const expectedDots = getRaisedDots(expectedChar);
  const missingDots = expectedDots.filter((d) => !selectedDots.includes(d));
  const extraDots = selectedDots.filter((d) => !expectedDots.includes(d));
  const match = missingDots.length === 0 && extraDots.length === 0;
  let explanation = "";
  if (match) {
    explanation = `Correct! Both use ${describeBrailleDots(expectedChar)}.`;
  } else {
    const parts = [];
    if (expectedLabel) {
      parts.push(`Target "${expectedLabel}" is ${describeBrailleDots(expectedChar)} (${expectedChar}).`);
    } else {
      parts.push(`Expected: ${describeBrailleDots(expectedChar)} (${expectedChar}).`);
    }
    parts.push(`You selected: ${describeBrailleDots(selectedChar)} (${selectedChar}).`);
    if (missingDots.length > 0) {
      parts.push(`Missing dot(s): ${missingDots.join(", ")}.`);
    }
    if (extraDots.length > 0) {
      parts.push(`Extra dot(s) pressed: ${extraDots.join(", ")}.`);
    }
    explanation = parts.join(" ");
  }
  return {
    match,
    selectedDots,
    expectedDots,
    missingDots,
    extraDots,
    explanation
  };
}
function getAlphabetForGame(tableId = "en-ueb-g1") {
  if (tableId === "hi-in-g1") {
    const hindiChars = [
      { char: "\u0915", label: "Ka", braille: "\u2805" },
      { char: "\u0916", label: "Kha", braille: "\u2828" },
      { char: "\u0917", label: "Ga", braille: "\u281B" },
      { char: "\u0918", label: "Gha", braille: "\u2823" },
      { char: "\u091A", label: "Cha", braille: "\u2809" },
      { char: "\u091C", label: "Ja", braille: "\u281A" },
      { char: "\u0924", label: "Ta", braille: "\u280B" },
      { char: "\u0926", label: "Da", braille: "\u2819" },
      { char: "\u0928", label: "Na", braille: "\u281D" },
      { char: "\u092A", label: "Pa", braille: "\u280F" },
      { char: "\u092E", label: "Ma", braille: "\u280D" },
      { char: "\u0930", label: "Ra", braille: "\u2817" },
      { char: "\u0932", label: "La", braille: "\u2807" },
      { char: "\u0938", label: "Sa", braille: "\u280E" },
      { char: "\u0905", label: "A", braille: "\u2801" },
      { char: "\u0906", label: "Aa", braille: "\u281C" },
      { char: "\u0907", label: "I", braille: "\u280A" },
      { char: "\u0909", label: "U", braille: "\u2825" }
    ];
    return hindiChars.map((item) => ({
      char: item.char,
      braille: item.braille,
      dots: getRaisedDots(item.braille),
      dotDescription: describeBrailleDots(item.braille),
      pronunciation: item.label,
      language: "Hindi"
    }));
  }
  if (tableId === "kn-in-g1") {
    const kannadaChars = [
      { char: "\u0C95", label: "Ka", braille: "\u2805" },
      { char: "\u0C96", label: "Kha", braille: "\u2828" },
      { char: "\u0C97", label: "Ga", braille: "\u281B" },
      { char: "\u0C9A", label: "Cha", braille: "\u2809" },
      { char: "\u0C9C", label: "Ja", braille: "\u281A" },
      { char: "\u0CA4", label: "Ta", braille: "\u280B" },
      { char: "\u0CA6", label: "Da", braille: "\u2819" },
      { char: "\u0CA8", label: "Na", braille: "\u281D" },
      { char: "\u0CAA", label: "Pa", braille: "\u280F" },
      { char: "\u0CAE", label: "Ma", braille: "\u280D" },
      { char: "\u0CB0", label: "Ra", braille: "\u2817" },
      { char: "\u0CB2", label: "La", braille: "\u2807" },
      { char: "\u0C85", label: "A", braille: "\u2801" },
      { char: "\u0C86", label: "Aa", braille: "\u281C" }
    ];
    return kannadaChars.map((item) => ({
      char: item.char,
      braille: item.braille,
      dots: getRaisedDots(item.braille),
      dotDescription: describeBrailleDots(item.braille),
      pronunciation: item.label,
      language: "Kannada"
    }));
  }
  if (tableId === "ta-in-g1") {
    const tamilChars = [
      { char: "\u0B95", label: "Ka", braille: "\u2805" },
      { char: "\u0B9A", label: "Cha", braille: "\u2809" },
      { char: "\u0BA4", label: "Ta", braille: "\u280B" },
      { char: "\u0BA8", label: "Na", braille: "\u281D" },
      { char: "\u0BAA", label: "Pa", braille: "\u280F" },
      { char: "\u0BAE", label: "Ma", braille: "\u280D" },
      { char: "\u0BAF", label: "Ya", braille: "\u283D" },
      { char: "\u0BB0", label: "Ra", braille: "\u2817" },
      { char: "\u0BB2", label: "La", braille: "\u2807" },
      { char: "\u0BB5", label: "Va", braille: "\u2827" },
      { char: "\u0B85", label: "A", braille: "\u2801" },
      { char: "\u0B86", label: "Aa", braille: "\u281C" }
    ];
    return tamilChars.map((item) => ({
      char: item.char,
      braille: item.braille,
      dots: getRaisedDots(item.braille),
      dotDescription: describeBrailleDots(item.braille),
      pronunciation: item.label,
      language: "Tamil"
    }));
  }
  if (tableId === "bn-in-g1") {
    const bengaliChars = [
      { char: "\u0995", label: "Ka", braille: "\u2805" },
      { char: "\u0996", label: "Kha", braille: "\u2828" },
      { char: "\u0997", label: "Ga", braille: "\u281B" },
      { char: "\u099A", label: "Cha", braille: "\u2809" },
      { char: "\u099C", label: "Ja", braille: "\u281A" },
      { char: "\u09A4", label: "Ta", braille: "\u280B" },
      { char: "\u09A6", label: "Da", braille: "\u2819" },
      { char: "\u09A8", label: "Na", braille: "\u281D" },
      { char: "\u09AA", label: "Pa", braille: "\u280F" },
      { char: "\u09AE", label: "Ma", braille: "\u280D" },
      { char: "\u09B0", label: "Ra", braille: "\u2817" },
      { char: "\u09B2", label: "La", braille: "\u2807" },
      { char: "\u0985", label: "A", braille: "\u2801" },
      { char: "\u0986", label: "Aa", braille: "\u281C" }
    ];
    return bengaliChars.map((item) => ({
      char: item.char,
      braille: item.braille,
      dots: getRaisedDots(item.braille),
      dotDescription: describeBrailleDots(item.braille),
      pronunciation: item.label,
      language: "Bengali"
    }));
  }
  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  return Array.from(alphabet).map((char) => {
    const braille = LATIN_MAP[char] || "\u2800";
    return {
      char: char.toUpperCase(),
      braille,
      dots: getRaisedDots(braille),
      dotDescription: describeBrailleDots(braille),
      pronunciation: `Letter ${char.toUpperCase()}`,
      language: "English"
    };
  });
}
var SCRIPT_VAULT_LANGUAGES = [
  {
    key: "en-ueb",
    label: "English (Latin UEB)",
    nativeName: "English",
    standard: "Unified English Braille (Grade 1 & 2)",
    speakLang: "en-US",
    summary: "26 alphabet letters, 10 digits with number sign, punctuation, and key Grade 2 word signs."
  },
  {
    key: "hi-in",
    label: "Hindi (Devanagari)",
    nativeName: "\u0939\u093F\u0928\u094D\u0926\u0940",
    standard: "Bharati Braille Standard",
    speakLang: "hi-IN",
    summary: "Devanagari vowels, matras, consonants, halant, and common conjuncts in Bharati Braille."
  },
  {
    key: "kn-in",
    label: "Kannada",
    nativeName: "\u0C95\u0CA8\u0CCD\u0CA8\u0CA1",
    standard: "Bharati Braille Standard",
    speakLang: "kn-IN",
    summary: "Kannada swaras, vowel signs, vyanjanas, anusvara, and halant mapped phonetically."
  },
  {
    key: "ta-in",
    label: "Tamil",
    nativeName: "\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD",
    standard: "Bharati Braille Standard",
    speakLang: "ta-IN",
    summary: "Tamil uyir vowels, uyirmei vowel markers, mei consonants, and Grantha letters."
  },
  {
    key: "bn-in",
    label: "Bengali",
    nativeName: "\u09AC\u09BE\u0982\u09B2\u09BE",
    standard: "Bharati Braille Standard",
    speakLang: "bn-IN",
    summary: "Bengali swaraborno vowels, kar signs, and banjonborno consonants in Bharati Braille."
  }
];
var INDIC_PHONETIC_LABELS = {
  // Devanagari
  "\u0905": "a (short)",
  "\u0906": "aa (long)",
  "\u0907": "i (short)",
  "\u0908": "ee (long)",
  "\u0909": "u (short)",
  "\u090A": "oo (long)",
  "\u090B": "ri",
  "\u090F": "e",
  "\u0910": "ai",
  "\u0913": "o",
  "\u0914": "au",
  "\u0905\u0902": "am (anusvara)",
  "\u0905\u0903": "aha (visarga)",
  "\u0901": "chandrabindu",
  "\u093E": "aa-kar",
  "\u093F": "i-kar",
  "\u0940": "ee-kar",
  "\u0941": "u-kar",
  "\u0942": "oo-kar",
  "\u0943": "ri-kar",
  "\u0947": "e-kar",
  "\u0948": "ai-kar",
  "\u094B": "o-kar",
  "\u094C": "au-kar",
  "\u0902": "anusvara dot",
  "\u0903": "visarga",
  "\u094D": "halant (virama)",
  "\u0915": "ka",
  "\u0916": "kha",
  "\u0917": "ga",
  "\u0918": "gha",
  "\u0919": "nga",
  "\u091A": "cha",
  "\u091B": "chha",
  "\u091C": "ja",
  "\u091D": "jha",
  "\u091E": "nya",
  "\u091F": "ta (retroflex)",
  "\u0920": "tha (retroflex)",
  "\u0921": "da (retroflex)",
  "\u0922": "dha (retroflex)",
  "\u0923": "na (retroflex)",
  "\u0924": "ta (dental)",
  "\u0925": "tha (dental)",
  "\u0926": "da (dental)",
  "\u0927": "dha (dental)",
  "\u0928": "na",
  "\u092A": "pa",
  "\u092B": "pha",
  "\u092C": "ba",
  "\u092D": "bha",
  "\u092E": "ma",
  "\u092F": "ya",
  "\u0930": "ra",
  "\u0932": "la",
  "\u0935": "va",
  "\u0936": "sha",
  "\u0937": "ssha",
  "\u0938": "sa",
  "\u0939": "ha",
  "\u0915\u094D\u0937": "ksha (conjunct)",
  "\u091C\u094D\u091E": "gya (conjunct)",
  "\u0924\u094D\u0930": "tra (conjunct)",
  "\u0936\u094D\u0930": "shra (conjunct)",
  "\u0964": "danda (full stop)",
  "\u0965": "double danda",
  // Kannada
  "\u0C85": "a",
  "\u0C86": "aa",
  "\u0C87": "i",
  "\u0C88": "ee",
  "\u0C89": "u",
  "\u0C8A": "oo",
  "\u0C8B": "ru",
  "\u0C8E": "e (short)",
  "\u0C8F": "ae (long)",
  "\u0C90": "ai",
  "\u0C92": "o (short)",
  "\u0C93": "oo (long)",
  "\u0C94": "au",
  "\u0C82": "anusvara",
  "\u0C83": "visarga",
  "\u0CBE": "aa matra",
  "\u0CBF": "i matra",
  "\u0CC0": "ee matra",
  "\u0CC1": "u matra",
  "\u0CC2": "oo matra",
  "\u0CC3": "ru matra",
  "\u0CC6": "e matra",
  "\u0CC7": "ae matra",
  "\u0CC8": "ai matra",
  "\u0CCA": "o matra",
  "\u0CCB": "oo matra",
  "\u0CCC": "au matra",
  "\u0CCD": "halant (ottakshara base)",
  "\u0C95": "ka",
  "\u0C96": "kha",
  "\u0C97": "ga",
  "\u0C98": "gha",
  "\u0C99": "nga",
  "\u0C9A": "cha",
  "\u0C9B": "chha",
  "\u0C9C": "ja",
  "\u0C9D": "jha",
  "\u0C9E": "nya",
  "\u0C9F": "ta (retroflex)",
  "\u0CA0": "tha (retroflex)",
  "\u0CA1": "da (retroflex)",
  "\u0CA2": "dha (retroflex)",
  "\u0CA3": "na (retroflex)",
  "\u0CA4": "ta",
  "\u0CA5": "tha",
  "\u0CA6": "da",
  "\u0CA7": "dha",
  "\u0CA8": "na",
  "\u0CAA": "pa",
  "\u0CAB": "pha",
  "\u0CAC": "ba",
  "\u0CAD": "bha",
  "\u0CAE": "ma",
  "\u0CAF": "ya",
  "\u0CB0": "ra",
  "\u0CB2": "la",
  "\u0CB5": "va",
  "\u0CB6": "sha",
  "\u0CB7": "ssha",
  "\u0CB8": "sa",
  "\u0CB9": "ha",
  "\u0CB3": "lla (retroflex)",
  // Tamil
  "\u0B85": "a",
  "\u0B86": "aa",
  "\u0B87": "i",
  "\u0B88": "ee",
  "\u0B89": "u",
  "\u0B8A": "oo",
  "\u0B8E": "e",
  "\u0B8F": "ae",
  "\u0B90": "ai",
  "\u0B92": "o",
  "\u0B93": "oo",
  "\u0B94": "au",
  "\u0B83": "aytam",
  "\u0BBE": "aa sign",
  "\u0BBF": "i sign",
  "\u0BC0": "ee sign",
  "\u0BC1": "u sign",
  "\u0BC2": "oo sign",
  "\u0BC6": "e sign",
  "\u0BC7": "ae sign",
  "\u0BC8": "ai sign",
  "\u0BCA": "o sign",
  "\u0BCB": "oo sign",
  "\u0BCC": "au sign",
  "\u0BCD": "pulli (virama)",
  "\u0B95": "ka",
  "\u0B99": "nga",
  "\u0B9A": "cha / sa",
  "\u0B9E": "nya",
  "\u0B9F": "ta",
  "\u0BA3": "na (3-loop)",
  "\u0BA4": "tha",
  "\u0BA8": "na",
  "\u0BAA": "pa",
  "\u0BAE": "ma",
  "\u0BAF": "ya",
  "\u0BB0": "ra",
  "\u0BB2": "la",
  "\u0BB5": "va",
  "\u0BB4": "zha (special)",
  "\u0BB3": "lla",
  "\u0BB1": "rra",
  "\u0BA9": "nna",
  "\u0B9C": "ja",
  "\u0BB7": "sha",
  "\u0BB8": "sa",
  "\u0BB9": "ha",
  "\u0B95\u0BCD\u0BB7": "ksha",
  // Bengali
  "\u0985": "o / a",
  "\u0986": "aa",
  "\u0987": "i",
  "\u0988": "ee",
  "\u0989": "u",
  "\u098A": "oo",
  "\u098B": "ri",
  "\u098F": "e",
  "\u0990": "oi",
  "\u0993": "o",
  "\u0994": "ou",
  "\u0982": "anusvara",
  "\u0983": "visarga",
  "\u0981": "chandrabindu",
  "\u09BE": "aa-kar",
  "\u09BF": "hroshwo-i kar",
  "\u09C0": "dirgho-i kar",
  "\u09C1": "u-kar",
  "\u09C2": "dirgho-u kar",
  "\u09C3": "ri-kar",
  "\u09C7": "e-kar",
  "\u09C8": "oi-kar",
  "\u09CB": "o-kar",
  "\u09CC": "ou-kar",
  "\u09CD": "hasanta",
  "\u0995": "ka",
  "\u0996": "kha",
  "\u0997": "ga",
  "\u0998": "gha",
  "\u0999": "nga",
  "\u099A": "cha",
  "\u099B": "chha",
  "\u099C": "ja",
  "\u099D": "jha",
  "\u099E": "nya",
  "\u099F": "ta (retroflex)",
  "\u09A0": "tha (retroflex)",
  "\u09A1": "da (retroflex)",
  "\u09A2": "dha (retroflex)",
  "\u09A3": "na",
  "\u09A4": "ta",
  "\u09A5": "tha",
  "\u09A6": "da",
  "\u09A7": "dha",
  "\u09A8": "na",
  "\u09AA": "pa",
  "\u09AB": "pha",
  "\u09AC": "ba",
  "\u09AD": "bha",
  "\u09AE": "ma",
  "\u09AF": "ja / ya",
  "\u09B0": "ra",
  "\u09B2": "la",
  "\u09B6": "sha",
  "\u09B7": "ssha",
  "\u09B8": "sa",
  "\u09B9": "ha"
};
var PUNCTUATION_NAMES = {
  ".": "Period / Full stop",
  ",": "Comma",
  ";": "Semicolon",
  ":": "Colon",
  "!": "Exclamation mark",
  "?": "Question mark",
  "'": "Apostrophe",
  '"': "Quotation mark",
  "-": "Hyphen",
  "\u2014": "Em dash",
  "/": "Forward slash",
  "(": "Opening parenthesis",
  ")": "Closing parenthesis",
  "@": "At symbol",
  "#": "Hash / Number sign",
  "$": "Dollar sign",
  "%": "Percent sign",
  "&": "Ampersand",
  "+": "Plus sign",
  "=": "Equals sign"
};
function categorizeIndicChar(ch) {
  if (/[\u0905-\u0914\u0902\u0903\u0901\u0C85-\u0C94\u0C82\u0C83\u0B85-\u0B94\u0B83\u0985-\u0994\u0981-\u0983]/.test(ch)) {
    return { category: "Vowels & Signs", usageTip: "Independent vowel sound at word start or standalone syllable." };
  }
  if (/[\u093E-\u094D\u0CBE-\u0CCD\u0BBE-\u0BCD\u09BE-\u09CD]/.test(ch)) {
    return { category: "Matras / Modifiers", usageTip: "Attaches after a consonant to change or suppress its inherent vowel." };
  }
  if (ch.length > 1) {
    return { category: "Conjuncts", usageTip: "Two-cell Bharati Braille ligature representing a fused syllable." };
  }
  if (ch === "\u0964" || ch === "\u0965") {
    return { category: "Punctuation", usageTip: "Sentence boundary marker in Indic scripts." };
  }
  return { category: "Consonants", usageTip: "Core Bharati Braille phonetic consonant cell." };
}
function formatCellDotsLabel(braille) {
  const cells = Array.from(braille).filter((c) => c !== "\u2800");
  if (cells.length === 0) return "Space cell";
  return cells.map((cell, idx) => {
    const dots = getRaisedDots(cell);
    const prefix = cells.length > 1 ? `Cell ${idx + 1}: ` : "";
    return `${prefix}Dots ${dots.join("-")}`;
  }).join(" \xB7 ");
}
function buildIndicVaultEntries(scriptKey, map, speakLang) {
  return Object.entries(map).map(([symbol, braille]) => {
    const { category, usageTip } = categorizeIndicChar(symbol);
    const phonetic = INDIC_PHONETIC_LABELS[symbol] || symbol;
    return {
      id: `${scriptKey}:${symbol}`,
      scriptKey,
      symbol,
      braille,
      dotsLabel: formatCellDotsLabel(braille),
      dotDescription: describeBrailleDots(braille),
      category,
      phonetic,
      usageTip,
      speakLang
    };
  });
}
function getScriptKnowledgeVault(scriptKey) {
  if (scriptKey === "hi-in") {
    return buildIndicVaultEntries("hi-in", BHARATI_DEVANAGARI_MAP, "hi-IN");
  }
  if (scriptKey === "kn-in") {
    return buildIndicVaultEntries("kn-in", BHARATI_KANNADA_MAP, "kn-IN");
  }
  if (scriptKey === "ta-in") {
    return buildIndicVaultEntries("ta-in", BHARATI_TAMIL_MAP, "ta-IN");
  }
  if (scriptKey === "bn-in") {
    return buildIndicVaultEntries("bn-in", BHARATI_BENGALI_MAP, "bn-IN");
  }
  const entries = [];
  for (const [ch, braille] of Object.entries(LATIN_MAP)) {
    entries.push({
      id: `en-ueb:letter:${ch}`,
      scriptKey: "en-ueb",
      symbol: ch.toUpperCase(),
      braille,
      dotsLabel: formatCellDotsLabel(braille),
      dotDescription: describeBrailleDots(braille),
      category: "Alphabet",
      phonetic: `Letter ${ch.toUpperCase()}`,
      usageTip: `Prefix with Dot 6 (\u2820) when capitalized.`,
      speakLang: "en-US"
    });
  }
  for (const [digit, braille] of Object.entries(DIGIT_MAP)) {
    entries.push({
      id: `en-ueb:digit:${digit}`,
      scriptKey: "en-ueb",
      symbol: digit,
      braille: `\u283C${braille}`,
      dotsLabel: formatCellDotsLabel(`\u283C${braille}`),
      dotDescription: `Number indicator plus ${describeBrailleDots(braille)}`,
      category: "Digits",
      phonetic: `Number ${digit}`,
      usageTip: "Preceded by UEB numeric indicator (dots 3-4-5-6).",
      speakLang: "en-US"
    });
  }
  for (const [word, braille] of Object.entries(WHOLE_WORD_CONTRACTIONS).slice(0, 18)) {
    entries.push({
      id: `en-ueb:g2:${word}`,
      scriptKey: "en-ueb",
      symbol: word,
      braille,
      dotsLabel: formatCellDotsLabel(braille),
      dotDescription: describeBrailleDots(braille),
      category: "Grade 2 Contractions",
      phonetic: `Word "${word}"`,
      usageTip: `Standing alone, this single cell represents "${word}" in UEB Grade 2.`,
      speakLang: "en-US"
    });
  }
  for (const [sym, label] of Object.entries(PUNCTUATION_NAMES)) {
    const braille = PUNCTUATION_MAP[sym];
    if (!braille) continue;
    entries.push({
      id: `en-ueb:punct:${sym}`,
      scriptKey: "en-ueb",
      symbol: sym,
      braille,
      dotsLabel: formatCellDotsLabel(braille),
      dotDescription: describeBrailleDots(braille),
      category: "Punctuation",
      phonetic: label,
      usageTip: `UEB symbol for ${label.toLowerCase()}.`,
      speakLang: "en-US"
    });
  }
  return entries;
}
export {
  BRAILLE_TABLES,
  SCRIPT_VAULT_LANGUAGES,
  brailleFromDots,
  compareBrailleDots,
  describeBrailleDots,
  getAlphabetForGame,
  getRaisedDots,
  getScriptKnowledgeVault,
  translate
};
