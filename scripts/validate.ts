import { readFileSync, readdirSync } from "node:fs";
import { parseTemplate } from "../packages/templates/index.ts";
import {profiles} from "../packages/sources/minecraft.ts";

const files = readdirSync("templates").filter(f => /\.ya?ml$/i.test(f));
if (!files.length) throw Error("Keine Vorlagen gefunden");
const ids = new Set<string>();
for (const file of files) {
  if(file==="minecraft.yaml"){console.log(`OK: ${profiles.length} Minecraft-Profile`);continue;}
  const t = parseTemplate(readFileSync(`templates/${file}`, "utf8"));
  if (ids.has(t.id) || file !== `${t.id}.yaml`) throw Error(`ID oder Dateiname ungültig: ${file}`);
  ids.add(t.id);
  console.log(`OK: ${file} – ${t.name}`);
}
