export const letters = {a:"⠁",b:"⠃",c:"⠉",d:"⠙",e:"⠑",f:"⠋",g:"⠛",h:"⠓",i:"⠊",j:"⠚",k:"⠅",l:"⠇",m:"⠍",n:"⠝",o:"⠕",p:"⠏",q:"⠟",r:"⠗",s:"⠎",t:"⠞",u:"⠥",v:"⠧",w:"⠺",x:"⠭",y:"⠽",z:"⠵"};
const digits={"1":"⠁","2":"⠃","3":"⠉","4":"⠙","5":"⠑","6":"⠋","7":"⠛","8":"⠓","9":"⠊","0":"⠚"};
const punctuation={".":"⠲",",":"⠂",";":"⠆",":":"⠒","!":"⠖","?":"⠦","'":"⠄","-":"⠤"};
const reverseLetters=Object.fromEntries(Object.entries(letters).map(([k,v])=>[v,k]));
const reverseDigits=Object.fromEntries(Object.entries(digits).map(([k,v])=>[v,k]));
const reversePunctuation=Object.fromEntries(Object.entries(punctuation).map(([k,v])=>[v,k]));
export function encodeBraille(input) {
 let out="", number=false;
 for (const ch of input) {
  if (/\\s/.test(ch)) { out+=ch; number=false; continue; }
  if (digits[ch]) { if(!number) out+="⠼"; out+=digits[ch]; number=true; continue; }
  number=false;
  if (/[A-Z]/.test(ch)) out+="⠠"+letters[ch.toLowerCase()];
  else out+=letters[ch] || punctuation[ch] || ch;
 }
 return out;
}
export function decodeBraille(input) {
 let out="", capital=false, number=false;
 for (const cell of input) {
  if (cell===" "||cell==="⠀"||cell==="\\n"||cell==="\\r"||cell==="\\t") { out+=cell==="⠀"?" ":cell; capital=false; number=false; continue; }
  if(cell==="⠠"){capital=true;continue;} if(cell==="⠼"){number=true;continue;}
  let value=number?reverseDigits[cell]:undefined;
  if(value===undefined){number=false;value=reverseLetters[cell]??reversePunctuation[cell];}
  if(value===undefined){out+="�";capital=false;continue;}
  out+=capital?value.toUpperCase():value; capital=false;
 }
 return out;
}