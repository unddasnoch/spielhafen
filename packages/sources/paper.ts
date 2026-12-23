import { createHash } from "node:crypto";
import { z } from "zod";
import { selectPaper } from "../templates/paper.ts";
import {timeoutSignal} from "../docker/cancellation.ts";

export const sha = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
export const termsUrl = "https://www.minecraft.net/en-us/eula";
export async function revision() {
  const res = await fetch(termsUrl, { signal: timeoutSignal(15000), redirect: "error" });
  const html = await res.text();
  const article = /<div class="MC_Link_Style_RichText">\s*(<h1>[\s\S]*?)<\/div>/.exec(html)?.[1];
  if (!res.ok || !article?.includes("EULA") || article.length < 12000)
    throw Error("Lizenztext konnte nicht geprüft werden. Bitte später erneut versuchen.");
  return sha(article.replace(/\s+/g," "));
}

function headers() {
  const contact = process.env.PAPER_CONTACT || "";
  if (!/^(https:\/\/\S+|[^@\s]+@[^@\s]+\.[^@\s]+)$/.test(contact) || /[^\x21-\x7e]/.test(contact))
    throw Error("Bitte PAPER_CONTACT mit Kontakt-URL oder E-Mail setzen und das Panel neu starten.");
  return { "User-Agent": `GameserverPanel/0.2 (${contact})` };
}
async function fill(path: string) {
  const res = await fetch(`https://fill.papermc.io/v3/projects/paper${path}`,
    { headers: headers(), signal: timeoutSignal(20000), redirect: "error" });
  if (!res.ok) throw Error(`PaperMC meldet HTTP ${res.status}. Bitte später erneut versuchen.`);
  return res.json();
}
const build = z.object({ id: z.int().positive(), channel: z.string(), downloads: z.unknown() });
export async function releases() {
  const { versions } = z.object({ versions: z.record(z.string(),z.array(z.string())) }).parse(await fill(""));
  return versions;
}
export async function latest(version?:string) {
  const versions = version ? {requested:[version]} : await releases();
  let list: z.infer<typeof build>[] = [];
  const selected = await selectPaper(versions, async v => {
    list = z.array(build).parse(await fill(`/versions/${v}/builds`));
    return list;
  });
  const file = z.object({ "server:default": z.object({
    url: z.string().regex(/^https:\/\/fill-data\.papermc\.io\/v1\/objects\/[a-f0-9]{64}\/[\w.-]+\.jar$/),
    checksums: z.object({sha256: z.hash("sha256")}), size: z.int().positive().max(200_000_000)
  }) }).parse(list.find(b => b.id === selected.build)?.downloads)["server:default"];
  return { ...selected, ...file };
}
export type Release = Awaited<ReturnType<typeof latest>>&{
  kind?:import("./minecraft.ts").Kind;loader?:string;installer?:string;
  pack?:import("./packs.ts").Pack;
  digest?:{algorithm:"sha1"|"sha256"|"md5";value:string}
};
export async function download(r: Release) {
  const res = await fetch(r.url, { headers: headers(), redirect: "error", signal: timeoutSignal(180000) });
  if (!res.ok) throw Error("Paper-Download fehlgeschlagen. Bitte erneut versuchen.");
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length !== r.size || sha(bytes) !== r.checksums.sha256)
    throw Error("Download beschädigt. Bitte erneut versuchen.");
  return bytes;
}
