import {timeoutSignal} from "./cancellation.ts";
import {sha} from "../sources/paper.ts";

export async function pageAgreement(url:string,id:string,label:string,requiredWords:string[]):Promise<{id:string;label:string;url:string;revision:string}>{
  const response=await fetch(url,{redirect:"error",signal:timeoutSignal(25000),headers:{"User-Agent":"Spielhafen/0.23 (license check)"}});
  if(!response.ok)throw Error(`${label} nicht erreichbar. Bitte später erneut versuchen.`);
  const html=await response.text();
  const text=html.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ")
    .replace(/<[^>]+>/g," ").replace(/&(?:nbsp|amp|quot|#39|lt|gt);/g," ").replace(/\s+/g," ").trim();
  if(text.length<8000||requiredWords.some(word=>!text.includes(word)))
    throw Error(`${label} nicht eindeutig abrufbar. Bitte später erneut versuchen.`);
  return {id,label,url,revision:sha(text)};
}
