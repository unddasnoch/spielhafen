import {z} from "zod";

const line=z.string().trim().min(1).max(100).regex(/^[^\x00-\x1f\u202a-\u202e\u2066-\u2069]+$/);
export const planPorts=z.array(z.strictObject({port:z.int().min(1024).max(65535),protocol:z.enum(["tcp","udp"])})).min(1).max(20)
  .refine(rows=>new Set(rows.map(r=>`${r.port}/${r.protocol}`)).size===rows.length,"Port und Protokoll doppelt.");
export const blueprint=z.strictObject({
  version:z.literal(1),title:line,launcher:line,cpu:z.int().min(1).max(128),ram:z.int().min(1).max(1024),
  disk:z.int().min(1).max(4096),ports:planPorts,steps:z.string().trim().min(1).max(4000),
  script:z.string().trim().min(1).max(32000).regex(/^[^\x00\u202a-\u202e\u2066-\u2069]+$/),
  format:z.enum(["ps1","sh"]),
  editor:z.discriminatedUnion("type",[
    z.strictObject({type:z.literal("builder"),file:line,args:z.string().max(8000),app:z.string().regex(/^\d{0,10}$/)}),
    z.strictObject({type:z.literal("kit"),id:z.string().regex(/^[a-z0-9-]{1,60}$/),base:z.int().min(1024).max(65535),
      options:z.record(z.string().regex(/^[A-Za-z][A-Za-z_]{0,39}$/),z.string().max(100)).refine(v=>Object.keys(v).length<=64)})
  ]).optional()
});
export type Blueprint=z.infer<typeof blueprint>;
export type StoredPlan={id:string;plan:Blueprint;integration?:string};
export function readPlan(value:unknown){
  const parsed=blueprint.safeParse(value);
  if(!parsed.success){
    const field=String(parsed.error.issues[0]?.path[0]??"");
    const hints:Record<string,string>={ports:"1–20 eindeutige TCP/UDP-Ports von 1024 bis 65535 eintragen.",script:"Startskript prüfen (1–32.000 Zeichen).",title:"Spielnamen eintragen.",launcher:"Launcher eintragen.",steps:"Kurzanleitung ergänzen.",cpu:"1–128 CPU-Kerne wählen.",ram:"1–1024 GiB RAM wählen.",disk:"1–4096 GiB Speicher wählen."};
    throw Error(Object.hasOwn(hints,field)?hints[field]:"Unbekanntes Format. Bitte einen vollständigen Spielhafen-Bauplan (Version 1) einfügen.");
  }
  return parsed.data;
}

export function groupedPorts(rows:{port:number;protocol:string}[]){
  return ["tcp","udp"].flatMap(protocol=>{
    const ports=[...new Set(rows.filter(p=>p.protocol.toLowerCase()===protocol).map(p=>p.port))];
    return ports.length?[`${protocol.toUpperCase()}: ${ports.join(", ")}`]:[];
  });
}
