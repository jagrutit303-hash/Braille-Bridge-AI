export async function askBrailleBridge(baseUrl, query, documentText, language="en") {
 const base=String(baseUrl||"").trim().replace(/\\/$/,"");
 if(!base) throw new Error("Set your BrailleBridge AI app URL in Extension Settings to enable AI assistance.");
 let response;
 try {
  response=await fetch(base+"/api/agent/answer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query,language,activeDocument:{filename:"Selected webpage text",text:documentText}})});
 } catch { throw new Error("Could not reach the configured BrailleBridge AI backend. Check the app URL and network connection."); }
 if(!response.ok) throw new Error("BrailleBridge AI returned an error (HTTP "+response.status+").");
 const data=await response.json();
 if(!data || typeof data.answer!=="string") throw new Error("The BrailleBridge AI response was not in the expected format.");
 return data;
}