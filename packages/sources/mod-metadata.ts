import {z} from "zod";

export type ModMetadata={id:string;title?:string;summary?:string;url?:string};

const modId=/^[1-9]\d{0,11}$/;
const httpsUrl=(value:unknown)=>typeof value==="string"&&value.startsWith("https://")&&value.length<=500?value:undefined;

/**
 * Liest Titel zu Steam-Workshop-IDs über die öffentliche Steam-Web-API (ohne Key).
 * Fehler werden bewusst verschluckt: Die Mod-Liste bleibt auch ohne Titellookup nutzbar.
 */
export async function fetchSteamWorkshopDetails(ids:string[],request:typeof fetch=fetch):Promise<Record<string,ModMetadata>>{
  const unique=[...new Set(ids)].filter(id=>modId.test(id)).slice(0,100);
  if(!unique.length)return {};
  const body=new URLSearchParams({itemcount:String(unique.length)});
  unique.forEach((id,index)=>body.set(`publishedfileids[${index}]`,id));
  let response:Response;
  try{
    response=await request("https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/?format=json",{
      method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded",Accept:"application/json"},
      body:body.toString(),redirect:"error",signal:AbortSignal.timeout(8000),
    });
  }catch{return {};}
  if(!response.ok)return {};
  const parsed=z.object({response:z.object({publishedfiledetails:z.array(z.object({
    publishedfileid:z.string(),result:z.number(),title:z.string().nullish(),
  })).optional()})}).safeParse(await response.json().catch(()=>null));
  if(!parsed.success)return {};
  const out:Record<string,ModMetadata>={};
  for(const item of parsed.data.response.publishedfiledetails??[]){
    if(item.result!==1||!item.title?.trim())continue;
    out[item.publishedfileid]={id:item.publishedfileid,title:item.title.trim().slice(0,160),url:`https://steamcommunity.com/sharedfiles/filedetails/?id=${item.publishedfileid}`};
  }
  return out;
}

/**
 * Liest Namen, Kurzbeschreibung und CurseForge-Link zu Projekt-IDs über die CurseForge-API (benötigt den API-Key).
 * Ohne Key oder bei Fehlern bleibt die Liste bei den reinen IDs.
 */
export async function fetchCurseForgeMods(ids:string[],apiKey:string,request:typeof fetch=fetch):Promise<Record<string,ModMetadata>>{
  const unique=[...new Set(ids)].filter(id=>modId.test(id)).slice(0,100);
  if(!unique.length||!apiKey)return {};
  let response:Response;
  try{
    response=await request("https://api.curseforge.com/v1/mods",{
      method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json","x-api-key":apiKey},
      body:JSON.stringify({modIds:unique.map(Number)}),redirect:"error",signal:AbortSignal.timeout(8000),
    });
  }catch{return {};}
  if(!response.ok)return {};
  const parsed=z.object({data:z.array(z.object({
    id:z.number(),name:z.string(),summary:z.string().nullish(),
    links:z.object({websiteUrl:z.string().nullish()}).nullish(),
  }))}).safeParse(await response.json().catch(()=>null));
  if(!parsed.success)return {};
  const out:Record<string,ModMetadata>={};
  for(const item of parsed.data.data){
    const id=String(item.id),url=httpsUrl(item.links?.websiteUrl);
    out[id]={id,title:item.name.trim().slice(0,160),...(item.summary?.trim()?{summary:item.summary.trim().slice(0,300)}:{}),...(url?{url}:{})};
  }
  return out;
}
