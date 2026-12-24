import type { Template } from "./index.ts";

const release = /^\d+\.\d+(?:\.\d+)?$/;

export function paperJava(version: string) {
  if (!release.test(version)) throw Error("Keine Release-Version");
  const [major, minor, patch = 0] = version.split(".").map(Number);
  if (major === 26) return 25;
  if (major !== 1 || minor < 7 || minor > 21 || (minor === 7 && patch < 10))
    throw Error("Java-Anforderung noch nicht geprüft");
  if (minor >= 20) return 21;
  if (minor >= 17) return 17;
  if (minor === 16 && patch >= 5) return 17; // Java 16 empfohlen, aber kein Temurin-16-JRE-Image verfügbar
  return minor >= 12 ? 11 : 8;
}

export async function selectPaper(
  versions: Record<string, string[]>,
  buildsFor: (version: string) => Promise<{ id: number; channel: string }[]>
) {
  const versionsDesc = [...new Set(Object.values(versions).flat())]
    .filter(v => release.test(v)).sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
  for (const version of versionsDesc) {
    const build = (await buildsFor(version)).filter(b => b.channel === "STABLE")
      .sort((a, b) => b.id - a.id)[0];
    if (build) return { version, build: build.id, java: paperJava(version) };
  }
  throw Error("Kein stabiler Paper-Build verfügbar");
}

export function paperArgs(t: Template, mib = t.heapMiB?.default) {
  if (!Array.isArray(t.start) || !t.heapMiB || mib === undefined ||
    !Number.isSafeInteger(mib) || mib < t.heapMiB.min || mib > t.heapMiB.max)
    throw Error("Ungültiger Java-Arbeitsspeicher");
  return t.start.map(arg => arg.replace("{heapMiB}", String(mib)));
}
