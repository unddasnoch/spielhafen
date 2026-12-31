import {z} from "zod";
import {optionId,validateOptionValue,type ConfigOption} from "./managed.ts";
import {initialProperties} from "./properties.ts";

const name=z.string().max(64).regex(/^[^\x00-\x1f]*$/);
const values=z.record(z.string().max(180),z.string().max(4096));
export const draftSchema=z.strictObject({
  name,port:z.int().min(0).max(65535).optional(),exposure:z.enum(["local","network","playit"]).optional(),
  resources:z.strictObject({cpuCores:z.number().nonnegative().nullable(),memoryMiB:z.int().nonnegative().nullable()}).optional(),
  heap:z.int().nonnegative().optional(),version:z.string().max(180).regex(/^[a-z0-9._+ -]*$/i).optional(),
  mode:z.enum(["gungame","package","amx","legacy","enhanced"]).optional(),slots:z.int().positive().optional(),
  dune:z.strictObject({region:z.enum(["Europe","Asia","North America","South America","Oceania"]),
    address:z.string().regex(/^[0-9.]{0,15}$/),hours:z.int(),keep:z.int(),ram:z.int(),cpus:z.int()}).optional(),
  values:values.default({}),enabled:z.array(z.string().max(180)).max(32).default([])
});
export type CreationDraft=z.infer<typeof draftSchema>;
export function readStoredDraft(kind:string,options:ConfigOption[],input:unknown){
  if(kind==="ark-se"){
    const data=draftSchema.parse(input);
    for(const [old,key] of [["ServerSettings.ServerName","SessionSettings.SessionName"],["ServerSettings.MaxPlayers","/Script/Engine.GameSession.MaxPlayers"]]){
      if(Object.hasOwn(data.values,old)){
        data.values[key]??=data.values[old];
        delete data.values[old];
      }
    }
    return parseDraft(kind,options,data);
  }
  if(kind!=="windrose")return parseDraft(kind,options,input);
  const data=draftSchema.parse(input);
  const code="ServerDescription_Persistent.InviteCode";
  if(Object.hasOwn(data.values,code)){
    delete data.values[code];
    if(!data.enabled.includes(code))data.enabled.push(code);
  }
  return parseDraft(kind,options,data);
}
export function parseDraft(kind:string,options:ConfigOption[],input:unknown){
  const data=draftSchema.parse(input);
  if(kind==="openmp"&&data.slots!==undefined&&data.slots>1000)throw Error("Maximale Spielerzahl: 1–1000");
  const byKey=new Map(options.map(o=>[optionId(o),o]));
  if(kind==="minecraft")initialProperties("",data.values);
  else for(const [key,value] of Object.entries(data.values)){
    const option=byKey.get(key);
    if(!option||option.type==="password"||/password|token|secret|licensekey/i.test(key))throw Error("Ungültiges Entwurfsfeld.");
    validateOptionValue(option,value);
  }
  if(data.enabled.some(key=>byKey.get(key)?.type!=="password"))throw Error("Ungültiger Zugang.");
  if(data.dune&&kind!=="dune")throw Error("Ungültiges Spiel.");
  return data;
}
